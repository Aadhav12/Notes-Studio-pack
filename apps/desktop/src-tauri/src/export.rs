//! Video export: frames from the web view are piped into the bundled ffmpeg as PNG images,
//! which are lossless and far quicker to pass across than raw pixels.
use std::{
    fs,
    io::{Read, Write},
    path::{Path, PathBuf},
    process::{Child, ChildStdin, Command, Stdio},
    sync::{Mutex, MutexGuard},
    thread::JoinHandle,
};
use tauri::{ipc::{InvokeBody, Request}, State};

const WIDTH: u32 = 1920;
const HEIGHT: u32 = 1080;
const AUDIO: [&str; 6] = ["mp3", "wav", "m4a", "aac", "flac", "ogg"];

struct Running {
    child: Child,
    stdin: Option<ChildStdin>,
    errors: Option<JoinHandle<String>>,
    /// ffmpeg writes here; it replaces `target` only when the video is complete.
    partial: PathBuf,
    target: PathBuf,
}

impl Running {
    fn stop(mut self) {
        drop(self.stdin.take());
        let _ = self.child.kill();
        let _ = self.child.wait();
        let _ = fs::remove_file(&self.partial);
    }

    fn failure(&mut self) -> String {
        let text = self.errors.take().and_then(|t| t.join().ok()).unwrap_or_default();
        match text.lines().rfind(|line| !line.trim().is_empty()) {
            Some(line) => format!("ffmpeg: {line}"),
            None => "ffmpeg stopped unexpectedly".into(),
        }
    }
}

#[derive(Default)]
pub struct Export(Mutex<Option<Running>>);

impl Export {
    fn lock(&self) -> MutexGuard<'_, Option<Running>> {
        self.0.lock().unwrap_or_else(|e| e.into_inner())
    }

    /// Stops any export in progress, so that closing the app leaves no ffmpeg behind.
    pub fn abandon(&self) {
        if let Some(running) = self.lock().take() {
            running.stop();
        }
    }
}

fn extension(path: &str) -> String {
    Path::new(path).extension().and_then(|e| e.to_str()).unwrap_or("").to_ascii_lowercase()
}

/// The sidecar sits next to the app's own executable.
pub(crate) fn ffmpeg() -> Result<PathBuf, String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let path = exe.with_file_name(if cfg!(windows) { "ffmpeg.exe" } else { "ffmpeg" });
    path.is_file().then_some(path).ok_or_else(|| "ffmpeg is missing from the app".into())
}

#[tauri::command]
pub async fn export_start(export: State<'_, Export>, path: String, fps: u32, frames: u32, audio: Option<String>) -> Result<(), String> {
    if extension(&path) != "mp4" {
        return Err("The video must be an .mp4 file".into());
    }
    if !matches!(fps, 24 | 25 | 30 | 60) || frames == 0 {
        return Err("Unsupported frame rate or an empty video".into());
    }
    if let Some(audio) = &audio {
        if !AUDIO.contains(&extension(audio).as_str()) || !Path::new(audio).is_file() {
            return Err("The audio file must be an existing mp3, wav, m4a, aac, flac or ogg file".into());
        }
    }
    let mut slot = export.lock();
    // There is one window and one export dialog, so anything still here was left by a reload.
    if let Some(old) = slot.take() {
        old.stop();
    }
    let target = PathBuf::from(&path);
    let partial = target.with_extension("partial.mp4");
    let mut command = Command::new(ffmpeg()?);
    command.args(["-hide_banner", "-loglevel", "error", "-y"]);
    command.args(["-f", "image2pipe", "-c:v", "png", "-framerate", &fps.to_string(), "-i", "-"]);
    if let Some(audio) = &audio {
        // Short audio is padded with silence; long audio is cut where the picture ends.
        command.args(["-i", audio, "-map", "0:v:0", "-map", "1:a:0", "-af", "apad", "-c:a", "aac", "-b:a", "192k"]);
    }
    command.args(["-t", &format!("{:.6}", f64::from(frames) / f64::from(fps))]);
    command.args(["-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"]);
    command.args(["-c:v", "libx264", "-preset", "medium", "-crf", "18", "-tune", "animation"]);
    command.args(["-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-movflags", "+faststart"]);
    command.arg(&partial).stdin(Stdio::piped()).stdout(Stdio::null()).stderr(Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x0800_0000); // no console window
    }
    let mut child = command.spawn().map_err(|e| format!("Could not start ffmpeg: {e}"))?;
    let stdin = child.stdin.take();
    let mut stderr = child.stderr.take();
    let errors = std::thread::spawn(move || {
        let mut text = String::new();
        if let Some(stream) = stderr.as_mut() {
            let _ = stream.read_to_string(&mut text);
        }
        text
    });
    *slot = Some(Running { child, stdin, errors: Some(errors), partial, target });
    Ok(())
}

/// Whether `data` starts like a PNG of exactly the video's size.
fn is_frame(data: &[u8]) -> bool {
    data.len() > 24
        && data.starts_with(b"\x89PNG\r\n\x1a\n")
        && data[16..20] == WIDTH.to_be_bytes()
        && data[20..24] == HEIGHT.to_be_bytes()
}

/// One frame, as PNG bytes in the request body.
#[tauri::command]
pub async fn export_frame(export: State<'_, Export>, request: Request<'_>) -> Result<(), String> {
    let InvokeBody::Raw(frame) = request.body() else {
        return Err("A frame must be sent as raw bytes".into());
    };
    if !is_frame(frame) {
        return Err(format!("A frame must be a {WIDTH}x{HEIGHT} PNG"));
    }
    let mut slot = export.lock();
    let running = slot.as_mut().ok_or("No export is running")?;
    let written = running.stdin.as_mut().map(|s| s.write_all(frame));
    if !matches!(written, Some(Ok(()))) {
        let message = running.failure();
        if let Some(running) = slot.take() {
            running.stop();
        }
        return Err(message);
    }
    Ok(())
}

#[tauri::command]
pub async fn export_finish(export: State<'_, Export>) -> Result<(), String> {
    let mut running = export.lock().take().ok_or("No export is running")?;
    drop(running.stdin.take());
    let done = running.child.wait().map_err(|e| e.to_string())?;
    if !done.success() {
        let message = running.failure();
        running.stop();
        return Err(message);
    }
    fs::rename(&running.partial, &running.target).map_err(|e| {
        format!("The video was made but could not be moved into place ({e}). It is at {}", running.partial.display())
    })
}

#[tauri::command]
pub async fn export_cancel(export: State<'_, Export>) -> Result<(), String> {
    export.abandon();
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_only_pngs_of_the_video_size() {
        let mut png = b"\x89PNG\r\n\x1a\n\0\0\0\x0dIHDR".to_vec();
        png.extend(WIDTH.to_be_bytes());
        png.extend(HEIGHT.to_be_bytes());
        png.push(8);
        assert!(is_frame(&png));
        png[19] = 0;
        assert!(!is_frame(&png));
        assert!(!is_frame(b"not a picture"));
    }
}
