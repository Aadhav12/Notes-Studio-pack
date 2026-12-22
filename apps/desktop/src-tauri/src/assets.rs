//! The asset library on disk: `assets/<id>/` beside the script, holding the original,
//! the processed data and a thumbnail.

use std::{
    fs,
    path::{Path, PathBuf},
};
use tauri::ipc::{InvokeBody, Request, Response};

/// An asset is at most this big, so that a wrong file does not fill the disk or memory.
const MOST: usize = 100 * 1024 * 1024;

fn assets_dir(script: &str) -> Result<PathBuf, String> {
    crate::check_script_path(script)?;
    let parent = Path::new(script).parent().ok_or("The script has no folder")?;
    Ok(parent.join("assets"))
}

/// Ids are lower-case letters, digits and hyphens, so they cannot reach outside the folder.
fn is_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 60 && !id.starts_with('-') && id.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
}

/// Only the three files an asset is made of.
fn is_file(name: &str) -> bool {
    if name == "data.json" || name == "thumb.png" {
        return true;
    }
    matches!(name.strip_prefix("original."), Some("png" | "jpg" | "jpeg" | "webp" | "svg" | "mp3" | "wav" | "m4a" | "aac" | "flac" | "ogg"))
}

fn asset_file(script: &str, id: &str, file: &str) -> Result<PathBuf, String> {
    if !is_id(id) || !is_file(file) {
        return Err("That is not part of an asset".into());
    }
    Ok(assets_dir(script)?.join(id).join(file))
}

/// Each asset's id and record.
#[tauri::command]
pub fn list_assets(script: String) -> Result<Vec<(String, String)>, String> {
    let dir = assets_dir(&script)?;
    if !dir.is_dir() {
        return Ok(Vec::new());
    }
    let mut found = Vec::new();
    for entry in fs::read_dir(dir).map_err(|e| e.to_string())? {
        let path = entry.map_err(|e| e.to_string())?.path();
        let id = path.file_name().and_then(|s| s.to_str()).unwrap_or_default();
        if let (true, Ok(record)) = (is_id(id), fs::read_to_string(path.join("data.json"))) {
            found.push((id.to_string(), record));
        }
    }
    found.sort();
    Ok(found)
}

#[tauri::command]
pub fn read_asset(script: String, id: String, file: String) -> Result<Response, String> {
    fs::read(asset_file(&script, &id, &file)?).map(Response::new).map_err(|e| e.to_string())
}

/// Headers carry text as hex, since they may only hold ASCII.
fn header(request: &Request<'_>, name: &str) -> Result<String, String> {
    let hex = request.headers().get(name).and_then(|v| v.to_str().ok()).ok_or("A header is missing")?;
    unhex(hex).ok_or_else(|| "A header is not readable".into())
}

fn unhex(hex: &str) -> Option<String> {
    if hex.len() % 2 != 0 || !hex.is_ascii() {
        return None;
    }
    let bytes: Option<Vec<u8>> = (0..hex.len()).step_by(2).map(|i| u8::from_str_radix(&hex[i..i + 2], 16).ok()).collect();
    String::from_utf8(bytes?).ok()
}

/// One file of an asset, as raw bytes in the request body.
#[tauri::command]
pub fn write_asset(request: Request<'_>) -> Result<(), String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("A file must be sent as raw bytes".into());
    };
    if bytes.len() > MOST {
        return Err("That file is over 100 MB".into());
    }
    let path = asset_file(&header(&request, "script")?, &header(&request, "id")?, &header(&request, "file")?)?;
    fs::create_dir_all(path.parent().ok_or("The asset has no folder")?).map_err(|e| e.to_string())?;
    fs::write(path, bytes).map_err(|e| e.to_string())
}

/// Removes one asset's three files, and its folder if nothing else is in it.
#[tauri::command]
pub fn delete_asset(script: String, id: String) -> Result<(), String> {
    if !is_id(&id) {
        return Err("That is not an asset".into());
    }
    let dir = assets_dir(&script)?.join(id);
    for entry in fs::read_dir(&dir).map_err(|e| e.to_string())? {
        let path = entry.map_err(|e| e.to_string())?.path();
        if path.file_name().and_then(|n| n.to_str()).is_some_and(is_file) {
            fs::remove_file(path).map_err(|e| e.to_string())?;
        }
    }
    // Fails, and is left alone, if the user put other things in it.
    let _ = fs::remove_dir(dir);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_stay_inside_the_folder() {
        assert!(is_id("pasteur-2") && !is_id("..") && !is_id("a/b") && !is_id(""));
        assert!(is_file("original.jpg") && is_file("data.json") && !is_file("original.exe") && !is_file("../x"));
        assert_eq!(unhex("c3a9").as_deref(), Some("é"));
        assert!(unhex("zz").is_none() && unhex("a").is_none());
    }
}
