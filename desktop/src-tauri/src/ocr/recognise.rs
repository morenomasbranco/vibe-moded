//! What a line says. The model goes along the line and tells, step by step, which letter it is on.

use std::path::Path;
use std::sync::Arc;

use eyre::{eyre, Result};
use image::imageops::{self, FilterType};
use image::RgbImage;
use rten::{Model, RunOptions, ThreadPool};
use rten_tensor::prelude::*;
use rten_tensor::NdTensor;
use serde::Serialize;

use super::detect::Found;

/// The model knows 18 709 signs; these are the ones of the languages written in our letters, with
/// the number it calls them by. What it takes for any other is an icon.
const LETTERS: &str = include_str!("letters.txt");

/// The model reads lines this tall…
const HEIGHT: u32 = 48;
/// …and with more room between the letters it sees the accents on the narrow ones better, or worse.
const STRETCHES: [f32; 3] = [1.0, 1.25, 1.5];
/// A little of what is before and after the line, of its height.
const MARGIN: f32 = 0.15;
const NARROWEST: u32 = 16;

/// One way of reading a line.
#[derive(Debug, Clone, Default, Serialize)]
pub struct Reading {
    pub text: String,
    /// How sure the model was of each letter, up to 100.
    pub sure: Vec<u8>,
}

pub struct Recogniser {
    model: Model,
    /// By the number the model calls them; none for the signs of other scripts.
    letters: Vec<Option<char>>,
}

/// Runs the model on one core, and each caller on its own.
pub fn alone() -> RunOptions {
    RunOptions::default().with_thread_pool(Some(Arc::new(ThreadPool::with_num_threads(1))))
}

impl Recogniser {
    pub fn load(path: &Path) -> Result<Self> {
        let model = Model::load_file(path).map_err(|error| eyre!("could not open {}: {error}", path.display()))?;
        Ok(Self {
            model,
            letters: letters(),
        })
    }

    pub fn read(&self, picture: &RgbImage, line: &Found, options: &RunOptions) -> Result<Vec<Reading>> {
        let margin = (line.height as f32 * MARGIN).round() as u32;
        let x = line.x.saturating_sub(margin);
        let width = (line.x + line.width + margin).min(picture.width()) - x;
        let crop = imageops::crop_imm(picture, x, line.y, width, line.height).to_image();
        STRETCHES
            .iter()
            .map(|stretch| self.read_once(&crop, *stretch, options))
            .collect()
    }

    fn read_once(&self, line: &RgbImage, stretch: f32, options: &RunOptions) -> Result<Reading> {
        let width = (line.width() as f32 * HEIGHT as f32 / line.height() as f32 * stretch).round() as u32;
        let shown = imageops::resize(line, width.max(NARROWEST), HEIGHT, FilterType::Triangle);
        let width = shown.width() as usize;
        let input = NdTensor::from_data(
            [1, 3, HEIGHT as usize, width],
            super::planes(&shown, width, [0.5; 3], [0.5; 3]),
        );
        let output = self.model.run_one(input.view().into(), Some(options.clone()))?;
        let steps: NdTensor<f32, 3> = output.try_into()?;
        let signs = steps.size(2);
        if signs == 0 {
            return Err(eyre!("the model answered nothing"));
        }
        let steps = steps.to_vec();
        Ok(spell(steps.chunks_exact(signs), &self.letters))
    }
}

fn letters() -> Vec<Option<char>> {
    let mut letters = Vec::new();
    for line in LETTERS.lines() {
        let Some((number, letter)) = line.split_once(' ') else {
            continue;
        };
        let (Ok(number), Some(letter)) = (number.parse::<usize>(), letter.chars().next()) else {
            continue;
        };
        if letters.len() <= number {
            letters.resize(number + 1, None);
        }
        letters[number] = Some(letter);
    }
    letters
}

/// The likeliest sign at each step, where the same one twice in a row is one letter and sign 0 is none.
fn spell<'a>(steps: impl Iterator<Item = &'a [f32]>, letters: &[Option<char>]) -> Reading {
    let mut reading = Reading::default();
    let mut last = 0;
    for likely in steps {
        let mut best = 0;
        for (sign, chance) in likely.iter().enumerate() {
            if *chance > likely[best] {
                best = sign;
            }
        }
        if let Some(letter) = letters.get(best).copied().flatten() {
            let sure = (likely[best].clamp(0.0, 1.0) * 100.0) as u8;
            if best != last {
                reading.text.push(letter);
                reading.sure.push(sure);
            } else if let Some(before) = reading.sure.last_mut() {
                *before = sure.max(*before);
            }
        }
        last = best;
    }
    reading
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_letters_of_portuguese_names_are_known() {
        let known = letters();
        assert_eq!(known[0], None);
        for letter in "José Araújo, Müller Gonçalves «Çalhanoğlu» 4.º (90+3')".chars() {
            assert!(known.contains(&Some(letter)), "{letter} is missing");
        }
    }

    #[test]
    fn a_letter_held_is_one_and_two_with_a_pause_are_two() {
        let letters = [None, Some('l'), Some('i'), None];
        let step = |sign: usize, chance: f32| {
            let mut step = vec![0.0; 4];
            step[sign] = chance;
            step
        };
        // "lli", and the sign of another script in the middle.
        let steps = [
            step(1, 0.5),
            step(1, 0.9),
            step(0, 1.0),
            step(1, 0.7),
            step(3, 1.0),
            step(2, 1.0),
        ];
        let reading = spell(steps.iter().map(Vec::as_slice), &letters);
        assert_eq!(reading.text, "lli");
        assert_eq!(reading.sure, [90, 70, 100]);
    }
}
