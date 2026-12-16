//! Added: free translation that runs on this computer, with Mozilla's engine (the one Firefox
//! translates pages with).
//!
//! Mozilla publishes the engine (a WebAssembly build of Marian/Bergamot) and one small model per
//! direction, each between English and another language, through Firefox's Remote Settings. This
//! module picks the files a translation needs, downloads them once into the app's data folder
//! (checked against the published SHA-256) and hands their paths to the webview, which runs the
//! engine in a worker. Two languages without a direct model go through English.
//!
//! The list of files is kept on disk too, so a translation whose files are already here works
//! without a connection.

use eyre::{bail, eyre, Context, Result};
use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::LazyLock;
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::Mutex;

use super::CommandError;

const RECORDS: &str = "https://firefox.settings.services.mozilla.com/v1/buckets/main/collections";
const ATTACHMENTS: &str = "https://firefox-settings-attachments.cdn.mozilla.net/";
const FOLDER: &str = "offline-translation";
const CATALOG_FILE: &str = "catalog.json";
const ENGINE_NAME: &str = "bergamot-translator";
/// The engine's major version the bundled `bergamot-translator.js` was generated for.
const ENGINE_MAJOR: u32 = 3;
/// Model major versions that engine reads (Firefox's own compatibility table).
const MODEL_MAJORS: [u32; 2] = [1, 2];
/// Every model translates from or into this language.
const PIVOT: &str = "en";
const PROGRESS_EVENT: &str = "offline_translation_download";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Attachment {
    pub hash: String,
    pub size: u64,
    pub location: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Record {
    pub name: String,
    pub version: String,
    #[serde(default)]
    pub filter_expression: String,
    #[serde(rename = "fromLang", default)]
    pub from_lang: String,
    #[serde(rename = "toLang", default)]
    pub to_lang: String,
    #[serde(rename = "fileType", default)]
    pub file_type: String,
    pub attachment: Attachment,
}

#[derive(Debug, Deserialize)]
struct Records {
    data: Vec<Record>,
}

/// What Remote Settings lists: the engine builds and the model files.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct Catalog {
    pub engine: Vec<Record>,
    pub models: Vec<Record>,
}

/// One direction's files, as the worker loads them.
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ModelFiles {
    pub from: String,
    pub to: String,
    pub model: String,
    pub lex: Option<String>,
    pub vocab: Option<String>,
    pub srcvocab: Option<String>,
    pub trgvocab: Option<String>,
    /// The engine's `gemm-precision` for this model.
    pub precision: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OfflineFiles {
    pub engine: String,
    /// One model, or two through English.
    pub models: Vec<ModelFiles>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OfflineLanguages {
    pub sources: Vec<String>,
    pub targets: Vec<String>,
}

#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
struct Progress {
    loaded: u64,
    total: u64,
}

/// `2.1` → (2, 1). Prereleases (`2.0a1`) are left out, as Firefox leaves them out.
fn parse_version(version: &str) -> Option<(u32, u32)> {
    let (major, minor) = version.split_once('.').unwrap_or((version, "0"));
    Some((major.parse().ok()?, minor.parse().ok()?))
}

fn usable(record: &Record) -> bool {
    record.filter_expression.trim().is_empty() && parse_version(&record.version).is_some()
}

/// The newest engine build of the major version the bundled glue code was made for.
pub fn pick_engine(catalog: &Catalog) -> Option<&Record> {
    catalog
        .engine
        .iter()
        .filter(|record| record.name == ENGINE_NAME && usable(record))
        .filter(|record| parse_version(&record.version).is_some_and(|(major, _)| major == ENGINE_MAJOR))
        .max_by_key(|record| parse_version(&record.version))
}

/// The newest complete set of files for one direction: every file of the set has the version
/// of its model.
pub fn pick_direction<'a>(catalog: &'a Catalog, from: &str, to: &str) -> Option<Vec<&'a Record>> {
    let records: Vec<&Record> = catalog
        .models
        .iter()
        .filter(|record| record.from_lang == from && record.to_lang == to && usable(record))
        .filter(|record| parse_version(&record.version).is_some_and(|(major, _)| MODEL_MAJORS.contains(&major)))
        .collect();
    let version = records
        .iter()
        .filter(|record| record.file_type == "model")
        .filter_map(|record| parse_version(&record.version))
        .max()?;
    let set: Vec<&Record> = records
        .into_iter()
        .filter(|record| parse_version(&record.version) == Some(version))
        .collect();
    let has = |kind: &str| set.iter().any(|record| record.file_type == kind);
    (has("vocab") || (has("srcvocab") && has("trgvocab"))).then_some(set)
}

/// The directions a translation takes: straight, or through English.
pub fn route(catalog: &Catalog, from: &str, to: &str) -> Option<Vec<(String, String)>> {
    if from == to {
        return Some(Vec::new());
    }
    if pick_direction(catalog, from, to).is_some() {
        return Some(vec![(from.to_string(), to.to_string())]);
    }
    if from != PIVOT
        && to != PIVOT
        && pick_direction(catalog, from, PIVOT).is_some()
        && pick_direction(catalog, PIVOT, to).is_some()
    {
        return Some(vec![
            (from.to_string(), PIVOT.to_string()),
            (PIVOT.to_string(), to.to_string()),
        ]);
    }
    None
}

/// Languages that can be translated from, and into, with what the catalog has.
pub fn languages(catalog: &Catalog) -> OfflineLanguages {
    let mut sources = vec![PIVOT.to_string()];
    let mut targets = vec![PIVOT.to_string()];
    for record in &catalog.models {
        if record.to_lang == PIVOT
            && !sources.contains(&record.from_lang)
            && pick_direction(catalog, &record.from_lang, PIVOT).is_some()
        {
            sources.push(record.from_lang.clone());
        }
        if record.from_lang == PIVOT
            && !targets.contains(&record.to_lang)
            && pick_direction(catalog, PIVOT, &record.to_lang).is_some()
        {
            targets.push(record.to_lang.clone());
        }
    }
    sources.sort();
    targets.sort();
    OfflineLanguages { sources, targets }
}

fn folder(app: &AppHandle) -> Result<PathBuf> {
    let folder = app
        .path()
        .app_local_data_dir()
        .context("Can't get data directory")?
        .join(FOLDER);
    std::fs::create_dir_all(&folder).with_context(|| format!("Can't create {}", folder.display()))?;
    Ok(folder)
}

/// Downloads and the catalog are done one at a time.
static LOCK: LazyLock<Mutex<Option<Catalog>>> = LazyLock::new(|| Mutex::new(None));

async fn fetch_records(client: &reqwest::Client, collection: &str) -> Result<Vec<Record>> {
    let url = format!("{RECORDS}/{collection}/records");
    let response = client.get(&url).send().await?.error_for_status()?;
    let records: Records = response.json().await.context("The translation catalog is not readable")?;
    Ok(records.data)
}

/// The catalog: fetched once per run, or the copy from the last run when offline.
async fn catalog(app: &AppHandle, cached: &mut Option<Catalog>) -> Result<Catalog> {
    if let Some(catalog) = cached {
        return Ok(catalog.clone());
    }
    let path = folder(app)?.join(CATALOG_FILE);
    let client = super::download::download_client()?;
    let fetched = async {
        let engine = fetch_records(&client, "translations-wasm").await?;
        let models = fetch_records(&client, "translations-models").await?;
        Ok::<_, eyre::Report>(Catalog { engine, models })
    }
    .await;
    let catalog = match fetched {
        Ok(catalog) => {
            let text = serde_json::to_string(&catalog)?;
            let partial = path.with_extension("json.part");
            if std::fs::write(&partial, text).is_ok() {
                std::fs::rename(&partial, &path).ok();
            }
            catalog
        }
        Err(error) => {
            tracing::warn!("translation catalog not reachable, using the saved one: {error:#}");
            let text = std::fs::read_to_string(&path).map_err(|_| error)?;
            serde_json::from_str(&text).context("The saved translation catalog is not readable")?
        }
    };
    *cached = Some(catalog.clone());
    Ok(catalog)
}

/// Where a file lives: named by its hash, so a file on disk is the file the catalog means.
fn file_path(folder: &Path, record: &Record) -> Result<PathBuf> {
    let hash = record.attachment.hash.to_ascii_lowercase();
    if hash.len() != 64 || !hash.chars().all(|c| c.is_ascii_hexdigit()) {
        bail!("The catalog lists {} with an invalid hash", record.name);
    }
    let extension = Path::new(&record.name).extension().and_then(|e| e.to_str()).unwrap_or("bin");
    let extension: String = extension.chars().filter(|c| c.is_ascii_alphanumeric()).collect();
    Ok(folder.join("files").join(format!("{hash}.{extension}")))
}

fn attachment_url(record: &Record) -> Result<String> {
    let location = &record.attachment.location;
    let safe = !location.is_empty()
        && !location.starts_with('/')
        && !location.contains("..")
        && location.chars().all(|c| c.is_ascii_alphanumeric() || "-_./".contains(c));
    if !safe {
        bail!("The catalog lists {} at an unexpected location", record.name);
    }
    Ok(format!("{ATTACHMENTS}{location}"))
}

async fn download(
    client: &reqwest::Client,
    record: &Record,
    destination: &Path,
    progress: &mut (dyn FnMut(u64) + Send),
) -> Result<()> {
    let url = attachment_url(record)?;
    if let Some(parent) = destination.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let partial = destination.with_extension("part");
    let response = client.get(&url).send().await?.error_for_status()?;
    let mut file = std::fs::File::create(&partial)?;
    let mut hasher = Sha256::new();
    let mut stream = response.bytes_stream();
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.context("The download was interrupted")?;
        hasher.update(&chunk);
        file.write_all(&chunk)?;
        progress(chunk.len() as u64);
    }
    file.flush()?;
    drop(file);
    let hash = hex::encode(hasher.finalize());
    if !hash.eq_ignore_ascii_case(&record.attachment.hash) {
        std::fs::remove_file(&partial).ok();
        bail!("{} did not download correctly", record.name);
    }
    std::fs::rename(&partial, destination)?;
    Ok(())
}

/// Make sure every record is on disk, downloading what is missing.
async fn ensure(folder: &Path, records: &[&Record], report: &mut (dyn FnMut(Progress) + Send)) -> Result<Vec<PathBuf>> {
    let mut paths = Vec::new();
    let mut missing = Vec::new();
    for record in records {
        let path = file_path(folder, record)?;
        let present = std::fs::metadata(&path).is_ok_and(|meta| meta.len() == record.attachment.size);
        if !present {
            missing.push((*record, path.clone()));
        }
        paths.push(path);
    }
    if missing.is_empty() {
        return Ok(paths);
    }
    let total: u64 = missing.iter().map(|(record, _)| record.attachment.size).sum();
    let mut loaded = 0u64;
    let mut last_emit = 0u64;
    report(Progress { loaded, total });
    let client = super::download::download_client()?;
    for (record, path) in missing {
        let mut on_bytes = |bytes: u64| {
            loaded += bytes;
            if loaded - last_emit >= 512 * 1024 || loaded == total {
                last_emit = loaded;
                report(Progress { loaded, total });
            }
        };
        download(&client, record, &path, &mut on_bytes).await?;
    }
    report(Progress { loaded: total, total });
    Ok(paths)
}

fn path_string(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

async fn files(app: &AppHandle, from: &str, to: &str) -> std::result::Result<OfflineFiles, CommandError> {
    let mut cached = LOCK.lock().await;
    let catalog = catalog(app, &mut cached).await.map_err(|error| CommandError {
        code: "catalog_unavailable".to_string(),
        message: format!("{error:#}"),
    })?;
    let unsupported = || CommandError {
        code: "unsupported_language".to_string(),
        message: format!("No offline translation from {from} to {to}"),
    };
    let route = route(&catalog, from, to).ok_or_else(unsupported)?;
    let folder = folder(app)?;
    let engine = pick_engine(&catalog).ok_or_else(|| eyre!("The translation engine is not listed"))?;
    let mut records = vec![engine];
    let mut sets = Vec::new();
    for (from, to) in &route {
        let set = pick_direction(&catalog, from, to).ok_or_else(unsupported)?;
        records.extend(set.iter().copied());
        sets.push((from.clone(), to.clone(), set));
    }
    let mut report = |progress: Progress| {
        app.emit(PROGRESS_EVENT, progress).ok();
    };
    ensure(&folder, &records, &mut report).await.map_err(|error| CommandError {
        code: "download_failed".to_string(),
        message: format!("{error:#}"),
    })?;
    let mut models = Vec::new();
    for (from, to, set) in sets {
        let find = |kind: &str| -> Result<Option<String>> {
            match set.iter().find(|record| record.file_type == kind) {
                Some(record) => Ok(Some(path_string(&file_path(&folder, record)?))),
                None => Ok(None),
            }
        };
        let model = set
            .iter()
            .find(|record| record.file_type == "model")
            .ok_or_else(|| eyre!("No model from {from} to {to}"))?;
        let precision = if model.name.ends_with("intgemm8.bin") {
            "int8shiftAll"
        } else {
            "int8shiftAlphaAll"
        };
        models.push(ModelFiles {
            model: path_string(&file_path(&folder, model)?),
            lex: find("lex")?,
            vocab: find("vocab")?,
            srcvocab: find("srcvocab")?,
            trgvocab: find("trgvocab")?,
            precision: precision.to_string(),
            from,
            to,
        });
    }
    Ok(OfflineFiles {
        engine: path_string(&file_path(&folder, engine)?),
        models,
    })
}

/// The files to translate `source` into `target` (Mozilla's codes: `pt`, `zh-Hans`, ...),
/// downloaded first if they are not here yet. Emits `offline_translation_download` meanwhile.
#[tauri::command]
pub async fn offline_translation_files(
    app: AppHandle,
    source: String,
    target: String,
) -> std::result::Result<OfflineFiles, CommandError> {
    files(&app, &source, &target).await
}

/// The languages the offline engine translates from and into.
#[tauri::command]
pub async fn offline_translation_languages(app: AppHandle) -> std::result::Result<OfflineLanguages, CommandError> {
    let mut cached = LOCK.lock().await;
    let catalog = catalog(&app, &mut cached).await.map_err(|error| CommandError {
        code: "catalog_unavailable".to_string(),
        message: format!("{error:#}"),
    })?;
    Ok(languages(&catalog))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn record(name: &str, version: &str, from: &str, to: &str, kind: &str) -> Record {
        Record {
            name: name.to_string(),
            version: version.to_string(),
            filter_expression: String::new(),
            from_lang: from.to_string(),
            to_lang: to.to_string(),
            file_type: kind.to_string(),
            attachment: Attachment {
                hash: "a".repeat(64),
                size: 1,
                location: format!("main-workspace/translations-models/{name}"),
            },
        }
    }

    fn direction(from: &str, to: &str, version: &str) -> Vec<Record> {
        let pair = format!("{from}{to}");
        vec![
            record(&format!("model.{pair}.intgemm.alphas.bin"), version, from, to, "model"),
            record(&format!("lex.{pair}.s2t.bin"), version, from, to, "lex"),
            record(&format!("vocab.{pair}.spm"), version, from, to, "vocab"),
        ]
    }

    fn catalog() -> Catalog {
        let mut models = Vec::new();
        models.extend(direction("en", "pt", "2.1"));
        models.extend(direction("en", "pt", "1.0"));
        models.extend(direction("pt", "en", "2.0"));
        models.extend(direction("es", "en", "1.0"));
        models.extend(direction("en", "de", "3.0"));
        models.extend(direction("en", "fr", "2.0a1"));
        let mut gated = direction("en", "it", "2.0");
        gated
            .iter_mut()
            .for_each(|record| record.filter_expression = "env.channel == 'nightly'".to_string());
        models.extend(gated);
        Catalog {
            engine: vec![
                record("bergamot-translator", "2.0", "", "", ""),
                record("bergamot-translator", "3.0", "", "", ""),
                record("bergamot-translator", "4.0", "", "", ""),
                record("fasttext-wasm", "3.5", "", "", ""),
            ],
            models,
        }
    }

    #[test]
    fn the_engine_matches_the_bundled_glue_code() {
        assert_eq!(pick_engine(&catalog()).map(|record| record.version.as_str()), Some("3.0"));
    }

    #[test]
    fn the_newest_readable_model_set_is_taken_whole() {
        let catalog = catalog();
        let set = pick_direction(&catalog, "en", "pt").unwrap();
        assert_eq!(set.len(), 3);
        assert!(set.iter().all(|record| record.version == "2.1"));
        // 3.x models need a newer engine, prereleases and gated records are skipped.
        assert!(pick_direction(&catalog, "en", "de").is_none());
        assert!(pick_direction(&catalog, "en", "fr").is_none());
        assert!(pick_direction(&catalog, "en", "it").is_none());
    }

    #[test]
    fn languages_without_a_direct_model_go_through_english() {
        let catalog = catalog();
        assert_eq!(route(&catalog, "pt", "en"), Some(vec![("pt".into(), "en".into())]));
        assert_eq!(
            route(&catalog, "es", "pt"),
            Some(vec![("es".into(), "en".into()), ("en".into(), "pt".into())])
        );
        assert_eq!(route(&catalog, "pt", "pt"), Some(Vec::new()));
        assert_eq!(route(&catalog, "pt", "es"), None);
    }

    #[test]
    fn languages_lists_what_can_be_reached() {
        let languages = languages(&catalog());
        assert_eq!(languages.sources, vec!["en", "es", "pt"]);
        assert_eq!(languages.targets, vec!["en", "pt"]);
    }

    #[test]
    fn versions_parse_without_prereleases() {
        assert_eq!(parse_version("2.1"), Some((2, 1)));
        assert_eq!(parse_version("3"), Some((3, 0)));
        assert_eq!(parse_version("2.0a1"), None);
    }

    #[test]
    fn files_are_named_by_hash_and_fetched_from_the_cdn_only() {
        let mut record = record("model.enpt.intgemm.alphas.bin", "2.1", "en", "pt", "model");
        let path = file_path(Path::new("/data"), &record).unwrap();
        assert_eq!(path, Path::new("/data/files").join(format!("{}.bin", "a".repeat(64))));
        assert!(attachment_url(&record).unwrap().starts_with(ATTACHMENTS));
        record.attachment.location = "../../etc/passwd".to_string();
        assert!(attachment_url(&record).is_err());
        record.attachment.location = "https://example.com/x".to_string();
        assert!(attachment_url(&record).is_err());
        record.attachment.hash = "zz".to_string();
        assert!(file_path(Path::new("/data"), &record).is_err());
    }
}

/// Run with `VIBE_TRANSLATION_CATALOG=<folder with models.json and wasm.json>` (Remote Settings
/// answers saved to disk) to check the picks against the real catalog.
#[cfg(test)]
mod real_catalog {
    use super::*;

    #[test]
    #[ignore]
    fn picks_from_the_real_catalog() {
        let folder = PathBuf::from(std::env::var("VIBE_TRANSLATION_CATALOG").unwrap());
        let read = |name: &str| -> Vec<Record> {
            let text = std::fs::read_to_string(folder.join(name)).unwrap();
            serde_json::from_str::<Records>(&text).unwrap().data
        };
        let catalog = Catalog {
            engine: read("wasm.json"),
            models: read("models.json"),
        };
        let engine = pick_engine(&catalog).unwrap();
        println!("engine {} {} {}", engine.name, engine.version, engine.attachment.hash);
        for (from, to) in [("en", "pt"), ("pt", "en"), ("es", "pt"), ("pt", "fr"), ("de", "en")] {
            for (a, b) in route(&catalog, from, to).unwrap() {
                let set = pick_direction(&catalog, &a, &b).unwrap();
                let names: Vec<String> = set.iter().map(|r| format!("{}@{}", r.name, r.version)).collect();
                println!("{from}->{to}: {a}->{b} {names:?}");
            }
        }
        let languages = languages(&catalog);
        if std::env::var("VIBE_TRANSLATION_DOWNLOAD").is_ok() {
            let target = std::env::temp_dir().join("vibe-offline-translation-test");
            let mut records = vec![engine];
            records.extend(pick_direction(&catalog, "en", "pt").unwrap());
            let mut last = None;
            let runtime = tokio::runtime::Runtime::new().unwrap();
            let paths = runtime.block_on(ensure(&target, &records, &mut |p| last = Some(p))).unwrap();
            println!("downloaded {paths:?} last progress {last:?}");
            assert!(paths.iter().all(|path| path.exists()));
        }
        println!("sources {:?}\ntargets {:?}", languages.sources, languages.targets);
        assert!(languages.targets.contains(&"pt".to_string()));
    }
}
