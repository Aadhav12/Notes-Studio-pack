mod assets;
mod export;
mod narration;
mod transcribe;

use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
};
use tauri::Manager;

/// Only video scripts may be read or written through these commands.
fn check_script_path(path: &str) -> Result<(), String> {
    match Path::new(path).extension().and_then(|e| e.to_str()) {
        Some("ts") => Ok(()),
        _ => Err("Scripts must be .ts files".into()),
    }
}

/// The `components` folder that belongs to a script.
fn components_dir(script: &str) -> Result<PathBuf, String> {
    check_script_path(script)?;
    let parent = Path::new(script).parent().ok_or("The script has no folder")?;
    Ok(parent.join("components"))
}

#[tauri::command]
fn read_components(script: String) -> Result<Vec<(String, String)>, String> {
    let dir = components_dir(&script)?;
    if !dir.is_dir() {
        return Ok(Vec::new());
    }
    let mut found = Vec::new();
    for entry in fs::read_dir(dir).map_err(|e| e.to_string())? {
        let path = entry.map_err(|e| e.to_string())?.path();
        let name = path.file_stem().and_then(|s| s.to_str()).unwrap_or_default();
        if path.extension().is_some_and(|e| e == "ts") && is_name(name) {
            found.push((name.to_string(), fs::read_to_string(&path).map_err(|e| e.to_string())?));
        }
    }
    found.sort();
    Ok(found)
}

/// Saves a new component. It never replaces one that is already there.
#[tauri::command]
fn write_component(script: String, name: String, source: String) -> Result<(), String> {
    if !is_name(&name) {
        return Err("A component name is letters and digits, starting with a letter".into());
    }
    let dir = components_dir(&script)?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let mut file = fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(dir.join(format!("{name}.ts")))
        .map_err(|e| match e.kind() {
            std::io::ErrorKind::AlreadyExists => format!("There is already a component called {name}"),
            _ => e.to_string(),
        })?;
    file.write_all(source.as_bytes()).map_err(|e| e.to_string())
}

/// Keeps a component name from reaching outside its folder.
fn is_name(name: &str) -> bool {
    name.starts_with(|c: char| c.is_ascii_alphabetic()) && name.chars().all(|c| c.is_ascii_alphanumeric())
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
        .invoke_handler(tauri::generate_handler![read_script, write_script, read_components, write_component, assets::list_assets, assets::read_asset, assets::write_asset, assets::delete_asset, narration::read_narration, narration::write_narration, narration::read_audio, transcribe::transcribe, export::export_start, export::export_frame, export::export_finish, export::export_cancel])
        .manage(export::Export::default())
        .build(tauri::generate_context!())
        .expect("error while running Notes Studio")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                app.state::<export::Export>().abandon();
            }
        });
}
