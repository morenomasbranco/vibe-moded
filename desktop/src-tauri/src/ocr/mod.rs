//! Added: the text in a picture, read on this computer, for the prints that fill in a match.
//!
//! Two small models do it: `detect` finds the lines, `recognise` reads each of them. Both are
//! PP-OCRv6 "small", fetched by `chore setup` and packed with the app, and run in plain Rust, so a
//! print is read the same on every system.

mod detect;
mod recognise;

use std::io::Cursor;
use std::path::Path;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::thread;

use eyre::{bail, eyre, Context, Result};
use image::{ImageReader, Limits, RgbImage, RgbaImage};
use serde::Serialize;

pub use recognise::Reading;

/// A line of text and where it stands in the picture, in its own pixels.
#[derive(Debug, Clone, Serialize)]
pub struct TextLine {
    pub x: u32,
    pub y: u32,
    pub width: u32,
    pub height: u32,
    /// The same line read more than once, each time a little wider: where they differ, one of them is wrong.
    pub readings: Vec<Reading>,
}

/// Larger than any screen; a picture beyond it is refused before it takes the memory.
const MAX_SIDE: u32 = 12_000;
/// A recording may be going on meanwhile, and it goes first.
const MOST_CORES: usize = 4;

pub fn open(bytes: Vec<u8>) -> Result<RgbImage> {
    let mut reader = ImageReader::new(Cursor::new(bytes)).with_guessed_format()?;
    let mut limits = Limits::default();
    limits.max_image_width = Some(MAX_SIDE);
    limits.max_image_height = Some(MAX_SIDE);
    reader.limits(limits);
    opaque(reader.decode().context("not a picture that can be opened")?.into_rgba8())
}

/// Over white: the corners of a window's print are transparent.
pub fn opaque(rgba: RgbaImage) -> Result<RgbImage> {
    if rgba.width() < 32 || rgba.height() < 16 || rgba.width().max(rgba.height()) > MAX_SIDE {
        bail!("a picture of this size cannot be read");
    }
    let mut opaque = RgbImage::new(rgba.width(), rgba.height());
    for (from, to) in rgba.pixels().zip(opaque.pixels_mut()) {
        let [red, green, blue, alpha] = from.0.map(u32::from);
        to.0 = [red, green, blue].map(|colour| ((colour * alpha + 255 * (255 - alpha)) / 255) as u8);
    }
    Ok(opaque)
}

/// Every line of text in the picture, from top to bottom. `models` is the folder of `chore setup`.
pub fn read(picture: &RgbImage, models: &Path) -> Result<Vec<TextLine>> {
    let boxes = detect::Detector::load(&models.join("detect.onnx"))?.lines(picture)?;
    let recogniser = recognise::Recogniser::load(&models.join("recognise.onnx"))?;
    // A line is too little work to share, so each core reads lines of its own.
    let next = AtomicUsize::new(0);
    let work = || -> Result<Vec<TextLine>> {
        let alone = recognise::alone();
        let mut lines = Vec::new();
        while let Some(found) = boxes.get(next.fetch_add(1, Ordering::Relaxed)) {
            let readings = recogniser.read(picture, found, &alone)?;
            if readings.iter().any(|reading| !reading.text.trim().is_empty()) {
                let detect::Found { x, y, width, height } = *found;
                lines.push(TextLine {
                    x,
                    y,
                    width,
                    height,
                    readings,
                });
            }
        }
        Ok(lines)
    };
    let cores = thread::available_parallelism().map_or(1, usize::from).min(MOST_CORES);
    let mut lines = Vec::with_capacity(boxes.len());
    thread::scope(|scope| -> Result<()> {
        let workers: Vec<_> = (0..cores).map(|_| scope.spawn(work)).collect();
        for worker in workers {
            lines.extend(worker.join().map_err(|_| eyre!("a line could not be read"))??);
        }
        Ok(())
    })?;
    lines.sort_by_key(|line| (line.y, line.x));
    Ok(lines)
}

/// The colours as the models were taught them: blue first, one plane after another.
fn planes(picture: &RgbImage, width: usize, mean: [f32; 3], deviation: [f32; 3]) -> Vec<f32> {
    let (own, height) = (picture.width() as usize, picture.height() as usize);
    let mut values = vec![0.0; 3 * width * height];
    for (index, pixel) in picture.pixels().enumerate() {
        let at = index / own * width + index % own;
        for plane in 0..3 {
            values[plane * width * height + at] = (f32::from(pixel.0[2 - plane]) / 255.0 - mean[plane]) / deviation[plane];
        }
    }
    values
}
