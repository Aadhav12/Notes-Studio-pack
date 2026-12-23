//! A script's narration: the recording's path and word timings, kept beside the script.

use std::{
    fs,
    path::{Path, PathBuf},
};
use tauri::ipc::Response;

/// A recording is at most this big, so that a wrong file does not fill the memory.
const MOST: u64 = 300 * 1024 * 1024;

/// `talk.ts` keeps its narration in `talk.narration.json`.
fn sidecar(script: &str) -> Result<PathBuf, String> {
    crate::check_script_path(script)?;
    Ok(Path::new(script).with_extension("narration.json"))
}

pub(crate) fn is_audio(path: &str) -> bool {
    Path::new(path)
        .extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| ["mp3", "wav", "m4a", "aac", "flac", "ogg"].contains(&e.to_ascii_lowercase().as_str()))
}

#[tauri::command]
pub fn read_narration(script: String) -> Result<Option<String>, String> {
    let path = sidecar(&script)?;
    if !path.is_file() {
        return Ok(None);
    }
    fs::read_to_string(path).map(Some).map_err(|e| e.to_string())
}

/// `None` removes it. The recording itself is never touched.
#[tauri::command]
pub fn write_narration(script: String, contents: Option<String>) -> Result<(), String> {
    let path = sidecar(&script)?;
    match contents {
        Some(text) => fs::write(path, text).map_err(|e| e.to_string()),
        None if path.is_file() => fs::remove_file(path).map_err(|e| e.to_string()),
        None => Ok(()),
    }
}

#[tauri::command]
pub fn read_audio(path: String) -> Result<Response, String> {
    if !is_audio(&path) {
        return Err("That is not a sound file".into());
    }
    let size = fs::metadata(&path).map_err(|_| format!("The recording is not at {path}"))?.len();
    if size > MOST {
        return Err("The recording is larger than 300 MB".into());
    }
    fs::read(&path).map(Response::new).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_touches_sidecars_and_sound() {
        assert_eq!(sidecar("C:/v/talk.ts").unwrap(), Path::new("C:/v/talk.narration.json"));
        assert!(sidecar("C:/v/notes.txt").is_err());
        assert!(is_audio("a.WAV") && !is_audio("a.exe") && !is_audio("wav"));
    }
}
