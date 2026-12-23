// Puts a copy of ffmpeg where Tauri bundles it from. Set FFMPEG to use a particular build.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";

const windows = process.platform === "win32";
const triple = execFileSync("rustc", ["-vV"], { encoding: "utf8" }).match(/host: (\S+)/)[1];
const folder = new URL("../apps/desktop/src-tauri/binaries/", import.meta.url);
const target = new URL(`ffmpeg-${triple}${windows ? ".exe" : ""}`, folder);

if (!existsSync(target)) {
  const found = () => {
    try {
      return execFileSync(windows ? "where" : "which", ["ffmpeg"], { encoding: "utf8" }).split(/\r?\n/)[0];
    } catch {
      return undefined;
    }
  };
  // Chocolatey puts a small launcher on PATH; the real program is elsewhere.
  const candidates = [process.env.FFMPEG, "C:/ProgramData/chocolatey/lib/ffmpeg/tools/ffmpeg/bin/ffmpeg.exe", found()];
  const source = candidates.find((p) => p && existsSync(p) && statSync(p).size > 1_000_000);
  if (!source) {
    console.error("ffmpeg was not found. Install it, or set FFMPEG to the full path of ffmpeg.");
    process.exit(1);
  }
  mkdirSync(folder, { recursive: true });
  copyFileSync(source, target);
  console.log(`Copied ${source} into the app`);
}
