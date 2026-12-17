//! Continuous recognition: audio goes in as it is captured and text comes out as it is heard.
//!
//! Nemotron's encoder attends in chunks of 14 frames (1.12 s), each to itself and to the four
//! chunks before it, and its convolutions are causal; the RNN-T decoder only needs its own state.
//! So a stream commits one chunk at a time: once a chunk's audio is complete it goes through the
//! encoder alone, with the caches the chunks before it left (`encoder_step`), and its frames are
//! decoded from the decoder state the previous chunk left. That gives the same words as
//! transcribing the whole recording at once, at the cost of one chunk per chunk. Committed words
//! never change.
//!
//! The chunk still being heard is decoded too, from a copy of that state, as volatile text that
//! the next update may revise.

use std::sync::{Arc, Mutex};

use crate::decoder::{Decoder, DecoderState};
use crate::encoder_step::EncoderCache;
use crate::segment::{ends_sentence, split_sentences};
use crate::{Error, MelConfig, MelFrontend, Model, Result, Token, Transcription};

/// Encoder frames per chunk of the cache-aware encoder (`chunk_mask(_, 56, 13)`).
pub const CHUNK_FRAMES: usize = 14;
/// Audio samples per encoder frame at 16 kHz (80 ms).
pub const SAMPLES_PER_FRAME: usize = 1_280;
/// Audio samples per chunk (1.12 s).
pub const CHUNK_SAMPLES: usize = CHUNK_FRAMES * SAMPLES_PER_FRAME;
/// Milliseconds per encoder frame.
pub const FRAME_MS: u64 = 80;

/// Chunks of earlier audio the mel frontend and the subsampling convolutions get before a chunk;
/// they reach back about 150 ms.
const STEM_CONTEXT_CHUNKS: usize = 1;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct StreamOptions {
    /// New audio, in samples, before the volatile text is decoded again.
    pub volatile_step: usize,
    /// Frames without a new word after which an unfinished sentence is final anyway.
    pub pause_frames: usize,
    /// Frames a sentence may run before it is final anyway.
    pub max_sentence_frames: usize,
}

impl Default for StreamOptions {
    fn default() -> Self {
        Self {
            volatile_step: 4_800,
            pause_frames: 12,
            max_sentence_frames: 150,
        }
    }
}

/// What a push changed. `finals` are new sentences, in order, never revised. `volatile` is the
/// whole text heard after them so far (`None`: nothing), and replaces the previous one.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct StreamUpdate {
    pub finals: Vec<Transcription>,
    pub volatile: Option<Transcription>,
}

pub struct Stream {
    // The decoder points into the model's weights: dropped before the model.
    decoder: Decoder,
    state: DecoderState,
    cache: EncoderCache,
    frontend: MelFrontend,
    model: Arc<Mutex<Model>>,
    prompt: usize,
    options: StreamOptions,
    /// Audio from `audio_start` (a chunk boundary, in samples since the stream began).
    audio: Vec<f32>,
    audio_start: usize,
    /// Chunks committed so far.
    committed: usize,
    /// Committed tokens of the sentence still open.
    pending: Vec<Token>,
    /// Tokens of the chunk being heard, as last decoded, and the sample count they cover.
    partial: Vec<Token>,
    partial_at: usize,
    /// The current gap between volatile decodes, in samples: it widens while they cost more
    /// than half the audio they follow, so a slow machine still keeps up with the speaker.
    volatile_step: usize,
    finished: bool,
}

// The decoder's graphs and runtime are plain heap state owned by the stream and only used through
// `&mut self`; the model behind them is shared under a mutex that every computation holds.
unsafe impl Send for Stream {}

impl Stream {
    pub fn new(model: Arc<Mutex<Model>>, language: &str, options: StreamOptions) -> Result<Self> {
        let (decoder, state, cache, prompt) = {
            let model = model.lock().map_err(|_| Error::Ggml("model lock poisoned"))?;
            (
                Decoder::new(&model)?,
                DecoderState::new(&model),
                EncoderCache::new(&model),
                model.prompt_id(language)?,
            )
        };
        Ok(Self {
            decoder,
            state,
            cache,
            frontend: MelFrontend::new(MelConfig::default())?,
            model,
            prompt,
            options: Options::checked(options),
            audio: Vec::new(),
            audio_start: 0,
            committed: 0,
            pending: Vec::new(),
            partial: Vec::new(),
            partial_at: 0,
            volatile_step: options.volatile_step.max(SAMPLES_PER_FRAME),
            finished: false,
        })
    }

    /// Samples received so far.
    pub fn samples(&self) -> usize {
        self.audio_start + self.audio.len()
    }

    /// Feed 16 kHz mono samples, in order.
    pub fn push(&mut self, samples: &[f32]) -> Result<StreamUpdate> {
        if self.finished {
            return Err(Error::Ggml("stream already finished"));
        }
        self.audio.extend_from_slice(samples);
        let mut committed_any = false;
        while self.samples() >= (self.committed + 1) * CHUNK_SAMPLES {
            self.commit_chunk()?;
            committed_any = true;
        }
        if committed_any {
            self.partial.clear();
            self.partial_at = self.committed * CHUNK_SAMPLES;
        }
        let finals = self.take_finals(false);
        let heard = self.samples() - self.committed * CHUNK_SAMPLES;
        if heard >= SAMPLES_PER_FRAME && self.samples() >= self.partial_at + self.volatile_step {
            let started = std::time::Instant::now();
            self.partial = self.decode_partial(false)?;
            self.partial_at = self.samples();
            self.volatile_step = next_volatile_step(
                self.volatile_step,
                self.options.volatile_step.max(SAMPLES_PER_FRAME),
                started.elapsed(),
            );
        }
        Ok(StreamUpdate {
            finals,
            volatile: self.volatile(),
        })
    }

    /// No more audio: everything heard becomes final.
    pub fn finish(&mut self) -> Result<StreamUpdate> {
        if self.finished {
            return Ok(StreamUpdate::default());
        }
        self.finished = true;
        if self.samples() > self.committed * CHUNK_SAMPLES {
            let tail = self.decode_partial(true)?;
            self.pending.extend(tail);
        }
        self.partial.clear();
        Ok(StreamUpdate {
            finals: self.take_finals(true),
            volatile: None,
        })
    }

    /// The audio that `chunk` (as heard so far) and the context of its stem take.
    fn window(&self, chunk: usize) -> (usize, &[f32]) {
        let first = window_first(chunk, STEM_CONTEXT_CHUNKS);
        let from = first * CHUNK_SAMPLES - self.audio_start;
        let to = ((chunk + 1) * CHUNK_SAMPLES).min(self.samples()) - self.audio_start;
        (first, &self.audio[from..to])
    }

    /// The subsampled frames of `chunk`, at most `frames` of them.
    fn stem(&self, model: &Model, chunk: usize, frames: usize) -> Result<(Vec<f32>, usize)> {
        let (first, samples) = self.window(chunk);
        let features = self.frontend.compute(samples)?;
        let (stem, shape) = model.encode_stem(&features)?;
        let dimension = shape[0] as usize;
        let local = (chunk - first) * CHUNK_FRAMES;
        let count = frames.min((shape[1] as usize).saturating_sub(local));
        Ok((stem[local * dimension..(local + count) * dimension].to_vec(), count))
    }

    /// Encode and decode the first `frames` frames of the chunk being heard. `commit` keeps the
    /// encoder cache and the decoder state for the next chunk; otherwise nothing changes.
    fn run_chunk(&mut self, frames: usize, commit: bool) -> Result<Vec<Token>> {
        let chunk = self.committed;
        let model = self.model.lock().map_err(|_| Error::Ggml("model lock poisoned"))?;
        let (stem, frames) = self.stem(&model, chunk, frames)?;
        if frames == 0 {
            return Ok(Vec::new());
        }
        let keep = commit && frames == CHUNK_FRAMES;
        let (encoded, cache) = model.encode_step(&stem, frames, &self.cache, self.prompt, keep)?;
        let offset = chunk * CHUNK_FRAMES;
        if commit {
            if let Some(cache) = cache {
                self.cache = cache;
            }
            self.decoder.decode(&model, &mut self.state, &encoded, frames, offset)
        } else {
            let mut state = self.state.clone();
            self.decoder.decode(&model, &mut state, &encoded, frames, offset)
        }
    }

    fn commit_chunk(&mut self) -> Result<()> {
        let tokens = self.run_chunk(CHUNK_FRAMES, true)?;
        self.pending.extend(tokens);
        self.committed += 1;
        let keep_from = window_first(self.committed, STEM_CONTEXT_CHUNKS) * CHUNK_SAMPLES;
        if keep_from > self.audio_start {
            self.audio.drain(..keep_from - self.audio_start);
            self.audio_start = keep_from;
        }
        Ok(())
    }

    /// Decode the chunk still being heard. `commit`: the stream's end, its state is kept.
    fn decode_partial(&mut self, commit: bool) -> Result<Vec<Token>> {
        let heard = self.samples() - self.committed * CHUNK_SAMPLES;
        // Short audio cannot go through the mel frontend's reflect padding.
        if self.window(self.committed).1.len() <= 512 {
            return Ok(Vec::new());
        }
        let complete = if commit {
            heard.div_ceil(SAMPLES_PER_FRAME)
        } else {
            heard / SAMPLES_PER_FRAME
        };
        self.run_chunk(complete.min(CHUNK_FRAMES), commit)
    }

    fn volatile(&self) -> Option<Transcription> {
        let tokens: Vec<Token> = self.pending.iter().chain(self.partial.iter()).cloned().collect();
        let text = self.text(&tokens);
        (!text.is_empty()).then_some(Transcription { text, tokens })
    }

    fn text(&self, tokens: &[Token]) -> String {
        let ids = tokens.iter().map(|token| token.id).collect::<Vec<_>>();
        match self.model.lock() {
            Ok(model) => model.tokenizer().decode_clean(&ids),
            Err(_) => String::new(),
        }
    }

    /// Move finished sentences out of `pending`. `all`: the stream ended, nothing stays open.
    fn take_finals(&mut self, all: bool) -> Vec<Transcription> {
        if self.pending.is_empty() {
            return Vec::new();
        }
        let Ok(model) = self.model.lock() else {
            return Vec::new();
        };
        let tokenizer = model.tokenizer();
        let mut sentences = split_sentences(std::mem::take(&mut self.pending), tokenizer);
        let heard_frames = self.committed * CHUNK_FRAMES;
        if let Some(last) = sentences.pop() {
            let first = last.tokens.first().map_or(heard_frames, |token| token.frame);
            let newest = last.tokens.last().map_or(heard_frames, |token| token.frame);
            if all || ends_sentence(&last.text) || heard_frames.saturating_sub(newest) >= self.options.pause_frames {
                sentences.push(last);
            } else if heard_frames.saturating_sub(first) >= self.options.max_sentence_frames {
                // A long run without a full stop: the words before the last one are final; the
                // last may still be growing.
                let cut = last_word_start(&last.tokens, |id| tokenizer.piece(id).unwrap_or(""));
                if cut > 0 {
                    let (done, open) = last.tokens.split_at(cut);
                    let ids = done.iter().map(|token| token.id).collect::<Vec<_>>();
                    sentences.push(Transcription {
                        text: tokenizer.decode_clean(&ids),
                        tokens: done.to_vec(),
                    });
                    self.pending = open.to_vec();
                } else {
                    self.pending = last.tokens;
                }
            } else {
                self.pending = last.tokens;
            }
        }
        sentences.retain(|sentence| !sentence.text.is_empty());
        sentences
    }
}

/// Index of the last token that starts a word (SentencePiece `▁`), 0 if none but the first.
fn last_word_start<'a>(tokens: &[Token], piece: impl Fn(u32) -> &'a str) -> usize {
    tokens
        .iter()
        .rposition(|token| piece(token.id).starts_with('\u{2581}'))
        .unwrap_or(0)
}

/// The volatile step after a volatile decode took `took`: doubled (up to a chunk) when it cost
/// more than half the audio it waited for, back towards `base` when it cost under a quarter.
fn next_volatile_step(step: usize, base: usize, took: std::time::Duration) -> usize {
    let budget = std::time::Duration::from_secs_f64(step as f64 / 16_000.0);
    if took * 2 > budget {
        (step * 2).min(CHUNK_SAMPLES)
    } else if took * 4 < budget {
        (step / 2).max(base)
    } else {
        step
    }
}

/// The first chunk of the audio kept for `chunk`, `left_chunks` before it.
fn window_first(chunk: usize, left_chunks: usize) -> usize {
    chunk.saturating_sub(left_chunks)
}

struct Options;

impl Options {
    fn checked(mut options: StreamOptions) -> StreamOptions {
        options.volatile_step = options.volatile_step.max(SAMPLES_PER_FRAME);
        options
    }
}

/// Start and end, in milliseconds since the stream began, of a run of tokens.
pub fn span_ms(tokens: &[Token]) -> Option<(u64, u64)> {
    let first = tokens.first()?.frame as u64 * FRAME_MS;
    let last = (tokens.last()?.frame as u64 + 1) * FRAME_MS;
    Some((first, last))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_chunk_is_fourteen_frames_of_eighty_ms() {
        assert_eq!(CHUNK_SAMPLES, 17_920);
        assert_eq!(CHUNK_FRAMES as u64 * FRAME_MS, 1_120);
    }

    #[test]
    fn the_window_starts_at_most_left_chunks_back() {
        assert_eq!(window_first(0, 8), 0);
        assert_eq!(window_first(5, 8), 0);
        assert_eq!(window_first(8, 8), 0);
        assert_eq!(window_first(9, 8), 1);
        assert_eq!(window_first(20, 4), 16);
    }

    #[test]
    fn a_window_of_whole_chunks_encodes_to_fourteen_frames_each_plus_one() {
        // The frontend gives len / 160 + 1 mel frames; three stride-2 causal convolutions
        // (left pad 2, right pad 1, kernel 3) give floor(n / 2) + 1 each.
        for chunks in 1..12 {
            let mut frames = chunks * CHUNK_SAMPLES / 160 + 1;
            for _ in 0..3 {
                frames = frames / 2 + 1;
            }
            assert_eq!(frames, chunks * CHUNK_FRAMES + 1, "{chunks} chunks");
        }
    }

    #[test]
    fn a_long_sentence_is_cut_before_its_last_word() {
        let pieces = ["\u{2581}ali", "\u{2581}at", "r\u{e1}s"];
        let tokens: Vec<Token> = (0..3).map(|id| Token { id, frame: id as usize }).collect();
        assert_eq!(last_word_start(&tokens, |id| pieces[id as usize]), 1);
        assert_eq!(last_word_start(&tokens[1..], |id| pieces[id as usize]), 0);
    }

    #[test]
    fn spans_cover_the_last_frame() {
        let tokens = [Token { id: 1, frame: 3 }, Token { id: 2, frame: 10 }];
        assert_eq!(span_ms(&tokens), Some((240, 880)));
        assert_eq!(span_ms(&[]), None);
    }

    #[test]
    fn volatile_decoding_backs_off_when_it_is_slow() {
        use std::time::Duration;
        assert_eq!(next_volatile_step(4_800, 4_800, Duration::from_millis(200)), 9_600);
        assert_eq!(next_volatile_step(9_600, 4_800, Duration::from_millis(400)), CHUNK_SAMPLES);
        assert_eq!(
            next_volatile_step(CHUNK_SAMPLES, 4_800, Duration::from_secs(5)),
            CHUNK_SAMPLES
        );
        assert_eq!(next_volatile_step(9_600, 4_800, Duration::from_millis(50)), 4_800);
        assert_eq!(next_volatile_step(4_800, 4_800, Duration::from_millis(10)), 4_800);
        assert_eq!(next_volatile_step(9_600, 4_800, Duration::from_millis(200)), 9_600);
    }

    #[test]
    fn the_volatile_step_is_at_least_one_frame() {
        let options = Options::checked(StreamOptions {
            volatile_step: 1,
            ..StreamOptions::default()
        });
        assert_eq!(options.volatile_step, SAMPLES_PER_FRAME);
    }
}
