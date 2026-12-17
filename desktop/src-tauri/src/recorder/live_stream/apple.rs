//! Apple's on-device speech-to-text (SpeechAnalyzer, macOS 26) as a live stream backend.
//!
//! The engine is Swift-only, so it lives in the `zz-speech` sidecar (`speech-helper/main.swift`).
//! Samples go to its stdin as 16 kHz mono f32le; it answers with one JSON object per line, which
//! become `StreamEvent`s here. Off macOS there is no helper: `check` says so and `start` fails.

use super::{Backend, Emit, StreamEvent};
use serde::{Deserialize, Serialize};

/// Whether Apple's engine can transcribe a locale on this Mac.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppleCheck {
    pub available: bool,
    /// The locale the engine would use, which may differ from the one asked for (pt → pt-PT).
    pub locale: Option<String>,
    /// The language's model is on this Mac already; if not, the first stream downloads it.
    pub installed: bool,
    pub reason: Option<String>,
}

impl AppleCheck {
    fn unavailable(reason: impl Into<String>) -> Self {
        Self {
            available: false,
            locale: None,
            installed: false,
            reason: Some(reason.into()),
        }
    }
}

/// One line the helper prints while streaming.
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(tag = "type", rename_all = "lowercase", rename_all_fields = "camelCase")]
enum HelperLine {
    Installing,
    Ready { locale: Option<String> },
    Volatile { start_ms: u64, text: String },
    Final { start_ms: u64, end_ms: u64, text: String },
    Error { code: String, message: String },
    Done,
}

/// What a helper line means for the stream.
#[derive(Debug, Clone)]
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
enum Parsed {
    Event(StreamEvent),
    /// Everything was flushed after EOF; the helper exits next.
    Done,
}

/// A helper line as the app's event, its times moved to the recording's clock.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn parse_line(line: &str, offset_ms: u64) -> Option<Parsed> {
    let line = line.trim();
    if line.is_empty() {
        return None;
    }
    let parsed = match serde_json::from_str::<HelperLine>(line) {
        Ok(parsed) => parsed,
        Err(error) => {
            tracing::warn!("zz-speech: unreadable line ({error}): {line}");
            return None;
        }
    };
    Some(match parsed {
        HelperLine::Installing => Parsed::Event(StreamEvent::Installing),
        HelperLine::Ready { locale } => Parsed::Event(StreamEvent::Ready {
            engine: "apple".to_string(),
            locale,
        }),
        HelperLine::Volatile { start_ms, text } => Parsed::Event(StreamEvent::Volatile {
            offset_ms: offset_ms + start_ms,
            text,
        }),
        HelperLine::Final { start_ms, end_ms, text } => Parsed::Event(StreamEvent::Final {
            offset_ms: offset_ms + start_ms,
            end_ms: offset_ms + end_ms.max(start_ms),
            text,
        }),
        HelperLine::Error { code, message } => Parsed::Event(StreamEvent::Error { code, message }),
        HelperLine::Done => Parsed::Done,
    })
}

/// Samples as the helper reads them: f32 little-endian.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn to_bytes(samples: &[f32]) -> Vec<u8> {
    samples.iter().flat_map(|sample| sample.to_le_bytes()).collect()
}

#[cfg(target_os = "macos")]
pub use mac::{check, start};

#[cfg(not(target_os = "macos"))]
pub fn check(_app: &tauri::AppHandle, _locale: &str) -> AppleCheck {
    AppleCheck::unavailable("Apple's speech transcription is only on macOS.")
}

#[cfg(not(target_os = "macos"))]
pub fn start(_app: &tauri::AppHandle, _locale: &str, _offset_ms: u64, _emit: Emit) -> eyre::Result<Box<dyn Backend>> {
    eyre::bail!("Apple's speech transcription is only on macOS")
}

#[cfg(target_os = "macos")]
mod mac {
    use super::{parse_line, to_bytes, AppleCheck, Backend, Emit, Parsed, StreamEvent};
    use eyre::{eyre, Context, Result};
    use std::collections::HashMap;
    use std::io::{BufRead, BufReader, Read, Write};
    use std::path::PathBuf;
    use std::process::{Child, ChildStdin, Command, Stdio};
    use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
    use std::sync::{LazyLock, Mutex};
    use std::time::{Duration, Instant};
    use tauri::Manager;

    const HELPER_NAME: &str = "zz-speech";
    /// `check` lists the supported locales, which is quick once the system has loaded them.
    const CHECK_TIMEOUT: Duration = Duration::from_secs(10);
    /// After EOF the engine finalizes the last words; it takes about as long as one result.
    const FINISH_TIMEOUT: Duration = Duration::from_secs(15);
    const EXIT_TIMEOUT: Duration = Duration::from_secs(2);

    static CHECKS: LazyLock<Mutex<HashMap<String, AppleCheck>>> = LazyLock::new(|| Mutex::new(HashMap::new()));

    /// The sidecar, where Tauri's `externalBin` puts it (Contents/MacOS, beside the app).
    fn helper_path(app: &tauri::AppHandle) -> Option<PathBuf> {
        if let Ok(resource_dir) = app.path().resource_dir() {
            let path = resource_dir.join(HELPER_NAME);
            if path.exists() {
                return Some(path);
            }
        }
        let exe_dir = std::env::current_exe().ok()?.parent()?.to_path_buf();
        let path = exe_dir.join(HELPER_NAME);
        path.exists().then_some(path)
    }

    /// Wait for `child` up to `timeout`, then kill it.
    fn wait_or_kill(child: &mut Child, timeout: Duration) {
        let deadline = Instant::now() + timeout;
        while Instant::now() < deadline {
            match child.try_wait() {
                Ok(Some(_)) | Err(_) => return,
                Ok(None) => std::thread::sleep(Duration::from_millis(20)),
            }
        }
        child.kill().ok();
        child.wait().ok();
    }

    fn run_check(app: &tauri::AppHandle, locale: &str) -> AppleCheck {
        let Some(path) = helper_path(app) else {
            return AppleCheck::unavailable("This build has no speech helper.");
        };
        let child = Command::new(&path)
            .args(["check", "--locale", locale])
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn();
        let mut child = match child {
            Ok(child) => child,
            Err(error) => return AppleCheck::unavailable(format!("The speech helper did not start: {error}")),
        };
        let mut stdout = child.stdout.take().expect("piped stdout");
        let (tx, rx) = mpsc::channel();
        std::thread::spawn(move || {
            let mut output = String::new();
            stdout.read_to_string(&mut output).ok();
            tx.send(output).ok();
        });
        let output = rx.recv_timeout(CHECK_TIMEOUT);
        wait_or_kill(&mut child, EXIT_TIMEOUT);
        let Ok(output) = output else {
            return AppleCheck::unavailable("The speech helper did not answer.");
        };
        output
            .lines()
            .rev()
            .find_map(|line| serde_json::from_str::<AppleCheck>(line.trim()).ok())
            .unwrap_or_else(|| AppleCheck::unavailable("The speech helper gave no answer."))
    }

    /// Whether Apple's engine can take `locale`. Asked once per locale and remembered.
    pub fn check(app: &tauri::AppHandle, locale: &str) -> AppleCheck {
        if let Some(known) = CHECKS.lock().unwrap().get(locale) {
            return known.clone();
        }
        let result = run_check(app, locale);
        tracing::info!(locale, ?result, "apple speech check");
        CHECKS.lock().unwrap().insert(locale.to_string(), result.clone());
        result
    }

    struct AppleBackend {
        child: Option<Child>,
        samples: Option<Sender<Vec<f32>>>,
        done: Receiver<()>,
    }

    impl Backend for AppleBackend {
        fn push(&mut self, samples: &[f32]) -> Result<()> {
            let sender = self.samples.as_ref().ok_or_else(|| eyre!("the speech stream is finished"))?;
            sender.send(samples.to_vec()).map_err(|_| eyre!("the speech helper stopped"))
        }

        fn finish(mut self: Box<Self>) -> Result<()> {
            // Closing the channel ends the writer, which closes stdin: EOF for the helper.
            self.samples.take();
            let flushed = match self.done.recv_timeout(FINISH_TIMEOUT) {
                Ok(()) => Ok(()),
                Err(RecvTimeoutError::Timeout) => Err(eyre!("the speech helper did not finish in time")),
                // The reader ended without `done`: the helper exited, and said why on stderr.
                Err(RecvTimeoutError::Disconnected) => Err(eyre!("the speech helper exited before finishing")),
            };
            if let Some(mut child) = self.child.take() {
                wait_or_kill(&mut child, EXIT_TIMEOUT);
            }
            flushed
        }
    }

    impl Drop for AppleBackend {
        fn drop(&mut self) {
            if let Some(mut child) = self.child.take() {
                child.kill().ok();
                child.wait().ok();
            }
        }
    }

    fn write_samples(mut stdin: ChildStdin, samples: Receiver<Vec<f32>>) {
        for chunk in samples {
            if stdin.write_all(&to_bytes(&chunk)).is_err() {
                // The helper is gone; the reader reports it.
                return;
            }
        }
        // Dropping stdin here is the helper's EOF.
    }

    fn read_events(stdout: impl Read, offset_ms: u64, emit: Emit, done: Sender<()>) {
        let mut finished = false;
        for line in BufReader::new(stdout).lines() {
            let Ok(line) = line else { break };
            match parse_line(&line, offset_ms) {
                Some(Parsed::Event(event)) => emit(event),
                Some(Parsed::Done) => {
                    finished = true;
                    done.send(()).ok();
                }
                None => {}
            }
        }
        if !finished {
            emit(StreamEvent::Error {
                code: "engine_stopped".to_string(),
                message: "Apple's speech engine stopped unexpectedly.".to_string(),
            });
        }
    }

    /// Start streaming `locale` to Apple's engine. Events carry recording times: `offset_ms` is
    /// where the first sample pushed sits in the recording.
    pub fn start(app: &tauri::AppHandle, locale: &str, offset_ms: u64, emit: Emit) -> Result<Box<dyn Backend>> {
        let path = helper_path(app).ok_or_else(|| eyre!("this build has no speech helper"))?;
        // A stream may download the language's model; the next check should see it installed.
        CHECKS.lock().unwrap().remove(locale);
        let mut child = Command::new(&path)
            .args(["stream", "--locale", locale])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .with_context(|| format!("start {}", path.display()))?;
        let stdin = child.stdin.take().expect("piped stdin");
        let stdout = child.stdout.take().expect("piped stdout");
        let stderr = child.stderr.take().expect("piped stderr");

        let (samples_tx, samples_rx) = mpsc::channel();
        let (done_tx, done_rx) = mpsc::channel();
        std::thread::Builder::new()
            .name("zz-speech-in".into())
            .spawn(move || write_samples(stdin, samples_rx))?;
        std::thread::Builder::new()
            .name("zz-speech-out".into())
            .spawn(move || read_events(stdout, offset_ms, emit, done_tx))?;
        std::thread::Builder::new().name("zz-speech-err".into()).spawn(move || {
            for line in BufReader::new(stderr).lines().map_while(std::result::Result::ok) {
                tracing::warn!("zz-speech: {line}");
            }
        })?;
        tracing::info!(locale, offset_ms, "apple speech stream started");

        Ok(Box::new(AppleBackend {
            child: Some(child),
            samples: Some(samples_tx),
            done: done_rx,
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{json, Value};

    /// The event as the app receives it (`StreamEvent` is only `Serialize`).
    fn event(line: &str, offset_ms: u64) -> Value {
        match parse_line(line, offset_ms) {
            Some(Parsed::Event(event)) => serde_json::to_value(event).unwrap(),
            other => panic!("not an event: {other:?}"),
        }
    }

    #[test]
    fn times_move_to_the_recording_clock() {
        assert_eq!(
            event(
                r#"{"type":"final","startMs":1200,"endMs":3400,"text":"Em relação ao Vermelho"}"#,
                10_000
            ),
            json!({"kind": "final", "offsetMs": 11_200, "endMs": 13_400, "text": "Em relação ao Vermelho"})
        );
        assert_eq!(
            event(r#"{"type":"volatile","startMs":3400,"text":"achei uma"}"#, 500),
            json!({"kind": "volatile", "offsetMs": 3_900, "text": "achei uma"})
        );
    }

    #[test]
    fn a_final_never_ends_before_it_starts() {
        assert_eq!(
            event(r#"{"type":"final","startMs":900,"endMs":0,"text":"x"}"#, 0),
            json!({"kind": "final", "offsetMs": 900, "endMs": 900, "text": "x"})
        );
    }

    #[test]
    fn status_lines_become_events() {
        assert_eq!(
            event(r#"{"type":"ready","locale":"pt-PT"}"#, 0),
            json!({"kind": "ready", "engine": "apple", "locale": "pt-PT"})
        );
        assert_eq!(event(r#"{"type":"installing"}"#, 0), json!({"kind": "installing"}));
        assert_eq!(
            event(r#"{"type":"error","code":"unsupported_locale","message":"no"}"#, 0),
            json!({"kind": "error", "code": "unsupported_locale", "message": "no"})
        );
        assert!(matches!(parse_line(r#"{"type":"done"}"#, 0), Some(Parsed::Done)));
    }

    #[test]
    fn noise_is_skipped() {
        assert!(parse_line("", 0).is_none());
        assert!(parse_line("not json", 0).is_none());
        assert!(parse_line(r#"{"type":"unknown"}"#, 0).is_none());
    }

    #[test]
    fn a_check_answer_is_read() {
        let check: AppleCheck =
            serde_json::from_str(r#"{"available":true,"locale":"pt-PT","installed":false,"reason":null}"#).unwrap();
        assert_eq!(
            check,
            AppleCheck {
                available: true,
                locale: Some("pt-PT".to_string()),
                installed: false,
                reason: None,
            }
        );
    }

    #[test]
    fn samples_are_little_endian_floats() {
        assert_eq!(to_bytes(&[1.0, -0.5]), [0, 0, 128, 63, 0, 0, 0, 191]);
    }
}
