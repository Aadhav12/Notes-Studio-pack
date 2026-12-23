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

/// Where a script's own files are kept, by kind.
const FOLDERS: [&str; 3] = ["components", "drawings", "scenes"];

/// The folder a script's project is in. A file in one of the folders belongs to the project above.
fn project_dir(script: &str) -> Result<PathBuf, String> {
    check_script_path(script)?;
    let parent = Path::new(script).parent().ok_or("The script has no folder")?;
    let inside = parent.file_name().and_then(|n| n.to_str()).is_some_and(|n| FOLDERS.contains(&n));
    Ok(match parent.parent() {
        Some(above) if inside => above.to_path_buf(),
        _ => parent.to_path_buf(),
    })
}

#[tauri::command]
fn read_parts(script: String) -> Result<Vec<(String, String)>, String> {
    let project = project_dir(&script)?;
    let mut found = Vec::new();
    for folder in FOLDERS {
        let dir = project.join(folder);
        if !dir.is_dir() {
            continue;
        }
        for entry in fs::read_dir(dir).map_err(|e| e.to_string())? {
            let path = entry.map_err(|e| e.to_string())?.path();
            let name = path.file_stem().and_then(|s| s.to_str()).unwrap_or_default();
            if path.extension().is_some_and(|e| e == "ts") && is_name(name) {
                found.push((format!("{folder}/{name}"), fs::read_to_string(&path).map_err(|e| e.to_string())?));
            }
        }
    }
    found.sort();
    Ok(found)
}

/// The full path of one of a project's files, given as "folder/name".
#[tauri::command]
fn part_path(script: String, part: String) -> Result<String, String> {
    let (folder, name) = part.split_once('/').ok_or("Not a project file")?;
    Ok(part_file(&script, folder, name)?.to_string_lossy().into_owned())
}

fn part_file(script: &str, folder: &str, name: &str) -> Result<PathBuf, String> {
    if !FOLDERS.contains(&folder) {
        return Err(format!("There is no {folder} folder"));
    }
    if !is_name(name) {
        return Err("A name is letters and digits, starting with a letter".into());
    }
    Ok(project_dir(script)?.join(folder).join(format!("{name}.ts")))
}

/// Saves a new project file. It never replaces one that is already there.
#[tauri::command]
fn write_part(script: String, folder: String, name: String, source: String) -> Result<(), String> {
    let path = part_file(&script, &folder, &name)?;
    fs::create_dir_all(path.parent().ok_or("No folder")?).map_err(|e| e.to_string())?;
    let mut file = fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(path)
        .map_err(|e| match e.kind() {
            std::io::ErrorKind::AlreadyExists => format!("There is already a file called {name} in {folder}"),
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
        .invoke_handler(tauri::generate_handler![read_script, write_script, read_parts, part_path, write_part, assets::list_assets, assets::read_asset, assets::write_asset, assets::delete_asset, narration::read_narration, narration::write_narration, narration::read_audio, transcribe::transcribe, export::export_start, export::export_frame, export::export_finish, export::export_cancel])
        .manage(export::Export::default())
        .build(tauri::generate_context!())
        .expect("error while running Notes Studio")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                app.state::<export::Export>().abandon();
            }
        });
}
