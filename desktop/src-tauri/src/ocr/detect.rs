//! Where the lines of text are: the model says how likely each point is to be text, and the
//! patches of likely points are the lines.

use std::path::Path;

use eyre::{eyre, Result};
use image::imageops::{self, FilterType};
use image::RgbImage;
use rten::Model;
use rten_tensor::prelude::*;
use rten_tensor::NdTensor;

/// A line, in the pixels of the picture.
#[derive(Debug, Clone, Copy)]
pub struct Found {
    pub x: u32,
    pub y: u32,
    pub width: u32,
    pub height: u32,
}

/// The longest side the model is shown. A print of a sharp screen has twice the points it needs…
const FULL_SIDE: f32 = 1920.0;
/// …but is never made smaller than it was on the screen.
const SMALLEST_SCALE: f32 = 0.5;
/// The model works on blocks of this many points.
const BLOCK: u32 = 32;

/// How likely a point must be to belong to a line, and all the points of a line together.
const POINT: f32 = 0.3;
const LINE: f32 = 0.5;
/// The model marks the heart of a line; it grows by this much of its area over its outline.
const GROWTH: f32 = 1.6;
/// Smaller patches are dust.
const SMALLEST: u32 = 3;

pub struct Detector {
    model: Model,
}

impl Detector {
    pub fn load(path: &Path) -> Result<Self> {
        let model = Model::load_file(path).map_err(|error| eyre!("could not open {}: {error}", path.display()))?;
        Ok(Self { model })
    }

    pub fn lines(&self, picture: &RgbImage) -> Result<Vec<Found>> {
        let longest = picture.width().max(picture.height()) as f32;
        let scale = (FULL_SIDE / longest).clamp(SMALLEST_SCALE, 1.0);
        let side = |length: u32| ((length as f32 * scale) as u32).next_multiple_of(BLOCK);
        let (width, height) = (side(picture.width()), side(picture.height()));
        let shown = if (width, height) == picture.dimensions() {
            super::planes(picture, width as usize, MEAN, DEVIATION)
        } else {
            let resized = imageops::resize(picture, width, height, FilterType::Triangle);
            super::planes(&resized, width as usize, MEAN, DEVIATION)
        };
        let input = NdTensor::from_data([1, 3, height as usize, width as usize], shown);
        let output = self.model.run_one(input.view().into(), None)?;
        let likely: NdTensor<f32, 4> = output.try_into()?;
        let likely = likely.to_vec();
        if likely.len() != (width * height) as usize {
            return Err(eyre!("the model answered for another size of picture"));
        }
        let (across, down) = (picture.width() as f32 / width as f32, picture.height() as f32 / height as f32);
        let mut lines: Vec<Found> = patches(&likely, width as usize, height as usize)
            .into_iter()
            .filter_map(|patch| patch.grown(across, down, picture.dimensions()))
            .collect();
        lines.sort_by_key(|line| (line.y, line.x));
        Ok(lines)
    }
}

const MEAN: [f32; 3] = [0.485, 0.456, 0.406];
const DEVIATION: [f32; 3] = [0.229, 0.224, 0.225];

/// Likely points that touch each other.
struct Patch {
    left: u32,
    right: u32,
    top: u32,
    bottom: u32,
    likely: f32,
    points: u32,
}

impl Patch {
    fn grown(&self, across: f32, down: f32, (width, height): (u32, u32)) -> Option<Found> {
        let (own_width, own_height) = (self.right - self.left + 1, self.bottom - self.top + 1);
        if own_width < SMALLEST || own_height < SMALLEST || self.likely < LINE * self.points as f32 {
            return None;
        }
        let more = GROWTH * (own_width * own_height) as f32 / (2 * (own_width + own_height)) as f32;
        let from = |edge: u32, scale: f32| ((edge as f32 - more) * scale).round().max(0.0) as u32;
        let to = |edge: u32, scale: f32, last: u32| (((edge as f32 + 1.0 + more) * scale).round() as u32).min(last);
        let (x, y) = (from(self.left, across), from(self.top, down));
        let (right, bottom) = (to(self.right, across, width), to(self.bottom, down, height));
        (right > x && bottom > y).then(|| Found {
            x,
            y,
            width: right - x,
            height: bottom - y,
        })
    }
}

fn patches(likely: &[f32], width: usize, height: usize) -> Vec<Patch> {
    let mut seen = vec![false; likely.len()];
    let mut patches = Vec::new();
    let mut waiting = Vec::new();
    for start in 0..likely.len() {
        if seen[start] || likely[start] <= POINT {
            continue;
        }
        let (x, y) = ((start % width) as u32, (start / width) as u32);
        let mut patch = Patch {
            left: x,
            right: x,
            top: y,
            bottom: y,
            likely: 0.0,
            points: 0,
        };
        seen[start] = true;
        waiting.push(start);
        while let Some(point) = waiting.pop() {
            let (x, y) = (point % width, point / width);
            patch.left = patch.left.min(x as u32);
            patch.right = patch.right.max(x as u32);
            patch.bottom = patch.bottom.max(y as u32);
            patch.likely += likely[point];
            patch.points += 1;
            for beside_y in y.saturating_sub(1)..=(y + 1).min(height - 1) {
                for beside_x in x.saturating_sub(1)..=(x + 1).min(width - 1) {
                    let beside = beside_y * width + beside_x;
                    if !seen[beside] && likely[beside] > POINT {
                        seen[beside] = true;
                        waiting.push(beside);
                    }
                }
            }
        }
        patches.push(patch);
    }
    patches
}

#[cfg(test)]
mod tests {
    use super::*;

    /// `#` is a likely point.
    fn picture(rows: &[&str]) -> (Vec<f32>, usize, usize) {
        let points = rows
            .iter()
            .flat_map(|row| row.chars().map(|point| if point == '#' { 0.9 } else { 0.0 }))
            .collect();
        (points, rows[0].len(), rows.len())
    }

    #[test]
    fn each_patch_is_a_line() {
        let (points, width, height) = picture(&[
            "..........",
            ".#####....",
            ".#####..##",
            ".#####..##",
            "..........",
            "...###....",
        ]);
        let patches = patches(&points, width, height);
        let edges: Vec<_> = patches
            .iter()
            .map(|patch| (patch.left, patch.right, patch.top, patch.bottom))
            .collect();
        assert_eq!(edges, [(1, 5, 1, 3), (8, 9, 2, 3), (3, 5, 5, 5)]);
    }

    #[test]
    fn a_line_grows_within_the_picture_and_dust_is_left_out() {
        let patch = Patch {
            left: 0,
            right: 99,
            top: 10,
            bottom: 19,
            likely: 900.0,
            points: 1000,
        };
        let found = patch.grown(2.0, 2.0, (400, 200)).unwrap();
        // 1.6 × 1000 / 220, on each side.
        assert_eq!((found.x, found.y, found.width, found.height), (0, 5, 215, 50));
        assert!(Patch { right: 1, ..patch }.grown(1.0, 1.0, (400, 200)).is_none());
    }

    #[test]
    fn unlikely_patches_are_no_lines() {
        let patch = Patch {
            left: 0,
            right: 99,
            top: 10,
            bottom: 19,
            likely: 400.0,
            points: 1000,
        };
        assert!(patch.grown(1.0, 1.0, (400, 200)).is_none());
    }
}
