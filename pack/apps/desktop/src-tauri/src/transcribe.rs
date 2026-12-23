//! Word timings from a recording, made on this computer by whisper.cpp (SPEC 3 and 8).
//! The program and its model are not in the repository: see the README.

use std::{
    fs,
    path::{Path, PathBuf},
    process::{Command, Stdio},
    time::{SystemTime, UNIX_EPOCH},
};

const MODEL: &str = "ggml-base.bin";

/// The folder holding `ggml-base.bin` and `bin/Release/whisper-cli.exe`.
fn whisper_dir() -> Option<PathBuf> {
    let beside = std::env::current_exe().ok().map(|exe| exe.with_file_name("whisper"));
    let given = std::env::var_os("NOTES_WHISPER").map(PathBuf::from);
    // Where a build from the repository finds it.
    let vendor = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../vendor/whisper");
    [given, beside, Some(vendor)].into_iter().flatten().find(|d| d.join(MODEL).is_file() && program(d).is_file())
}

fn program(dir: &Path) -> PathBuf {
    dir.join("bin/Release").join(if cfg!(windows) { "whisper-cli.exe" } else { "whisper-cli" })
}

fn run(program: &Path, args: &[&std::ffi::OsStr]) -> Result<(), String> {
    let mut command = Command::new(program);
    command.args(args).stdin(Stdio::null()).stdout(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x0800_0000); // no console window
    }
    let done = command.output().map_err(|e| format!("Could not start {}: {e}", program.display()))?;
    if done.status.success() {
        return Ok(());
    }
    let text = String::from_utf8_lossy(&done.stderr);
    Err(text.lines().rfind(|l| !l.trim().is_empty()).unwrap_or("It stopped unexpectedly").to_string())
}

fn words(audio: &str) -> Result<String, String> {
    if !crate::narration::is_audio(audio) || !Path::new(audio).is_file() {
        return Err("Choose an existing sound file first".into());
    }
    let dir = whisper_dir().ok_or("Whisper is not installed. The README says which two files it needs.")?;
    let stamp = SystemTime::now().duration_since(UNIX_EPOCH).map_err(|e| e.to_string())?.as_nanos();
    let stem = std::env::temp_dir().join(format!("notes-studio-{stamp}"));
    let (wav, json) = (stem.with_extension("wav"), stem.with_extension("json"));
    let threads = std::thread::available_parallelism().map_or(4, |n| n.get()).min(8).to_string();

    let result = (|| {
        // Whisper wants 16 kHz mono, and does not read every format.
        let ffmpeg = crate::export::ffmpeg()?;
        run(&ffmpeg, &["-y", "-v", "error", "-i", audio, "-ar", "16000", "-ac", "1"].map(AsRef::as_ref).into_iter().chain([wav.as_os_str()]).collect::<Vec<_>>())?;
        let model = dir.join(MODEL);
        // One word to a segment, so that each has its own times.
        run(&program(&dir), &[
            "-m".as_ref(), model.as_os_str(), "-f".as_ref(), wav.as_os_str(), "-l".as_ref(), "auto".as_ref(),
            "-t".as_ref(), threads.as_ref(), "-ml".as_ref(), "1".as_ref(), "-sow".as_ref(), "-oj".as_ref(),
            "-of".as_ref(), stem.as_os_str(), "-np".as_ref(),
        ])?;
        fs::read(&json).map(|b| String::from_utf8_lossy(&b).into_owned()).map_err(|e| e.to_string())
    })();
    let _ = fs::remove_file(&wav);
    let _ = fs::remove_file(&json);
    result
}

#[tauri::command]
pub async fn transcribe(audio: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || words(&audio)).await.map_err(|e| e.to_string())?
}
