//! The live transcript as one continuous stream, the way Apple Notes listens.
//!
//! The recorder's Tap (`live_preview`) hands its mixed 16 kHz mono audio to a `Sink`; a worker
//! thread per session feeds it to a `Backend` — Apple's engine on macOS (`apple`), Nemotron in
//! vibe-server elsewhere (`server`) — and the backend's text goes to the app as `live_stream`
//! events. The recorder never waits: the sink is a channel, and everything slow runs on the
//! worker. Started by `live_stream_start`; the recording's Stop feeds the tail and finishes it.

pub mod apple;
pub mod server;

use crate::cmd::CommandError;
use crate::error::CommandResult;
use crate::server::ServerApiError;
use crate::setup::ServerState;
use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::mpsc::{self, Receiver, Sender};
use std::sync::{LazyLock, Mutex};
use tauri::{AppHandle, Emitter, State};

pub type Emit = std::sync::Arc<dyn Fn(StreamEvent) + Send + Sync>;

pub trait Backend: Send {
    fn push(&mut self, samples: &[f32]) -> eyre::Result<()>;
    fn finish(self: Box<Self>) -> eyre::Result<()>;
}

#[derive(Debug, Clone, serde::Serialize)]
#[serde(tag = "kind", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum StreamEvent {
    Ready { engine: String, locale: Option<String> },
    Installing,
    Volatile { offset_ms: u64, text: String },
    Final { offset_ms: u64, end_ms: u64, text: String },
    Error { code: String, message: String },
    Done,
}

/// Starts the backend once the first audio says where in the recording the stream begins.
pub type Starter = Box<dyn FnOnce(u64, Emit) -> eyre::Result<Box<dyn Backend>> + Send>;

enum Message {
    Audio { offset_ms: u64, samples: Vec<f32> },
    Finish,
}

struct Entry {
    generation: u64,
    tx: Sender<Message>,
}

static STREAMS: LazyLock<Mutex<HashMap<String, Entry>>> = LazyLock::new(|| Mutex::new(HashMap::new()));
static GENERATION: AtomicU64 = AtomicU64::new(0);

fn streams() -> std::sync::MutexGuard<'static, HashMap<String, Entry>> {
    STREAMS.lock().unwrap_or_else(std::sync::PoisonError::into_inner)
}

/// Where the recorder sends a session's audio.
pub struct Sink {
    generation: u64,
    tx: Sender<Message>,
}

impl Sink {
    /// Whether this is still the session's stream: false once it was stopped or replaced, so
    /// the recorder goes back to pieces at once.
    pub fn is_current(&self, session_id: &str) -> bool {
        streams()
            .get(session_id)
            .is_some_and(|entry| entry.generation == self.generation)
    }

    /// False once the stream is gone (stopped, or failed for good).
    pub fn audio(&self, offset_ms: u64, samples: Vec<f32>) -> bool {
        self.tx.send(Message::Audio { offset_ms, samples }).is_ok()
    }
}

/// The sink of the stream started for `session_id`, if one was.
pub fn sink(session_id: &str) -> Option<Sink> {
    streams().get(session_id).map(|entry| Sink {
        generation: entry.generation,
        tx: entry.tx.clone(),
    })
}

/// The stream of `session_id` gets no more audio: it flushes, says `done` and ends.
pub fn end(session_id: &str) {
    if let Some(entry) = streams().remove(session_id) {
        entry.tx.send(Message::Finish).ok();
    }
}

/// Start a stream for `session_id`, replacing any earlier one.
pub fn register(session_id: &str, starter: Starter, emit: Emit) {
    end(session_id);
    let (tx, rx) = mpsc::channel();
    let generation = GENERATION.fetch_add(1, Ordering::SeqCst);
    streams().insert(session_id.to_string(), Entry { generation, tx });
    let session_id = session_id.to_string();
    let spawned = std::thread::Builder::new().name("live-stream".into()).spawn(move || {
        run(rx, starter, &emit);
        let mut streams = streams();
        if streams.get(&session_id).is_some_and(|entry| entry.generation == generation) {
            streams.remove(&session_id);
        }
    });
    if let Err(error) = spawned {
        tracing::error!("live stream: could not start its thread: {error}");
    }
}

/// The code and text of a backend failure: the server's own code when it gave one.
fn failure(error: &eyre::Report) -> StreamEvent {
    let (code, message) = match error.downcast_ref::<ServerApiError>() {
        Some(api) => (api.code.clone(), api.message.clone()),
        None => ("stream_failed".to_string(), format!("{error:#}")),
    };
    StreamEvent::Error { code, message }
}

/// The most audio a backend gets at once: two seconds at 16 kHz. Its text only comes back when a
/// piece is done, so with everything that waited in one piece, an engine slower than the speech
/// would show nothing for longer and longer.
const MOST_AT_ONCE: usize = 32_000;

/// The worker: audio in, the backend's text out. Messages that queued up while the backend was
/// busy are put together, and go to it in pieces of a size that keeps the text coming.
fn run(rx: Receiver<Message>, starter: Starter, emit: &Emit) {
    let mut starter = Some(starter);
    let mut backend: Option<Box<dyn Backend>> = None;
    let mut failed = false;
    let mut finishing = false;
    while !finishing {
        let Ok(first) = rx.recv() else { break };
        let (offset_ms, mut samples) = match first {
            Message::Audio { offset_ms, samples } => (offset_ms, samples),
            Message::Finish => break,
        };
        for message in rx.try_iter() {
            match message {
                Message::Audio { samples: more, .. } => samples.extend(more),
                Message::Finish => {
                    finishing = true;
                    break;
                }
            }
        }
        if failed {
            continue;
        }
        if backend.is_none() {
            if let Some(start) = starter.take() {
                match start(offset_ms, emit.clone()) {
                    Ok(started) => backend = Some(started),
                    Err(error) => {
                        tracing::warn!("live stream: could not start: {error:#}");
                        emit(failure(&error));
                        failed = true;
                        continue;
                    }
                }
            }
        }
        for piece in samples.chunks(MOST_AT_ONCE) {
            let Some(active) = backend.as_mut() else { break };
            if let Err(error) = active.push(piece) {
                tracing::warn!("live stream: {error:#}");
                emit(failure(&error));
                backend = None;
                failed = true;
            }
        }
    }
    if let Some(active) = backend {
        if let Err(error) = active.finish() {
            tracing::warn!("live stream: could not finish: {error:#}");
            emit(failure(&error));
        }
    }
    emit(StreamEvent::Done);
}

/// Events go to the main window as `live_stream`, the session id merged into each.
fn emitter(app: &AppHandle, session_id: &str) -> Emit {
    let app = app.clone();
    let session_id = session_id.to_string();
    std::sync::Arc::new(move |event: StreamEvent| {
        app.emit_to("main", "live_stream", payload(&session_id, &event)).ok();
    })
}

fn payload(session_id: &str, event: &StreamEvent) -> serde_json::Value {
    let mut value = serde_json::to_value(event).unwrap_or_else(|_| serde_json::json!({}));
    if let Some(object) = value.as_object_mut() {
        object.insert("sessionId".to_string(), session_id.into());
    }
    value
}

fn invalid(message: String) -> CommandError {
    CommandError {
        code: "invalid_request".to_string(),
        message,
    }
}

/// Whether Apple's engine can transcribe `locale` here. Never available off macOS.
#[tauri::command]
pub async fn live_stream_apple_check(app_handle: AppHandle, locale: String) -> CommandResult<apple::AppleCheck> {
    let check = tauri::async_runtime::spawn_blocking(move || apple::check(&app_handle, &locale))
        .await
        .map_err(|error| eyre::eyre!("the Apple engine check failed: {error}"))?;
    Ok(check)
}

/// Transcribe the running recording `session_id` as a stream with `engine` ("apple" or
/// "nemotron"). For Nemotron the engine process is started if needed and the model loaded
/// before this resolves, so a missing model or a failed load comes back here.
#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn live_stream_start(
    app_handle: AppHandle,
    server_state: State<'_, tokio::sync::Mutex<ServerState>>,
    session_id: String,
    engine: String,
    language: String,
    model_path: Option<String>,
    gpu_device: Option<i32>,
    no_gpu: Option<bool>,
    unload_timeout_minutes: u32,
) -> Result<(), CommandError> {
    if session_id.is_empty() {
        return Err(invalid("A session id is required".to_string()));
    }
    let emit = emitter(&app_handle, &session_id);
    let starter: Starter = match engine.as_str() {
        "apple" => {
            let app = app_handle.clone();
            Box::new(move |offset_ms, emit| apple::start(&app, &language, offset_ms, emit))
        }
        "nemotron" => {
            let model_path = model_path.ok_or_else(|| invalid("Nemotron needs a model path".to_string()))?;
            let (client, base_url) = {
                let mut state = server_state.lock().await;
                let process = crate::cmd::server_cmd::ensure_server(&app_handle, &mut state, unload_timeout_minutes)
                    .map_err(crate::cmd::server_cmd::command_error)?;
                (process.client(), process.base_url())
            };
            let options = server::OpenOptions {
                model_path,
                language: language.clone(),
                no_gpu: no_gpu.unwrap_or(false),
                gpu_device,
            };
            let session = server::ServerSession::open(client, base_url, &options)
                .await
                .map_err(crate::cmd::server_cmd::command_error)?;
            Box::new(move |offset_ms, emit| {
                Ok(Box::new(server::NemotronBackend::new(session, &language, offset_ms, emit)) as Box<dyn Backend>)
            })
        }
        other => return Err(invalid(format!("Unknown live stream engine: {other}"))),
    };
    register(&session_id, starter, emit);
    Ok(())
}

/// Stop the stream of `session_id` early (the user switched the live transcript off). It still
/// flushes what it heard and says `done`.
#[tauri::command]
pub fn live_stream_stop(session_id: String) {
    end(&session_id);
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::{Arc, Mutex as StdMutex};

    struct Fake {
        pushed: Arc<StdMutex<Vec<usize>>>,
        emit: Emit,
        fail_on: Option<usize>,
    }

    impl Backend for Fake {
        fn push(&mut self, samples: &[f32]) -> eyre::Result<()> {
            let mut pushed = self.pushed.lock().unwrap();
            pushed.push(samples.len());
            if self.fail_on == Some(pushed.len()) {
                return Err(ServerApiError {
                    code: "busy".to_string(),
                    message: "nope".to_string(),
                }
                .into());
            }
            Ok(())
        }

        fn finish(self: Box<Self>) -> eyre::Result<()> {
            (self.emit)(StreamEvent::Final {
                offset_ms: 0,
                end_ms: 1,
                text: "fim".to_string(),
            });
            Ok(())
        }
    }

    fn recorder() -> (Emit, Arc<StdMutex<Vec<StreamEvent>>>) {
        let events = Arc::new(StdMutex::new(Vec::new()));
        let sink = events.clone();
        (Arc::new(move |event| sink.lock().unwrap().push(event)), events)
    }

    fn kinds(events: &[StreamEvent]) -> Vec<String> {
        events
            .iter()
            .map(|event| payload("s", event)["kind"].as_str().unwrap().to_string())
            .collect()
    }

    fn fake_starter(pushed: Arc<StdMutex<Vec<usize>>>, offsets: Arc<StdMutex<Vec<u64>>>, fail_on: Option<usize>) -> Starter {
        Box::new(move |offset_ms, emit| {
            offsets.lock().unwrap().push(offset_ms);
            Ok(Box::new(Fake { pushed, emit, fail_on }) as Box<dyn Backend>)
        })
    }

    #[test]
    fn the_backend_starts_at_the_first_audio_and_finishes_with_done() {
        let (emit, events) = recorder();
        let pushed = Arc::new(StdMutex::new(Vec::new()));
        let offsets = Arc::new(StdMutex::new(Vec::new()));
        let (tx, rx) = mpsc::channel();
        tx.send(Message::Audio {
            offset_ms: 1_500,
            samples: vec![0.0; 10],
        })
        .unwrap();
        tx.send(Message::Audio {
            offset_ms: 1_501,
            samples: vec![0.0; 5],
        })
        .unwrap();
        tx.send(Message::Finish).unwrap();
        tx.send(Message::Audio {
            offset_ms: 9_999,
            samples: vec![0.0; 7],
        })
        .unwrap();
        run(rx, fake_starter(pushed.clone(), offsets.clone(), None), &emit);
        assert_eq!(*offsets.lock().unwrap(), vec![1_500]);
        assert_eq!(
            *pushed.lock().unwrap(),
            vec![15],
            "queued audio goes as one batch; none after Finish"
        );
        assert_eq!(kinds(&events.lock().unwrap()), vec!["final", "done"]);
    }

    #[test]
    fn what_waited_for_a_slow_engine_goes_to_it_in_short_pieces() {
        let (emit, events) = recorder();
        let pushed = Arc::new(StdMutex::new(Vec::new()));
        let (tx, rx) = mpsc::channel();
        for _ in 0..5 {
            tx.send(Message::Audio {
                offset_ms: 0,
                samples: vec![0.0; 16_000],
            })
            .unwrap();
        }
        tx.send(Message::Finish).unwrap();
        run(
            rx,
            fake_starter(pushed.clone(), Arc::new(StdMutex::new(Vec::new())), None),
            &emit,
        );
        assert_eq!(*pushed.lock().unwrap(), vec![32_000, 32_000, 16_000]);
        assert_eq!(kinds(&events.lock().unwrap()), vec!["final", "done"]);
    }

    #[test]
    fn a_failure_in_the_middle_of_what_waited_drops_the_rest() {
        let (emit, events) = recorder();
        let pushed = Arc::new(StdMutex::new(Vec::new()));
        let (tx, rx) = mpsc::channel();
        tx.send(Message::Audio {
            offset_ms: 0,
            samples: vec![0.0; 100_000],
        })
        .unwrap();
        tx.send(Message::Finish).unwrap();
        run(
            rx,
            fake_starter(pushed.clone(), Arc::new(StdMutex::new(Vec::new())), Some(2)),
            &emit,
        );
        assert_eq!(pushed.lock().unwrap().len(), 2);
        assert_eq!(kinds(&events.lock().unwrap()), vec!["error", "done"]);
    }

    #[test]
    fn a_failure_is_reported_once_and_the_rest_is_dropped() {
        let (emit, events) = recorder();
        let pushed = Arc::new(StdMutex::new(Vec::new()));
        let offsets = Arc::new(StdMutex::new(Vec::new()));
        let (tx, rx) = mpsc::channel();
        let worker = std::thread::spawn({
            let (pushed, offsets) = (pushed.clone(), offsets.clone());
            move || run(rx, fake_starter(pushed, offsets, Some(1)), &emit)
        });
        for _ in 0..3 {
            tx.send(Message::Audio {
                offset_ms: 0,
                samples: vec![0.0; 4],
            })
            .unwrap();
            std::thread::sleep(std::time::Duration::from_millis(20));
        }
        tx.send(Message::Finish).unwrap();
        worker.join().unwrap();
        assert_eq!(pushed.lock().unwrap().len(), 1);
        let events = events.lock().unwrap();
        assert_eq!(kinds(&events), vec!["error", "done"]);
        assert!(matches!(&events[0], StreamEvent::Error { code, .. } if code == "busy"));
    }

    #[test]
    fn a_backend_that_cannot_start_says_why_and_done() {
        let (emit, events) = recorder();
        let (tx, rx) = mpsc::channel();
        tx.send(Message::Audio {
            offset_ms: 0,
            samples: vec![0.0; 4],
        })
        .unwrap();
        drop(tx);
        run(rx, Box::new(|_, _| Err(eyre::eyre!("no helper"))), &emit);
        let events = events.lock().unwrap();
        assert_eq!(kinds(&events), vec!["error", "done"]);
        assert!(
            matches!(&events[0], StreamEvent::Error { code, message } if code == "stream_failed" && message.contains("no helper"))
        );
    }

    #[test]
    fn a_stream_never_fed_still_says_done() {
        let (emit, events) = recorder();
        let (tx, rx) = mpsc::channel();
        tx.send(Message::Finish).unwrap();
        run(rx, Box::new(|_, _| panic!("never started")), &emit);
        assert_eq!(kinds(&events.lock().unwrap()), vec!["done"]);
    }

    #[test]
    fn payloads_carry_the_session_and_camel_case_fields() {
        let value = payload(
            "abc",
            &StreamEvent::Final {
                offset_ms: 10,
                end_ms: 20,
                text: "olá".to_string(),
            },
        );
        assert_eq!(
            value,
            serde_json::json!({"kind": "final", "offsetMs": 10, "endMs": 20, "text": "olá", "sessionId": "abc"})
        );
        assert_eq!(
            payload("abc", &StreamEvent::Installing),
            serde_json::json!({"kind": "installing", "sessionId": "abc"})
        );
        assert_eq!(
            payload(
                "abc",
                &StreamEvent::Ready {
                    engine: "apple".to_string(),
                    locale: Some("pt-PT".to_string())
                }
            ),
            serde_json::json!({"kind": "ready", "engine": "apple", "locale": "pt-PT", "sessionId": "abc"})
        );
    }

    #[test]
    fn the_registry_hands_out_sinks_until_the_stream_ends() {
        let (emit, events) = recorder();
        let pushed = Arc::new(StdMutex::new(Vec::new()));
        let offsets = Arc::new(StdMutex::new(Vec::new()));
        register("registry-test", fake_starter(pushed.clone(), offsets, None), emit);
        let sink = sink("registry-test").expect("a sink");
        assert!(sink.is_current("registry-test"));
        assert!(sink.audio(0, vec![0.0; 3]));
        end("registry-test");
        assert!(!sink.is_current("registry-test"), "stopped: back to pieces");
        assert!(super::sink("registry-test").is_none());
        for _ in 0..100 {
            if kinds(&events.lock().unwrap()).last().map(String::as_str) == Some("done") {
                break;
            }
            std::thread::sleep(std::time::Duration::from_millis(10));
        }
        assert_eq!(kinds(&events.lock().unwrap()), vec!["final", "done"]);
        assert_eq!(*pushed.lock().unwrap(), vec![3]);
    }
}
