//! Transcription of the live preview's pieces while a recording runs.
//!
//! A separate, quiet path next to `transcribe`: no progress bar, no `new_segment` events (the
//! queue listens to those), no CPU retry. A piece that fails is only a gap in the preview; the
//! recording is transcribed in full, as always, once it stops.
//!
//! The engine holds one model and serves one request at a time, so the two paths take turns:
//! a regular transcription waits for the piece in flight, and no new piece starts while one runs.

use crate::server::{ServerEvent, ServerProcess};
use crate::setup::ServerState;
use crate::transcript::Segment;
use futures_util::StreamExt;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::LazyLock;
use tauri::State;
use tokio::sync::Mutex;

use super::{transcribe::TranscribeOptions, CommandError};

/// Held while a piece is being transcribed.
static PIECE: LazyLock<Mutex<()>> = LazyLock::new(|| Mutex::new(()));
/// Regular transcriptions running (or about to run) right now.
static REGULAR: AtomicUsize = AtomicUsize::new(0);

/// Marks a regular transcription as running until dropped.
pub struct RegularTranscription(());

impl Drop for RegularTranscription {
    fn drop(&mut self) {
        REGULAR.fetch_sub(1, Ordering::SeqCst);
    }
}

/// Called by `transcribe` before it starts: no new piece starts from now on, and the one in
/// flight, if any, is finished first so the engine is free.
pub async fn regular_transcription() -> RegularTranscription {
    REGULAR.fetch_add(1, Ordering::SeqCst);
    drop(PIECE.lock().await);
    RegularTranscription(())
}

fn busy() -> CommandError {
    CommandError {
        code: "busy".to_string(),
        message: "a transcription is running".to_string(),
    }
}

/// Only files under the preview's own folder are taken, and removed once read.
fn is_preview_piece(path: &Path) -> bool {
    let root = crate::recorder::live_preview::preview_root();
    match (path.canonicalize(), root.canonicalize()) {
        (Ok(path), Ok(root)) => path.starts_with(root),
        _ => false,
    }
}

/// Transcribe one piece and delete it. Resolves with its segments, timed from the piece's start.
#[tauri::command]
pub async fn transcribe_live_preview(
    options: TranscribeOptions,
    keep: Option<bool>,
    server_state: State<'_, Mutex<ServerState>>,
) -> Result<Vec<Segment>, CommandError> {
    let path = preview_piece(&options.path)?;
    let result = transcribe_piece(&options, &server_state).await;
    // Added: `keep` leaves the piece for a second try in another language (`remove_live_piece`).
    if !keep.unwrap_or(false) {
        std::fs::remove_file(&path).ok();
    }
    result
}

/// Added: remove a piece kept by `transcribe_live_preview`.
#[tauri::command]
pub fn remove_live_piece(path: String) -> Result<(), CommandError> {
    let path = preview_piece(&path)?;
    std::fs::remove_file(&path).ok();
    Ok(())
}

fn preview_piece(path: &str) -> Result<PathBuf, CommandError> {
    let piece = PathBuf::from(path);
    if !is_preview_piece(&piece) {
        return Err(CommandError {
            code: "invalid_request".to_string(),
            message: format!("Not a live preview piece: {path}"),
        });
    }
    Ok(piece)
}

async fn transcribe_piece(
    options: &TranscribeOptions,
    server_state: &State<'_, Mutex<ServerState>>,
) -> Result<Vec<Segment>, CommandError> {
    if REGULAR.load(Ordering::SeqCst) > 0 {
        return Err(busy());
    }
    let _piece = PIECE.lock().await;
    // Checked again: a regular transcription may have started while this one waited.
    if REGULAR.load(Ordering::SeqCst) > 0 {
        return Err(busy());
    }
    let (client, base_url) = {
        let state = server_state.lock().await;
        let process = state.process.as_ref().ok_or_else(|| CommandError {
            code: "no_model".to_string(),
            message: "Please load model first".to_string(),
        })?;
        (process.client(), process.base_url())
    };
    let options = TranscribeOptions {
        // Speakers and stable timing are for the final transcript; here they only cost time.
        diarize_model: None,
        stable_timestamps: Some(false),
        word_timestamps: Some(false),
        ..options.clone()
    };
    let stream = ServerProcess::transcribe_stream(&client, &base_url, &options)
        .await
        .map_err(CommandError::from)?;
    tokio::pin!(stream);
    let mut segments = Vec::new();
    while let Some(event) = stream.next().await {
        match event.map_err(CommandError::from)? {
            ServerEvent::Segment {
                start,
                end,
                text,
                speaker,
                words,
            } => segments.push(Segment::from_server(start, end, text, speaker, words)),
            ServerEvent::Error { code, message } => {
                return Err(CommandError {
                    code: code.unwrap_or_else(|| "internal_error".to_string()),
                    message,
                })
            }
            ServerEvent::Result { .. } => break,
            _ => {}
        }
    }
    Ok(segments)
}

/// The recording stopped: pieces that were never transcribed are removed.
#[tauri::command]
pub fn discard_live_preview(session_id: String) {
    if session_id.is_empty() || session_id.contains(['/', '\\']) || session_id.contains("..") {
        return;
    }
    let folder = crate::recorder::live_preview::preview_root().join(session_id);
    std::thread::spawn(move || {
        std::fs::remove_dir_all(folder).ok();
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn a_regular_transcription_waits_for_the_piece_in_flight() {
        let piece = PIECE.lock().await;
        let waiting = tokio::spawn(async { regular_transcription().await });
        tokio::time::sleep(std::time::Duration::from_millis(50)).await;
        assert!(!waiting.is_finished(), "the engine is still busy with the piece");
        assert_eq!(REGULAR.load(Ordering::SeqCst), 1, "no new piece may start meanwhile");
        drop(piece);
        let guard = waiting.await.unwrap();
        drop(guard);
        assert_eq!(REGULAR.load(Ordering::SeqCst), 0);
    }

    #[test]
    fn only_preview_pieces_are_taken() {
        assert!(!is_preview_piece(Path::new("/etc/passwd")));
        assert!(!is_preview_piece(Path::new("/does/not/exist.wav")));
    }
}
