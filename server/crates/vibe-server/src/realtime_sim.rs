//! `vibe-server realtime-sim`: feed a file to a realtime stream the way a recording would, and
//! measure how far the text trails the audio.

use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use nemotron_rs::{Stream, StreamOptions, StreamUpdate, Token, FRAME_MS};

use crate::server::realtime::{load_model, RealtimeUpdate};

pub struct SimArgs {
    pub model: String,
    pub audio: String,
    pub language: String,
    pub block_ms: u64,
    /// New audio before the volatile text is decoded again.
    pub volatile_ms: u64,
    /// Feed blocks at the pace they would be recorded; otherwise as fast as possible.
    pub realtime: bool,
    pub no_gpu: bool,
    pub quiet: bool,
}

#[derive(Default)]
struct Latencies {
    volatile: Vec<f64>,
    final_: Vec<f64>,
}

fn mean(values: &[f64]) -> f64 {
    if values.is_empty() {
        0.0
    } else {
        values.iter().sum::<f64>() / values.len() as f64
    }
}

fn percentile(values: &[f64], p: f64) -> f64 {
    if values.is_empty() {
        return 0.0;
    }
    let mut sorted = values.to_vec();
    sorted.sort_by(f64::total_cmp);
    sorted[((sorted.len() - 1) as f64 * p).round() as usize]
}

pub fn run(args: SimArgs) -> anyhow::Result<()> {
    let samples = crate::audio::read_file_with_options(&args.audio, crate::audio::ReadOptions::default())?;
    let duration = samples.len() as f64 / 16_000.0;
    let model = Arc::new(Mutex::new(load_model(&args.model, args.no_gpu)?));
    let options = StreamOptions {
        volatile_step: args.volatile_ms as usize * 16,
        ..StreamOptions::default()
    };
    let mut stream = Stream::new(model, &args.language, options)?;
    let block = (args.block_ms as usize * 16).max(1);
    let start = Instant::now();
    let mut compute = Duration::ZERO;
    let mut slowest = Duration::ZERO;
    // Token (frame, id) -> wall time it was first shown, as audio time.
    let mut first_seen: HashMap<(usize, u32), f64> = HashMap::new();
    let mut latencies = Latencies::default();
    let mut text = Vec::new();
    let mut fed = 0usize;

    let mut absorb = |update: &StreamUpdate, now: f64, text: &mut Vec<String>, quiet: bool| {
        let word_end = |token: &Token| (token.frame as u64 + 1) as f64 * FRAME_MS as f64 / 1000.0;
        if let Some(volatile) = &update.volatile {
            for token in &volatile.tokens {
                first_seen.entry((token.frame, token.id)).or_insert_with(|| {
                    latencies.volatile.push(now - word_end(token));
                    now
                });
            }
        }
        for sentence in &update.finals {
            for token in &sentence.tokens {
                first_seen.entry((token.frame, token.id)).or_insert_with(|| {
                    latencies.volatile.push(now - word_end(token));
                    now
                });
                latencies.final_.push(now - word_end(token));
            }
            text.push(sentence.text.clone());
        }
        if !quiet {
            let shown = RealtimeUpdate::from(update.clone());
            for sentence in &shown.finals {
                println!(
                    "{now:7.2}s FINAL    [{:.2}-{:.2}] {}",
                    sentence.start_ms as f64 / 1000.0,
                    sentence.end_ms as f64 / 1000.0,
                    sentence.text
                );
            }
            if let Some(volatile) = &shown.volatile {
                println!("{now:7.2}s volatile {}", volatile.text);
            }
        }
    };

    while fed < samples.len() {
        let end = (fed + block).min(samples.len());
        let audio_end = end as f64 / 16_000.0;
        if args.realtime {
            let due = Duration::from_secs_f64(audio_end);
            if let Some(wait) = due.checked_sub(start.elapsed()) {
                std::thread::sleep(wait);
            }
        }
        let t0 = Instant::now();
        let update = stream.push(&samples[fed..end])?;
        let took = t0.elapsed();
        compute += took;
        slowest = slowest.max(took);
        fed = end;
        // Audio time at which the text appears: when it was recorded plus how long it took,
        // and, in realtime, any backlog.
        let now = if args.realtime {
            start.elapsed().as_secs_f64()
        } else {
            audio_end + took.as_secs_f64()
        };
        absorb(&update, now, &mut text, args.quiet);
    }
    let t0 = Instant::now();
    let update = stream.finish()?;
    compute += t0.elapsed();
    let now = if args.realtime {
        start.elapsed().as_secs_f64()
    } else {
        duration + t0.elapsed().as_secs_f64()
    };
    absorb(&update, now, &mut text, args.quiet);

    let chunks = (samples.len() / nemotron_rs::CHUNK_SAMPLES).max(1);
    println!("--- text\n{}", text.join(" "));
    println!(
        "--- audio {duration:.1} s, compute {:.2} s, real-time factor {:.3}, {:.0} ms per chunk on average, slowest push {:.0} ms",
        compute.as_secs_f64(),
        compute.as_secs_f64() / duration,
        compute.as_secs_f64() * 1000.0 / chunks as f64,
        slowest.as_secs_f64() * 1000.0
    );
    println!(
        "--- latency first shown: mean {:.2} s, p90 {:.2} s; final: mean {:.2} s, p90 {:.2} s",
        mean(&latencies.volatile),
        percentile(&latencies.volatile, 0.9),
        mean(&latencies.final_),
        percentile(&latencies.final_, 0.9)
    );
    Ok(())
}
