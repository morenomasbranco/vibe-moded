//! Realtime sessions: a Nemotron stream per recording, fed audio as it is captured.
//!
//! The realtime model lives in a slot of its own, apart from the engine behind
//! `/v1/audio/transcriptions`, so a Whisper model can stay loaded for the final transcript while
//! a recording is followed live. Every computation holds the model's mutex, so sessions take
//! turns on it.

use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use anyhow::{bail, Context as _};
use nemotron_rs::{Model, Stream, StreamOptions, StreamUpdate};
use serde::{Deserialize, Serialize};

/// A session nobody fed for this long is dropped when another one starts.
const IDLE_SESSION: Duration = Duration::from_secs(10 * 60);
/// The most audio one request may carry: 60 s of 16 kHz f32.
pub(crate) const MAX_AUDIO_BYTES: usize = 60 * 16_000 * 4;

#[derive(Debug, Deserialize, utoipa::ToSchema)]
pub(crate) struct RealtimeCreateRequest {
    /// A Nemotron streaming GGUF.
    pub model_path: String,
    /// A language the model knows (`pt`, `en`, ...) or `auto`.
    #[serde(default = "auto")]
    pub language: String,
    pub no_gpu: Option<bool>,
    /// Accepted for symmetry with `/v1/models/load`; Nemotron picks its GPU itself.
    pub gpu_device: Option<i32>,
}

fn auto() -> String {
    "auto".to_string()
}

#[derive(Debug, Serialize, utoipa::ToSchema)]
pub(crate) struct RealtimeCreateResponse {
    pub session_id: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, utoipa::ToSchema)]
pub(crate) struct RealtimeFinal {
    pub start_ms: u64,
    pub end_ms: u64,
    pub text: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, utoipa::ToSchema)]
pub(crate) struct RealtimeVolatile {
    pub start_ms: u64,
    pub text: String,
}

/// New final sentences, and the whole volatile text after them (null: none), which replaces the
/// previous one. Times are milliseconds since the session's first sample.
#[derive(Debug, Clone, PartialEq, Default, Serialize, utoipa::ToSchema)]
pub(crate) struct RealtimeUpdate {
    pub finals: Vec<RealtimeFinal>,
    pub volatile: Option<RealtimeVolatile>,
}

impl From<StreamUpdate> for RealtimeUpdate {
    fn from(update: StreamUpdate) -> Self {
        let finals = update
            .finals
            .into_iter()
            .filter_map(|sentence| {
                let (start_ms, end_ms) = nemotron_rs::span_ms(&sentence.tokens)?;
                Some(RealtimeFinal {
                    start_ms,
                    end_ms,
                    text: sentence.text,
                })
            })
            .collect();
        let volatile = update.volatile.and_then(|volatile| {
            let (start_ms, _) = nemotron_rs::span_ms(&volatile.tokens)?;
            Some(RealtimeVolatile {
                start_ms,
                text: volatile.text,
            })
        });
        Self { finals, volatile }
    }
}

/// Little-endian f32 samples from a request body.
pub(crate) fn samples(body: &[u8]) -> anyhow::Result<Vec<f32>> {
    if !body.len().is_multiple_of(4) {
        bail!("audio must be little-endian f32 samples (got {} bytes)", body.len());
    }
    if body.len() > MAX_AUDIO_BYTES {
        bail!("at most 60 s of audio per request");
    }
    Ok(body
        .chunks_exact(4)
        .map(|bytes| f32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]))
        .collect())
}

struct LoadedModel {
    path: String,
    no_gpu: bool,
    model: Arc<Mutex<Model>>,
}

pub(crate) struct Session {
    stream: Stream,
    used: Instant,
}

impl Session {
    pub(crate) fn push(&mut self, samples: &[f32]) -> anyhow::Result<RealtimeUpdate> {
        self.used = Instant::now();
        Ok(self.stream.push(samples)?.into())
    }

    pub(crate) fn finish(&mut self) -> anyhow::Result<RealtimeUpdate> {
        self.used = Instant::now();
        Ok(self.stream.finish()?.into())
    }
}

#[derive(Default)]
pub(crate) struct Realtime {
    model: Mutex<Option<LoadedModel>>,
    sessions: Mutex<HashMap<String, Arc<Mutex<Session>>>>,
    next_id: AtomicU64,
}

/// The model only goes in the realtime slot if it is a Nemotron streaming model.
pub(crate) fn load_model(path: &str, no_gpu: bool) -> anyhow::Result<Model> {
    if !crate::engine::is_gguf(path) {
        bail!("realtime transcription needs a Nemotron streaming model; {path} is not a GGUF file");
    }
    let (kind, _) = crate::engine::probe_gguf(path)?;
    if kind != crate::engine::GgufModel::Nemotron {
        bail!("realtime transcription needs a Nemotron streaming model, not {kind:?}");
    }
    Model::load_with(path, !no_gpu).with_context(|| format!("failed to load {path}"))
}

impl Realtime {
    fn model(&self, path: &str, no_gpu: bool) -> anyhow::Result<Arc<Mutex<Model>>> {
        let mut slot = self
            .model
            .lock()
            .map_err(|_| anyhow::anyhow!("realtime model lock poisoned"))?;
        if let Some(loaded) = slot.as_ref().filter(|loaded| loaded.path == path && loaded.no_gpu == no_gpu) {
            return Ok(Arc::clone(&loaded.model));
        }
        // The old model stays alive as long as a session still streams with it.
        *slot = None;
        let model = Arc::new(Mutex::new(load_model(path, no_gpu)?));
        *slot = Some(LoadedModel {
            path: path.to_string(),
            no_gpu,
            model: Arc::clone(&model),
        });
        Ok(model)
    }

    /// Load the model if needed and open a session. Blocking: call off the async runtime.
    pub(crate) fn create(&self, request: &RealtimeCreateRequest) -> anyhow::Result<String> {
        if let Some(device) = request.gpu_device.filter(|device| *device >= 0) {
            tracing::debug!(device, "realtime: Nemotron chooses its own GPU, gpu_device is not used");
        }
        let model = self.model(&request.model_path, request.no_gpu.unwrap_or(false))?;
        let stream = Stream::new(model, &request.language, StreamOptions::default())?;
        let id = format!(
            "rt-{}-{}",
            std::process::id(),
            self.next_id.fetch_add(1, Ordering::SeqCst) + 1
        );
        let mut sessions = self.sessions.lock().map_err(|_| anyhow::anyhow!("sessions lock poisoned"))?;
        sessions.retain(|_, session| {
            session
                .lock()
                .map(|session| session.used.elapsed() < IDLE_SESSION)
                .unwrap_or(false)
        });
        sessions.insert(
            id.clone(),
            Arc::new(Mutex::new(Session {
                stream,
                used: Instant::now(),
            })),
        );
        Ok(id)
    }

    pub(crate) fn session(&self, id: &str) -> Option<Arc<Mutex<Session>>> {
        self.sessions.lock().ok()?.get(id).cloned()
    }

    pub(crate) fn remove(&self, id: &str) -> bool {
        self.sessions.lock().is_ok_and(|mut sessions| sessions.remove(id).is_some())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn samples_are_little_endian_f32() {
        let body: Vec<u8> = [0.5f32, -1.0].iter().flat_map(|sample| sample.to_le_bytes()).collect();
        assert_eq!(samples(&body).unwrap(), vec![0.5, -1.0]);
        assert!(samples(&[0, 0, 0]).is_err());
        assert!(samples(&vec![0; MAX_AUDIO_BYTES + 4]).is_err());
    }

    #[test]
    fn an_update_reports_milliseconds() {
        let update = StreamUpdate {
            finals: vec![nemotron_rs::Transcription {
                text: "Olá.".into(),
                tokens: vec![nemotron_rs::Token { id: 1, frame: 2 }, nemotron_rs::Token { id: 2, frame: 5 }],
            }],
            volatile: Some(nemotron_rs::Transcription {
                text: "tudo".into(),
                tokens: vec![nemotron_rs::Token { id: 3, frame: 9 }],
            }),
        };
        let update = RealtimeUpdate::from(update);
        assert_eq!(
            update.finals,
            vec![RealtimeFinal {
                start_ms: 160,
                end_ms: 480,
                text: "Olá.".into()
            }]
        );
        assert_eq!(
            update.volatile,
            Some(RealtimeVolatile {
                start_ms: 720,
                text: "tudo".into()
            })
        );
    }

    #[test]
    fn only_nemotron_models_are_taken() {
        let Err(error) = load_model("/does/not/exist.bin", true) else {
            panic!("a missing file loaded");
        };
        assert!(format!("{error:#}").contains("Nemotron"));
    }

    #[test]
    fn unknown_sessions_are_not_found() {
        let realtime = Realtime::default();
        assert!(realtime.session("rt-1").is_none());
        assert!(!realtime.remove("rt-1"));
    }
}
