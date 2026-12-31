//! Added: the prints of a match, handed over by the "Jogo" tab.

use std::path::PathBuf;

use eyre::{eyre, Context, Result};
use image::RgbaImage;
use tauri::ipc::{InvokeBody, Request};
use tauri::path::BaseDirectory;
use tauri::Manager;
use tauri_plugin_clipboard_manager::ClipboardExt;

use crate::error::Error;
use crate::ocr::{self, TextLine};

/// The lines of text in a picture (PNG, JPEG, WebP, TIFF or BMP), given as the body of the call.
#[tauri::command]
pub async fn read_picture(app: tauri::AppHandle, request: Request<'_>) -> Result<Vec<TextLine>, Error> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err(eyre!("a picture was expected").into());
    };
    let bytes = bytes.clone();
    Ok(read(models(&app)?, move || ocr::open(bytes)).await?)
}

/// The same for the picture that was copied; nothing when what was copied is something else.
#[tauri::command]
pub async fn read_copied_picture(app: tauri::AppHandle) -> Result<Option<Vec<TextLine>>, Error> {
    let models = models(&app)?;
    // The clipboard says "no picture" and "could not be read" in the same way.
    let Ok(copied) = app.clipboard().read_image() else {
        return Ok(None);
    };
    let picture = RgbaImage::from_raw(copied.width(), copied.height(), copied.rgba().to_vec())
        .ok_or_else(|| eyre!("the copied picture is not whole"))?;
    Ok(Some(read(models, move || ocr::opaque(picture)).await?))
}

fn models(app: &tauri::AppHandle) -> Result<PathBuf> {
    Ok(app.path().resolve("ocr", BaseDirectory::Resource)?)
}

async fn read(models: PathBuf, open: impl FnOnce() -> Result<image::RgbImage> + Send + 'static) -> Result<Vec<TextLine>> {
    let started = std::time::Instant::now();
    let lines = tauri::async_runtime::spawn_blocking(move || ocr::read(&open()?, &models))
        .await
        .context("the picture was not read to the end")??;
    tracing::debug!("read {} lines of a picture in {:?}", lines.len(), started.elapsed());
    Ok(lines)
}
