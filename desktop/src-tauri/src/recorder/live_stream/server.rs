//! The Nemotron backend: vibe-server's realtime API (`/v1/realtime`), which keeps the streaming
//! model listening between requests. Audio goes as raw f32le at 16 kHz in batches of at least
//! `MIN_BATCH`; the worker calls `push` with everything that queued meanwhile, so a slow engine
//! gets bigger requests instead of a backlog, and there is never more than one in flight.

use super::{Backend, Emit, StreamEvent};
use crate::server::{LoadError, ServerApiError};
use eyre::{Context, Result};
use serde::Deserialize;
use std::time::Duration;

/// 200 ms at 16 kHz.
const MIN_BATCH: usize = 3_200;
/// Loading the model on the first open can take a while on a slow disk.
const OPEN_TIMEOUT: Duration = Duration::from_secs(300);
const AUDIO_TIMEOUT: Duration = Duration::from_secs(60);

pub struct OpenOptions {
    pub model_path: String,
    pub language: String,
    pub no_gpu: bool,
    pub gpu_device: Option<i32>,
}

/// A realtime session on the server. Removed there when dropped unless it was finished.
pub struct ServerSession {
    client: reqwest::Client,
    base_url: String,
    id: String,
    open: bool,
}

#[derive(Deserialize)]
struct Opened {
    session_id: String,
}

#[derive(Debug, Deserialize, PartialEq)]
struct Segment {
    start_ms: u64,
    end_ms: u64,
    text: String,
}

#[derive(Debug, Deserialize, PartialEq)]
struct Partial {
    start_ms: u64,
    text: String,
}

#[derive(Debug, Default, Deserialize, PartialEq)]
struct Update {
    #[serde(default)]
    finals: Vec<Segment>,
    #[serde(default)]
    volatile: Option<Partial>,
}

/// The server's error, with its code, from a failed response.
async fn api_error(response: reqwest::Response) -> eyre::Report {
    let status = response.status();
    let body = response.text().await.unwrap_or_default();
    let parsed = LoadError::from_response_body(&body);
    let message = if body.trim().is_empty() {
        format!("vibe-server answered {status}")
    } else {
        parsed.message
    };
    ServerApiError {
        code: parsed.code,
        message,
    }
    .into()
}

fn unreachable(error: reqwest::Error) -> eyre::Report {
    ServerApiError {
        code: "server_unreachable".to_string(),
        message: format!("vibe-server did not answer: {error}"),
    }
    .into()
}

impl ServerSession {
    /// Open a session, loading the realtime model if the server has not yet.
    pub async fn open(client: reqwest::Client, base_url: String, options: &OpenOptions) -> Result<Self> {
        let mut body = serde_json::json!({
            "model_path": options.model_path,
            "language": options.language,
            "no_gpu": options.no_gpu,
        });
        if let Some(device) = options.gpu_device {
            body["gpu_device"] = device.into();
        }
        let response = client
            .post(format!("{base_url}/v1/realtime"))
            .timeout(OPEN_TIMEOUT)
            .json(&body)
            .send()
            .await
            .map_err(unreachable)?;
        if !response.status().is_success() {
            return Err(api_error(response).await);
        }
        let opened: Opened = response
            .json()
            .await
            .context("vibe-server sent an unreadable realtime session")?;
        Ok(Self {
            client,
            base_url,
            id: opened.session_id,
            open: true,
        })
    }

    async fn post(&self, path: &str, samples: &[f32]) -> Result<Update> {
        let bytes: Vec<u8> = samples.iter().flat_map(|sample| sample.to_le_bytes()).collect();
        let response = self
            .client
            .post(format!("{}/v1/realtime/{}/{path}", self.base_url, self.id))
            .timeout(AUDIO_TIMEOUT)
            .header(reqwest::header::CONTENT_TYPE, "application/octet-stream")
            .body(bytes)
            .send()
            .await
            .map_err(unreachable)?;
        if !response.status().is_success() {
            return Err(api_error(response).await);
        }
        response
            .json()
            .await
            .context("vibe-server sent an unreadable realtime update")
    }
}

impl Drop for ServerSession {
    fn drop(&mut self) {
        if !self.open {
            return;
        }
        let request = self.client.delete(format!("{}/v1/realtime/{}", self.base_url, self.id));
        tauri::async_runtime::spawn(async move {
            request.timeout(Duration::from_secs(10)).send().await.ok();
        });
    }
}

pub struct NemotronBackend {
    session: ServerSession,
    offset_ms: u64,
    emit: Emit,
    buffer: Vec<f32>,
    /// The volatile text last shown, so an unchanged one is not sent again and a cleared one is.
    shown: Option<(u64, String)>,
}

impl NemotronBackend {
    pub fn new(session: ServerSession, language: &str, offset_ms: u64, emit: Emit) -> Self {
        emit(StreamEvent::Ready {
            engine: "nemotron".to_string(),
            locale: Some(language.to_string()),
        });
        Self {
            session,
            offset_ms,
            emit,
            buffer: Vec::new(),
            shown: None,
        }
    }

    fn apply(&mut self, update: Update) {
        for segment in update.finals {
            (self.emit)(StreamEvent::Final {
                offset_ms: self.offset_ms + segment.start_ms,
                end_ms: self.offset_ms + segment.end_ms,
                text: segment.text,
            });
        }
        let next = update
            .volatile
            .filter(|partial| !partial.text.trim().is_empty())
            .map(|partial| (self.offset_ms + partial.start_ms, partial.text));
        if next == self.shown {
            return;
        }
        let (offset_ms, text) = match (&next, &self.shown) {
            (Some((offset_ms, text)), _) => (*offset_ms, text.clone()),
            (None, Some((offset_ms, _))) => (*offset_ms, String::new()),
            (None, None) => return,
        };
        (self.emit)(StreamEvent::Volatile { offset_ms, text });
        self.shown = next;
    }

    fn send(&mut self, path: &str) -> Result<()> {
        let samples = std::mem::take(&mut self.buffer);
        let update = tauri::async_runtime::block_on(self.session.post(path, &samples))?;
        self.apply(update);
        Ok(())
    }
}

impl Backend for NemotronBackend {
    fn push(&mut self, samples: &[f32]) -> Result<()> {
        self.buffer.extend_from_slice(samples);
        if self.buffer.len() >= MIN_BATCH {
            self.send("audio")?;
        }
        Ok(())
    }

    fn finish(mut self: Box<Self>) -> Result<()> {
        if !self.buffer.is_empty() {
            self.send("audio")?;
        }
        self.send("finish")?;
        // The server ends the session itself once finished.
        self.session.open = false;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::{Arc, Mutex};
    use tokio::io::{AsyncReadExt, AsyncWriteExt};

    /// A one-route-at-a-time fake vibe-server: answers each request with the next canned body,
    /// and records the path and body size of every request it gets.
    async fn fake_server(answers: Vec<(u16, String)>) -> (String, Arc<Mutex<Vec<(String, usize)>>>) {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        let seen = Arc::new(Mutex::new(Vec::new()));
        let log = seen.clone();
        tokio::spawn(async move {
            for (status, body) in answers {
                let Ok((mut socket, _)) = listener.accept().await else {
                    return;
                };
                let mut request = Vec::new();
                let mut buffer = [0u8; 65_536];
                let (head_end, length) = loop {
                    let read = socket.read(&mut buffer).await.unwrap();
                    request.extend_from_slice(&buffer[..read]);
                    let text = String::from_utf8_lossy(&request).to_string();
                    if let Some(end) = text.find("\r\n\r\n") {
                        let length = text[..end]
                            .lines()
                            .find_map(|line| {
                                let lower = line.to_ascii_lowercase();
                                lower
                                    .strip_prefix("content-length:")
                                    .map(|value| value.trim().parse::<usize>().unwrap())
                            })
                            .unwrap_or(0);
                        break (end + 4, length);
                    }
                };
                while request.len() < head_end + length {
                    let read = socket.read(&mut buffer).await.unwrap();
                    request.extend_from_slice(&buffer[..read]);
                }
                let line = String::from_utf8_lossy(&request)
                    .lines()
                    .next()
                    .unwrap_or_default()
                    .to_string();
                log.lock().unwrap().push((line, length));
                let reply = format!(
                    "HTTP/1.1 {status} X\r\ncontent-type: application/json\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{body}",
                    body.len()
                );
                socket.write_all(reply.as_bytes()).await.unwrap();
                socket.shutdown().await.ok();
            }
        });
        (base, seen)
    }

    fn recorder() -> (Emit, Arc<Mutex<Vec<StreamEvent>>>) {
        let events = Arc::new(Mutex::new(Vec::new()));
        let sink = events.clone();
        (Arc::new(move |event| sink.lock().unwrap().push(event)), events)
    }

    fn options() -> OpenOptions {
        OpenOptions {
            model_path: "/models/nemotron.gguf".to_string(),
            language: "pt".to_string(),
            no_gpu: false,
            gpu_device: None,
        }
    }

    #[test]
    fn audio_goes_in_batches_and_text_comes_back_with_the_recording_offset() {
        let runtime = tokio::runtime::Runtime::new().unwrap();
        let (base, seen) = runtime.block_on(fake_server(vec![
            (200, r#"{"session_id":"abc"}"#.to_string()),
            (
                200,
                r#"{"finals":[],"volatile":{"start_ms":0,"text":"em relação"}}"#.to_string(),
            ),
            (
                200,
                r#"{"finals":[{"start_ms":0,"end_ms":1800,"text":"Em relação à vermelha,"}],"volatile":null}"#.to_string(),
            ),
            (
                200,
                r#"{"finals":[{"start_ms":1800,"end_ms":2000,"text":"achei."}],"volatile":null}"#.to_string(),
            ),
        ]));
        let session = runtime
            .block_on(ServerSession::open(reqwest::Client::new(), base, &options()))
            .unwrap();
        let (emit, events) = recorder();
        let mut backend: Box<dyn Backend> = Box::new(NemotronBackend::new(session, "pt", 10_000, emit));
        backend.push(&[0.1; 1_000]).unwrap();
        assert_eq!(seen.lock().unwrap().len(), 1, "too little audio for a request yet");
        backend.push(&[0.1; 3_000]).unwrap();
        backend.push(&[0.1; 4_000]).unwrap();
        backend.finish().unwrap();
        let seen = seen.lock().unwrap();
        assert_eq!(
            seen.iter()
                .map(|(line, length)| (line.split(' ').nth(1).unwrap().to_string(), *length))
                .collect::<Vec<_>>(),
            vec![
                ("/v1/realtime".to_string(), seen[0].1),
                ("/v1/realtime/abc/audio".to_string(), 4_000 * 4),
                ("/v1/realtime/abc/audio".to_string(), 4_000 * 4),
                ("/v1/realtime/abc/finish".to_string(), 0),
            ]
        );
        let events = events.lock().unwrap();
        let json: Vec<serde_json::Value> = events.iter().map(|event| serde_json::to_value(event).unwrap()).collect();
        assert_eq!(
            json,
            vec![
                serde_json::json!({"kind":"ready","engine":"nemotron","locale":"pt"}),
                serde_json::json!({"kind":"volatile","offsetMs":10_000,"text":"em relação"}),
                serde_json::json!({"kind":"final","offsetMs":10_000,"endMs":11_800,"text":"Em relação à vermelha,"}),
                serde_json::json!({"kind":"volatile","offsetMs":10_000,"text":""}),
                serde_json::json!({"kind":"final","offsetMs":11_800,"endMs":12_000,"text":"achei."}),
            ]
        );
    }

    #[test]
    fn the_server_error_code_reaches_the_caller() {
        let runtime = tokio::runtime::Runtime::new().unwrap();
        let (base, _) = runtime.block_on(fake_server(vec![(
            400,
            r#"{"error":{"code":"unsupported_model","message":"not a streaming model"}}"#.to_string(),
        )]));
        let error = runtime
            .block_on(ServerSession::open(reqwest::Client::new(), base, &options()))
            .err()
            .expect("refused");
        let api = error.downcast_ref::<ServerApiError>().expect("coded");
        assert_eq!(api.code, "unsupported_model");
        assert_eq!(api.message, "not a streaming model");
    }
}
