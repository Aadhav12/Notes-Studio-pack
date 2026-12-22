import { invoke } from "@tauri-apps/api/core";
import type { Look, Movie } from "@notes/engine";
import { FramePool } from "./pool.ts";
import { frameCount } from "./timing.ts";

export interface ExportJob {
  movie: Movie;
  look: Look;
  images: ReadonlyMap<string, ImageBitmap>;
  fps: number;
  path: string;
  audio: string | null;
}

export async function exportVideo({ movie, look, images, fps, path, audio }: ExportJob, onFrame: (done: number, total: number) => void, signal: AbortSignal): Promise<void> {
  const frames = frameCount(movie.duration, fps);
  await invoke("export_start", { path, fps, frames, audio });
  const pool = new FramePool(movie, look, images, fps, frames);
  try {
    await pool.run(async (png, index) => {
      await invoke("export_frame", new Uint8Array(png));
      onFrame(index + 1, frames);
    }, signal);
    signal.throwIfAborted();
    await invoke("export_finish");
  } catch (error) {
    await invoke("export_cancel");
    throw error;
  } finally {
    pool.dispose();
  }
}
