//! Live preview: a low-rate mono copy of what is being recorded, cut into short pieces at quiet
//! moments so the app can transcribe them while the recording is still running.
//!
//! Purely additive. The recording never waits on it: the writer thread only hands it the same
//! chunks it already writes, the pieces are written to disk on their own thread, and with the
//! preview switched off (`set_live_preview`) nothing is kept at all. Dictation sessions are
//! never previewed.

use super::wav::{SampleFormat, WavFormat};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Emitter};

/// What the transcription engine wants: 16 kHz mono.
pub const PREVIEW_RATE: u32 = 16_000;
/// When to cut a piece. Short pieces show text sooner; long ones cost the engine fewer requests.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Pace {
    /// A piece is cut once at least this much audio is waiting...
    min_seconds: f32,
    /// ...at the quietest moment after `search_from_seconds`, if that moment is quiet enough...
    search_from_seconds: f32,
    /// ...and at the quietest moment found, quiet or not, once this much is waiting.
    max_seconds: f32,
}

/// Added: the usual pace, so the text follows the speaker closely.
const QUICK: Pace = Pace {
    min_seconds: 2.0,
    search_from_seconds: 1.2,
    max_seconds: 5.0,
};
/// The original pace, for when the engine cannot keep up with short pieces.
const RELAXED: Pace = Pace {
    min_seconds: 4.0,
    search_from_seconds: 2.5,
    max_seconds: 10.0,
};
const QUIET_RMS: f32 = 0.012;
/// The window the quiet search measures, in seconds (20 ms).
const FRAME_SECONDS: f32 = 0.02;
/// The newest audio is not searched: a source that delivers in blocks may still add to it.
const SETTLE_SECONDS: f32 = 0.25;
/// A piece this quiet holds no speech worth a request (and Whisper invents text for silence).
const SILENT_RMS: f32 = 0.004;
const SILENT_PEAK: f32 = 0.03;
const LIVE_PREVIEW_FOLDER: &str = "live-preview";

static ENABLED: AtomicBool = AtomicBool::new(false);
static FALLING_BEHIND: AtomicBool = AtomicBool::new(false);
static DRAFT_WANTED: AtomicBool = AtomicBool::new(false);
/// Added: a draft is only worth it once this much audio is waiting for the next cut.
const MIN_DRAFT_SECONDS: f32 = 0.8;

/// The app's switch for the live preview. Read on every chunk, so it applies mid-recording too.
#[tauri::command]
pub fn set_live_preview(enabled: bool) {
    ENABLED.store(enabled, Ordering::SeqCst);
}

pub fn enabled() -> bool {
    ENABLED.load(Ordering::SeqCst)
}

/// Added: the app says when the engine falls behind the pieces, and pieces get longer until it
/// catches up. Read on every cut, so it applies mid-recording.
#[tauri::command]
pub fn set_live_preview_falling_behind(behind: bool) {
    FALLING_BEHIND.store(behind, Ordering::SeqCst);
}

/// Added: the app is idle and asks for a draft — the audio of the piece that is still growing —
/// so the words show while they are spoken; the piece, once cut, replaces it.
#[tauri::command]
pub fn request_live_draft() {
    DRAFT_WANTED.store(true, Ordering::SeqCst);
}

fn pace() -> Pace {
    if FALLING_BEHIND.load(Ordering::SeqCst) {
        RELAXED
    } else {
        QUICK
    }
}

/// One piece of the preview: mono samples at `PREVIEW_RATE`, starting `offset_frames` into it.
#[derive(Debug, Clone, PartialEq)]
pub struct Piece {
    pub index: u32,
    pub offset_frames: u64,
    pub samples: Vec<f32>,
}

/// Turns one source's interleaved device samples into mono at `PREVIEW_RATE` by averaging the
/// input that falls into each output sample (a box filter, enough for speech).
struct Downmix {
    format: WavFormat,
    step: f64,
    phase: f64,
    sum: f32,
    count: u32,
    last: f32,
}

impl Downmix {
    fn new(format: WavFormat) -> Self {
        Self {
            step: f64::from(format.sample_rate.max(1)) / f64::from(PREVIEW_RATE),
            format,
            phase: 0.0,
            sum: 0.0,
            count: 0,
            last: 0.0,
        }
    }

    fn push(&mut self, data: &[u8], out: &mut Vec<f32>) {
        let channels = usize::from(self.format.channels.max(1));
        let width = self.format.bytes_per_sample() as usize;
        for frame in data.chunks_exact(width * channels) {
            let mut value = 0.0f32;
            for sample in frame.chunks_exact(width) {
                value += match self.format.sample_format {
                    SampleFormat::I16 => f32::from(i16::from_le_bytes([sample[0], sample[1]])) / 32_768.0,
                    SampleFormat::F32 => f32::from_le_bytes([sample[0], sample[1], sample[2], sample[3]]),
                };
            }
            self.sum += value / channels as f32;
            self.count += 1;
            self.phase += 1.0;
            while self.phase >= self.step {
                if self.count > 0 {
                    self.last = self.sum / self.count as f32;
                    self.sum = 0.0;
                    self.count = 0;
                }
                out.push(self.last);
                self.phase -= self.step;
            }
        }
    }
}

struct Source {
    downmix: Downmix,
    /// Where this source's next sample goes, in frames since the preview began.
    cursor: Option<u64>,
}

/// The preview of one session. Every source is added into one timeline at its own cursor, so a
/// microphone and the system audio end up mixed the way the final recording mixes them.
pub struct Tap {
    sources: Vec<Source>,
    /// Timeline position of `mixed[0]`.
    base: u64,
    mixed: Vec<f32>,
    first_at_ns: Option<u64>,
    next_index: u32,
    scratch: Vec<f32>,
    active: bool,
}

fn seconds(value: f32) -> usize {
    (value * PREVIEW_RATE as f32) as usize
}

fn rms(samples: &[f32]) -> f32 {
    if samples.is_empty() {
        return 0.0;
    }
    (samples.iter().map(|sample| sample * sample).sum::<f32>() / samples.len() as f32).sqrt()
}

/// Whether a piece is worth transcribing.
pub fn has_signal(samples: &[f32]) -> bool {
    let peak = samples.iter().fold(0.0f32, |peak, sample| peak.max(sample.abs()));
    rms(samples) >= SILENT_RMS || peak >= SILENT_PEAK
}

/// Where to cut `mixed`, if anywhere yet: the centre of its quietest frame after
/// `search_from_seconds`, once that frame is quiet or the piece has grown to its maximum.
pub fn cut_point(mixed: &[f32], pace: Pace) -> Option<usize> {
    if mixed.len() < seconds(pace.min_seconds) {
        return None;
    }
    let frame = seconds(FRAME_SECONDS).max(1);
    let end = mixed.len().saturating_sub(seconds(SETTLE_SECONDS));
    let mut best: Option<(usize, f32)> = None;
    let mut start = seconds(pace.search_from_seconds);
    while start + frame <= end {
        let level = rms(&mixed[start..start + frame]);
        if best.is_none_or(|(_, quietest)| level < quietest) {
            best = Some((start + frame / 2, level));
        }
        start += frame;
    }
    let (at, level) = best?;
    (level < QUIET_RMS || mixed.len() >= seconds(pace.max_seconds)).then_some(at)
}

impl Tap {
    pub fn new(formats: &[WavFormat]) -> Self {
        Self {
            sources: formats
                .iter()
                .map(|format| Source {
                    downmix: Downmix::new(*format),
                    cursor: None,
                })
                .collect(),
            base: 0,
            mixed: Vec::new(),
            first_at_ns: None,
            next_index: 0,
            scratch: Vec::new(),
            active: false,
        }
    }

    /// Forget everything: the preview was switched off, or is starting over.
    fn reset(&mut self) {
        let formats: Vec<WavFormat> = self.sources.iter().map(|source| source.downmix.format).collect();
        let next_index = self.next_index;
        let base = self.base + self.mixed.len() as u64;
        let first_at_ns = self.first_at_ns;
        *self = Self::new(&formats);
        self.next_index = next_index;
        self.base = base;
        // The clock keeps its origin, so pieces after a restart keep their place in the recording.
        self.first_at_ns = first_at_ns;
    }

    /// One chunk of one source, as the writer received it.
    pub fn push(&mut self, source: usize, at_ns: u64, data: &[u8], enabled: bool) {
        if !enabled {
            if self.active {
                self.reset();
            }
            return;
        }
        self.active = true;
        if source >= self.sources.len() {
            return;
        }
        let first_at_ns = *self.first_at_ns.get_or_insert(at_ns);
        let clock = (u128::from(at_ns.saturating_sub(first_at_ns)) * u128::from(PREVIEW_RATE) / 1_000_000_000) as u64;
        // Nothing kept and no source placed yet (the start, or a restart): begin at the clock,
        // never with a run of silence for the time the preview was off.
        if self.mixed.is_empty() && self.sources.iter().all(|entry| entry.cursor.is_none()) {
            self.base = self.base.max(clock);
        }
        let entry = &mut self.sources[source];
        let mut scratch = std::mem::take(&mut self.scratch);
        scratch.clear();
        entry.downmix.push(data, &mut scratch);
        // A source starts where the clock says it does, so a late first buffer stays aligned.
        let cursor = entry.cursor.unwrap_or(clock).max(self.base);
        let start = (cursor - self.base) as usize;
        let end = start + scratch.len();
        if self.mixed.len() < end {
            self.mixed.resize(end, 0.0);
        }
        for (slot, sample) in self.mixed[start..end].iter_mut().zip(&scratch) {
            *slot += *sample;
        }
        entry.cursor = Some(cursor + scratch.len() as u64);
        self.scratch = scratch;
    }

    /// Added: the audio waiting for the next cut, as a piece that is not cut.
    pub fn draft(&self) -> Option<Piece> {
        (self.mixed.len() >= seconds(MIN_DRAFT_SECONDS)).then(|| Piece {
            index: self.next_index,
            offset_frames: self.base,
            samples: self.mixed.iter().map(|sample| sample.clamp(-1.0, 1.0)).collect(),
        })
    }

    /// Added: stream mode. Every sample older than the settle margin (or all of them, at the
    /// end) leaves the Tap in order, with the timeline position of the first one.
    pub fn drain(&mut self, all: bool) -> Option<Piece> {
        let keep = if all { 0 } else { seconds(SETTLE_SECONDS) };
        let at = self.mixed.len().checked_sub(keep).filter(|at| *at > 0)?;
        let rest = self.mixed.split_off(at);
        let samples = std::mem::replace(&mut self.mixed, rest);
        let piece = Piece {
            index: self.next_index,
            offset_frames: self.base,
            samples: samples.into_iter().map(|sample| sample.clamp(-1.0, 1.0)).collect(),
        };
        self.base += at as u64;
        Some(piece)
    }

    /// A piece, if one is ready to be cut.
    pub fn poll(&mut self) -> Option<Piece> {
        let at = cut_point(&self.mixed, pace())?;
        let rest = self.mixed.split_off(at);
        let samples = std::mem::replace(&mut self.mixed, rest);
        let piece = Piece {
            index: self.next_index,
            offset_frames: self.base,
            samples: samples.into_iter().map(|sample| sample.clamp(-1.0, 1.0)).collect(),
        };
        self.next_index += 1;
        self.base += at as u64;
        Some(piece)
    }
}

/// The folder the pieces of every session go to.
pub fn preview_root() -> PathBuf {
    crate::ffmpeg::get_vibe_temp_folder().join(LIVE_PREVIEW_FOLDER)
}

fn write_wav(path: &Path, samples: &[f32]) -> std::io::Result<()> {
    use super::wav::{header, SampleFormat, WavFormat};
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let format = WavFormat {
        sample_rate: PREVIEW_RATE,
        channels: 1,
        sample_format: SampleFormat::I16,
    };
    let mut bytes = Vec::with_capacity(44 + samples.len() * 2);
    bytes.extend_from_slice(&header(&format, (samples.len() * 2) as u32));
    for sample in samples {
        let value = (sample.clamp(-1.0, 1.0) * f32::from(i16::MAX)) as i16;
        bytes.extend_from_slice(&value.to_le_bytes());
    }
    let partial = path.with_extension("wav.part");
    std::fs::write(&partial, &bytes)?;
    std::fs::rename(&partial, path)?;
    Ok(())
}

/// Hands pieces to the app: written on their own thread, then announced as `record_live_preview`.
pub struct Publisher {
    app: AppHandle,
    session_id: String,
}

impl Publisher {
    /// A session's preview starts with no leftovers from an earlier one.
    pub fn new(app: &AppHandle, session_id: &str) -> Self {
        let root = preview_root();
        let current = session_id.to_string();
        std::thread::spawn(move || {
            if let Ok(entries) = std::fs::read_dir(&root) {
                for entry in entries.flatten().filter(|entry| entry.file_name() != current.as_str()) {
                    std::fs::remove_dir_all(entry.path()).ok();
                }
            }
        });
        Self {
            app: app.clone(),
            session_id: session_id.to_string(),
        }
    }

    pub fn publish(&self, piece: Piece) {
        self.send(piece, "record_live_preview", "");
    }

    /// Added: a draft goes out as `record_live_draft`, in a file of its own.
    pub fn publish_draft(&self, piece: Piece) {
        self.send(piece, "record_live_draft", "draft-");
    }

    fn send(&self, piece: Piece, event: &'static str, prefix: &'static str) {
        if !has_signal(&piece.samples) {
            return;
        }
        let app = self.app.clone();
        let session_id = self.session_id.clone();
        std::thread::spawn(move || {
            let path = preview_root()
                .join(&session_id)
                .join(format!("{prefix}{:05}.wav", piece.index));
            if let Err(error) = write_wav(&path, &piece.samples) {
                tracing::warn!("live preview: could not write {}: {error}", path.display());
                return;
            }
            let payload = serde_json::json!({
                "sessionId": session_id,
                "index": piece.index,
                "path": path.to_string_lossy(),
                "offsetMs": piece.offset_frames * 1000 / u64::from(PREVIEW_RATE),
                "durationMs": piece.samples.len() as u64 * 1000 / u64::from(PREVIEW_RATE),
            });
            app.emit_to("main", event, payload).ok();
        });
    }
}

/// A session's preview: what it keeps and where its pieces go.
pub struct LivePreview {
    tap: Tap,
    publisher: Publisher,
    /// Added: the continuous stream this session's audio goes to instead of pieces, once one
    /// was started for it (`live_stream_start`).
    stream: Option<super::live_stream::Sink>,
}

impl LivePreview {
    /// None for dictation, which is never previewed.
    pub fn for_session(
        app: &AppHandle,
        session_id: &str,
        ephemeral: bool,
        formats: &[WavFormat],
    ) -> Option<std::cell::RefCell<Self>> {
        (!ephemeral).then(|| {
            std::cell::RefCell::new(Self {
                tap: Tap::new(formats),
                publisher: Publisher::new(app, session_id),
                stream: None,
            })
        })
    }
}

fn frames_to_ms(frames: u64) -> u64 {
    frames * 1000 / u64::from(PREVIEW_RATE)
}

impl LivePreview {
    /// Added: the stream started for this session, picked up on the first tick after its start.
    fn stream(&mut self, session_id: &str) -> Option<&super::live_stream::Sink> {
        if self.stream.as_ref().is_some_and(|sink| !sink.is_current(session_id)) {
            self.stream = None;
        }
        if self.stream.is_none() {
            self.stream = super::live_stream::sink(session_id);
        }
        self.stream.as_ref()
    }

    /// Added: hand the stream what is ready; a stream that is gone gives the pieces back.
    fn feed_stream(&mut self, session_id: &str, all: bool) -> bool {
        if self.stream(session_id).is_none() {
            return false;
        }
        if let Some(piece) = self.tap.drain(all) {
            let sink = self.stream.as_ref().expect("checked above");
            if !sink.audio(frames_to_ms(piece.offset_frames), piece.samples) {
                self.stream = None;
            }
        }
        true
    }
}

impl super::Session {
    /// A chunk the writer is about to write: before Stop, and, for a stream, the tail captured
    /// before Stop too (`stop_ns`), so the last words are heard.
    pub(super) fn preview_chunk(&self, message: &super::capture::Msg, stop_ns: Option<u64>) {
        if let (Some(preview), super::capture::Msg::Chunk { source, at_ns, data, .. }) = (&self.preview, message) {
            let mut preview = preview.borrow_mut();
            let streaming = preview.stream.is_some();
            if stop_ns.is_some_and(|stop_ns| !streaming || *at_ns > stop_ns) {
                return;
            }
            // A running stream keeps its audio even if the piece preview is switched off.
            let enabled = enabled() || streaming;
            preview.tap.push(*source, *at_ns, data, enabled);
        }
    }

    /// Hand over every piece that is ready, or, while a stream runs, every sample.
    pub(super) fn preview_poll(&self) {
        if let Some(preview) = &self.preview {
            let mut preview = preview.borrow_mut();
            if preview.feed_stream(&self.info.id, false) {
                return;
            }
            while let Some(piece) = preview.tap.poll() {
                preview.publisher.publish(piece);
            }
            if DRAFT_WANTED.load(Ordering::SeqCst) && enabled() {
                if let Some(draft) = preview.tap.draft() {
                    DRAFT_WANTED.store(false, Ordering::SeqCst);
                    preview.publisher.publish_draft(draft);
                }
            }
        }
    }

    /// Added: the recording stopped. A stream gets the rest of the audio and is finished; one
    /// started but never fed is finished too.
    pub(super) fn preview_finish(&self) {
        if let Some(preview) = &self.preview {
            preview.borrow_mut().feed_stream(&self.info.id, true);
        }
        super::live_stream::end(&self.info.id);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn format(sample_rate: u32, channels: u16) -> WavFormat {
        WavFormat {
            sample_rate,
            channels,
            sample_format: SampleFormat::F32,
        }
    }

    fn bytes(samples: &[f32]) -> Vec<u8> {
        samples.iter().flat_map(|sample| sample.to_le_bytes()).collect()
    }

    /// `seconds` of a tone (speech-like level) at `rate`, interleaved over `channels`.
    fn tone(rate: u32, channels: u16, seconds: f32, level: f32) -> Vec<f32> {
        let frames = (rate as f32 * seconds) as usize;
        (0..frames)
            .flat_map(|i| {
                let value = level * (i as f32 * 0.07).sin();
                std::iter::repeat_n(value, usize::from(channels))
            })
            .collect()
    }

    #[test]
    fn a_48k_stereo_source_becomes_16k_mono() {
        let mut tap = Tap::new(&[format(48_000, 2)]);
        tap.push(0, 0, &bytes(&tone(48_000, 2, 1.0, 0.5)), true);
        assert!((tap.mixed.len() as i64 - 16_000).abs() <= 1, "{}", tap.mixed.len());
    }

    #[test]
    fn an_8k_source_is_stretched_to_16k() {
        let mut tap = Tap::new(&[format(8_000, 1)]);
        tap.push(0, 0, &bytes(&tone(8_000, 1, 1.0, 0.5)), true);
        assert!((tap.mixed.len() as i64 - 16_000).abs() <= 2, "{}", tap.mixed.len());
    }

    #[test]
    fn i16_samples_are_read() {
        let mut tap = Tap::new(&[WavFormat {
            sample_rate: 16_000,
            channels: 1,
            sample_format: SampleFormat::I16,
        }]);
        let data: Vec<u8> = [16_384i16, -16_384].iter().flat_map(|sample| sample.to_le_bytes()).collect();
        tap.push(0, 0, &data, true);
        assert_eq!(tap.mixed, vec![0.5, -0.5]);
    }

    #[test]
    fn nothing_is_cut_before_the_minimum() {
        let mut tap = Tap::new(&[format(16_000, 1)]);
        let mut audio = tone(16_000, 1, 1.0, 0.3);
        audio.extend(vec![0.0; 14_000]);
        tap.push(0, 0, &bytes(&audio), true);
        assert_eq!(tap.poll(), None);
    }

    #[test]
    fn a_piece_is_cut_in_a_pause() {
        let mut tap = Tap::new(&[format(16_000, 1)]);
        let mut audio = tone(16_000, 1, 3.5, 0.3);
        audio.extend(vec![0.0; 8_000]);
        audio.extend(tone(16_000, 1, 1.5, 0.3));
        tap.push(0, 0, &bytes(&audio), true);
        let piece = tap.poll().expect("a piece");
        assert_eq!(piece.index, 0);
        assert_eq!(piece.offset_frames, 0);
        // Inside the half second of silence that starts at 3.5 s.
        assert!((56_000..64_000).contains(&piece.samples.len()), "{}", piece.samples.len());
        assert_eq!(tap.base, piece.samples.len() as u64);
        assert_eq!(tap.poll(), None, "the rest waits for more audio");
    }

    #[test]
    fn continuous_speech_is_cut_at_the_maximum() {
        let mut tap = Tap::new(&[format(16_000, 1)]);
        tap.push(0, 0, &bytes(&tone(16_000, 1, 4.0, 0.3)), true);
        assert_eq!(tap.poll(), None);
        tap.push(0, 4_000_000_000, &bytes(&tone(16_000, 1, 1.5, 0.3)), true);
        let piece = tap.poll().expect("cut at the maximum");
        assert!(piece.samples.len() >= seconds(QUICK.search_from_seconds));
    }

    #[test]
    fn pieces_get_longer_while_the_engine_falls_behind() {
        let mut audio = tone(16_000, 1, 2.5, 0.3);
        audio.extend(vec![0.0; 8_000]);
        audio.extend(tone(16_000, 1, 0.8, 0.3));
        assert!(cut_point(&audio, QUICK).is_some());
        assert_eq!(cut_point(&audio, RELAXED), None, "too short for the relaxed pace");
        let speech = tone(16_000, 1, 7.0, 0.3);
        assert!(cut_point(&speech, QUICK).is_some());
        assert_eq!(
            cut_point(&speech, RELAXED),
            None,
            "continuous speech waits for the relaxed maximum"
        );
    }

    #[test]
    fn a_draft_is_the_audio_still_waiting_for_its_cut() {
        let mut tap = Tap::new(&[format(16_000, 1)]);
        tap.push(0, 0, &bytes(&tone(16_000, 1, 0.5, 0.3)), true);
        assert_eq!(tap.draft(), None, "too short to be worth a request");
        tap.push(0, 500_000_000, &bytes(&tone(16_000, 1, 1.0, 0.3)), true);
        let draft = tap.draft().expect("a draft");
        assert_eq!(draft.index, 0);
        assert_eq!(draft.samples.len(), tap.mixed.len());
        assert_eq!(tap.poll(), None, "a draft cuts nothing");
    }

    #[test]
    fn two_sources_are_mixed_on_one_timeline() {
        let mut tap = Tap::new(&[format(16_000, 1), format(16_000, 1)]);
        tap.push(0, 0, &bytes(&[0.25; 100]), true);
        tap.push(1, 0, &bytes(&[0.5; 100]), true);
        assert_eq!(tap.mixed.len(), 100);
        assert!(tap.mixed.iter().all(|sample| (*sample - 0.75).abs() < 1e-6));
    }

    #[test]
    fn a_late_source_starts_where_its_clock_says() {
        let mut tap = Tap::new(&[format(16_000, 1), format(16_000, 1)]);
        tap.push(0, 0, &bytes(&[0.25; 16_000]), true);
        // 0.5 s later on the recorder's clock.
        tap.push(1, 500_000_000, &bytes(&[0.5; 100]), true);
        assert!((tap.mixed[8_000] - 0.75).abs() < 1e-6);
        assert!((tap.mixed[7_999] - 0.25).abs() < 1e-6);
    }

    #[test]
    fn switching_off_drops_what_was_kept() {
        let mut tap = Tap::new(&[format(16_000, 1)]);
        tap.push(0, 0, &bytes(&[0.25; 1_000]), true);
        tap.push(0, 1, &bytes(&[0.25; 1_000]), false);
        assert!(tap.mixed.is_empty());
        // Back on 10 s into the recording: the next piece starts there, with no silence before it.
        tap.push(0, 10_000_000_000, &bytes(&[0.25; 1_000]), true);
        assert_eq!(tap.base, 160_000, "later pieces keep their place in the recording");
        assert_eq!(tap.mixed.len(), 1_000);
    }

    #[test]
    fn a_stream_takes_everything_but_the_settle_margin_in_order() {
        let mut tap = Tap::new(&[format(16_000, 1)]);
        tap.push(0, 0, &bytes(&[0.25; 8_000]), true);
        let first = tap.drain(false).expect("audio older than the margin");
        assert_eq!(first.offset_frames, 0);
        assert_eq!(first.samples.len(), 8_000 - seconds(SETTLE_SECONDS));
        assert_eq!(tap.mixed.len(), seconds(SETTLE_SECONDS));
        tap.push(0, 500_000_000, &bytes(&[0.5; 1_000]), true);
        let second = tap.drain(false).expect("the next run");
        assert_eq!(second.offset_frames, first.samples.len() as u64, "no gap, no overlap");
        assert_eq!(second.samples.len(), 1_000);
        let last = tap.drain(true).expect("the margin, at the end");
        assert_eq!(last.offset_frames, 8_000 + 1_000 - seconds(SETTLE_SECONDS) as u64);
        assert_eq!(tap.drain(true), None, "nothing left");
        assert_eq!(tap.poll(), None);
    }

    #[test]
    fn a_stream_waits_while_only_the_margin_is_there() {
        let mut tap = Tap::new(&[format(16_000, 1)]);
        tap.push(0, 0, &bytes(&[0.25; 100]), true);
        assert_eq!(tap.drain(false), None);
        assert_eq!(tap.drain(true).map(|piece| piece.samples.len()), Some(100));
    }

    #[test]
    fn a_stream_starts_where_the_uncut_audio_starts() {
        let mut tap = Tap::new(&[format(16_000, 1)]);
        let mut audio = tone(16_000, 1, 3.5, 0.3);
        audio.extend(vec![0.0; 8_000]);
        audio.extend(tone(16_000, 1, 1.5, 0.3));
        tap.push(0, 0, &bytes(&audio), true);
        let piece = tap.poll().expect("a piece cut before the stream");
        let streamed = tap.drain(true).expect("the rest");
        assert_eq!(streamed.offset_frames, piece.samples.len() as u64);
        assert_eq!(frames_to_ms(16_000), 1_000);
    }

    #[test]
    fn silence_is_not_worth_a_request() {
        assert!(!has_signal(&[0.0; 16_000]));
        assert!(!has_signal(&[0.001; 16_000]));
        assert!(has_signal(&tone(16_000, 1, 1.0, 0.2)));
    }
}
