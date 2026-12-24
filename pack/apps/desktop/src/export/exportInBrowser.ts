// Export without the desktop app: the browser's own encoders, written straight to the chosen file.
import { AudioBufferSource, CanvasSource, Mp4OutputFormat, Output, StreamTarget, canEncodeVideo, getFirstEncodableAudioCodec, type StreamTargetChunk } from "mediabunny";
import { SCENE_HEIGHT, SCENE_WIDTH } from "@notes/engine";
import type { ExportJob } from "./exportVideo.ts";
import { FramePool } from "./pool.ts";
import { fitSound, frameCount } from "./timing.ts";

const VIDEO_BITRATE = 12_000_000;
const AUDIO_BITRATE = 192_000;
const RATE = 48000;

/** The recording at 48 kHz, padded with silence or cut to `seconds`. */
async function readSound(url: string, seconds: number): Promise<AudioBuffer> {
  const context = new OfflineAudioContext(2, 1, RATE);
  let sound: AudioBuffer;
  try {
    sound = await context.decodeAudioData(await (await fetch(url)).arrayBuffer());
  } catch {
    throw new Error("That sound file could not be read");
  }
  const channels = Math.min(2, sound.numberOfChannels);
  const fitted = context.createBuffer(channels, Math.round(seconds * RATE), RATE);
  for (let c = 0; c < channels; c++) fitted.copyToChannel(fitSound(sound.getChannelData(c), fitted.length), c);
  return fitted;
}

/** As the desktop export, with `file` for a path and a URL for the audio. Returns the audio codec used. */
export async function exportInBrowser(
  { movie, look, images, fps, audio }: Omit<ExportJob, "path">,
  file: FileSystemFileHandle,
  onFrame: (done: number, total: number) => void,
  signal: AbortSignal,
): Promise<string | null> {
  if (typeof VideoEncoder === "undefined" || !(await canEncodeVideo("avc", { width: SCENE_WIDTH, height: SCENE_HEIGHT, bitrate: VIDEO_BITRATE }))) {
    throw new Error("This browser cannot make H.264 video. Use an up to date Chrome or Edge.");
  }
  const frames = frameCount(movie.duration, fps);
  const sound = audio ? await readSound(audio, frames / fps) : null;
  // AAC plays everywhere; some computers can only make Opus.
  const codec = sound && (await getFirstEncodableAudioCodec(["aac", "opus"], { numberOfChannels: sound.numberOfChannels, sampleRate: RATE, bitrate: AUDIO_BITRATE }));
  if (sound && !codec) throw new Error("This browser cannot encode sound. Remove the audio and try again.");

  // Nothing replaces the chosen file until this is closed. The muxer writes through a stream of its own,
  // because it closes that one even when cancelled.
  const writable = await file.createWritable();
  const through = new WritableStream<StreamTargetChunk>({ write: (chunk) => writable.write(chunk as FileSystemWriteChunkType) });
  const canvas = new OffscreenCanvas(SCENE_WIDTH, SCENE_HEIGHT);
  const context = canvas.getContext("2d")!;
  const output = new Output({ format: new Mp4OutputFormat(), target: new StreamTarget(through, { chunked: true }) });
  const pool = new FramePool(movie, look, images, fps, frames);
  try {
    const video = new CanvasSource(canvas, { codec: "avc", bitrate: VIDEO_BITRATE });
    output.addVideoTrack(video, { frameRate: fps });
    const track = codec && new AudioBufferSource({ codec, bitrate: AUDIO_BITRATE });
    if (track) output.addAudioTrack(track);
    await output.start();
    // Not awaited here: the file takes sound and picture side by side.
    const soundDone = track ? track.add(sound!) : Promise.resolve();
    soundDone.catch(() => {}); // Reported below.
    await pool.run(async (png, index) => {
      const frame = await createImageBitmap(new Blob([png], { type: "image/png" }));
      context.drawImage(frame, 0, 0);
      frame.close();
      await video.add(index / fps, 1 / fps);
      onFrame(index + 1, frames);
    }, signal);
    video.close();
    await soundDone;
    signal.throwIfAborted();
    await output.finalize();
    signal.throwIfAborted();
    await writable.close();
    return codec;
  } catch (error) {
    await output.cancel().catch(() => {});
    await writable.abort().catch(() => {});
    throw error;
  } finally {
    pool.dispose();
  }
}
