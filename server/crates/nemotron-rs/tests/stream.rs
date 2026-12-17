//! Streaming must hear what the whole-file encoder hears. Needs a model and a 16 kHz mono WAV:
//! `NEMOTRON_MODEL=... NEMOTRON_TEST_WAV=... cargo test -p nemotron-rs --test stream`.

use std::sync::{Arc, Mutex};

use nemotron_rs::{MelConfig, MelFrontend, Model, Stream, StreamOptions};

fn inputs() -> Option<(String, Vec<f32>)> {
    let model = std::env::var("NEMOTRON_MODEL").ok()?;
    let wav = std::env::var("NEMOTRON_TEST_WAV").ok()?;
    let mut reader = hound::WavReader::open(wav).expect("test wav");
    assert_eq!(reader.spec().sample_rate, 16_000);
    assert_eq!(reader.spec().channels, 1);
    let samples = match reader.spec().sample_format {
        hound::SampleFormat::Int => reader
            .samples::<i16>()
            .map(|sample| f32::from(sample.unwrap()) / 32_768.0)
            .collect(),
        hound::SampleFormat::Float => reader.samples::<f32>().map(Result::unwrap).collect(),
    };
    Some((model, samples))
}

#[test]
fn streaming_hears_what_the_whole_file_encoder_hears() {
    let Some((path, samples)) = inputs() else {
        eprintln!("NEMOTRON_MODEL / NEMOTRON_TEST_WAV not set; skipped");
        return;
    };
    let model = Model::load_with(&path, false).expect("model");
    let language = std::env::var("NEMOTRON_LANGUAGE").unwrap_or_else(|_| "auto".into());
    // Whole audio, cut to whole chunks so both see the same frames.
    let whole = &samples[..samples.len() / nemotron_rs::CHUNK_SAMPLES * nemotron_rs::CHUNK_SAMPLES];
    let features = MelFrontend::new(MelConfig::default()).unwrap().compute(whole).unwrap();
    let (encoded, shape) = model.encode(&features, model.prompt_id(&language).unwrap()).unwrap();
    let frames = whole.len() / nemotron_rs::SAMPLES_PER_FRAME;
    let dimension = shape[0] as usize;
    let offline: Vec<u32> = model
        .decode(&encoded[..frames * dimension], frames)
        .unwrap()
        .into_iter()
        .map(|token| token.id)
        .collect();

    let model = Arc::new(Mutex::new(model));
    let mut stream = Stream::new(model, &language, StreamOptions::default()).unwrap();
    let mut streamed = Vec::new();
    for block in whole.chunks(3_200) {
        let update = stream.push(block).unwrap();
        streamed.extend(update.finals.into_iter().flat_map(|sentence| sentence.tokens));
    }
    let update = stream.finish().unwrap();
    streamed.extend(update.finals.into_iter().flat_map(|sentence| sentence.tokens));
    let streamed: Vec<u32> = streamed.into_iter().map(|token| token.id).collect();
    assert!(!offline.is_empty());
    // Encoding 14 frames at a time instead of all at once takes other matmul kernels, whose
    // rounding can tip a rare token; anything beyond that is a streaming bug.
    let distance = edit_distance(&streamed, &offline);
    assert!(
        distance * 50 <= offline.len(),
        "{distance} edits in {} tokens\nstreamed {streamed:?}\noffline  {offline:?}",
        offline.len()
    );
}

fn edit_distance(a: &[u32], b: &[u32]) -> usize {
    let mut previous: Vec<usize> = (0..=b.len()).collect();
    for (i, x) in a.iter().enumerate() {
        let mut current = vec![i + 1; b.len() + 1];
        for (j, y) in b.iter().enumerate() {
            current[j + 1] = (previous[j] + usize::from(x != y))
                .min(previous[j + 1] + 1)
                .min(current[j] + 1);
        }
        previous = current;
    }
    previous[b.len()]
}
