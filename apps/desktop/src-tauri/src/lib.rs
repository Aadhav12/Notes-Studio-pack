use std::{fs, path::Path};

/// Only video scripts may be read or written through these commands.
fn check_script_path(path: &str) -> Result<(), String> {
    match Path::new(path).extension().and_then(|e| e.to_str()) {
        Some("ts") => Ok(()),
        _ => Err("Scripts must be .ts files".into()),
    }
}

#[tauri::command]
fn read_script(path: String) -> Result<String, String> {
    check_script_path(&path)?;
    fs::read_to_string(&path).map_err(|e| e.to_string())
}

#[tauri::command]
fn write_script(path: String, contents: String) -> Result<(), String> {
    check_script_path(&path)?;
    fs::write(&path, contents).map_err(|e| e.to_string())
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![read_script, write_script])
        .run(tauri::generate_context!())
        .expect("error while running Notes Studio");
}
