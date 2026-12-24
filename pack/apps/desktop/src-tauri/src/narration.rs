//! Reading a narration's recording. Its word timings are kept with the app, not here.

use std::{fs, path::Path};
use tauri::ipc::Response;

/// A recording is at most this big, so that a wrong file does not fill the memory.
const MOST: u64 = 300 * 1024 * 1024;

fn is_audio(path: &str) -> bool {
    Path::new(path)
        .extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| ["mp3", "wav", "m4a", "aac", "flac", "ogg"].contains(&e.to_ascii_lowercase().as_str()))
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
    fn only_reads_sound() {
        assert!(is_audio("a.WAV") && !is_audio("a.exe") && !is_audio("wav"));
    }
}
