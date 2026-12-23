// Several workers draw frames at once; they are handed back in order.
import type { Look, Movie } from "@notes/engine";
import { frameTime } from "./timing.ts";
import type { FrameReply, FrameRequest } from "./protocol.ts";

/** A frame that takes longer than this means a worker has died without saying so. */
const TIMEOUT_MS = 30000;

export class FramePool {
  private workers: Worker[];
  private ready: Promise<unknown>;

  constructor(private movie: Movie, look: Look, images: ReadonlyMap<string, ImageBitmap>, private fps: number, private frames: number) {
    const size = Math.min(4, Math.max(1, navigator.hardwareConcurrency - 2));
    this.workers = Array.from({ length: size }, () => new Worker(new URL("./frames.worker.ts", import.meta.url), { type: "module" }));
    this.ready = Promise.all(this.workers.map((w) => this.ask(w).then(() => this.ask(w, { type: "start", movie, look, images }))));
    this.ready.catch(() => {}); // Reported by run().
  }

  /** Calls `take` with each frame's PNG, first to last. Stops when `signal` is aborted. */
  async run(take: (png: ArrayBuffer, index: number) => Promise<void>, signal: AbortSignal): Promise<void> {
    await this.ready;
    const pending: Promise<ArrayBuffer>[] = [];
    for (let index = 0; index < this.frames; index++) {
      signal.throwIfAborted();
      for (let next = index + pending.length; next < this.frames && pending.length < this.workers.length; next++) {
        const worker = this.workers[next % this.workers.length]!;
        const frame = this.ask(worker, { type: "frame", index: next, time: frameTime(next, this.frames, this.movie.duration, this.fps) }).then((r) => (r as Extract<FrameReply, { type: "frame" }>).png);
        frame.catch(() => {}); // Reported when its turn comes.
        pending.push(frame);
      }
      await take(await pending.shift()!, index);
    }
  }

  dispose(): void {
    this.workers.forEach((w) => w.terminate());
  }

  /** Waits for the worker's next message, after sending it `request` if there is one. */
  private ask(worker: Worker, request?: FrameRequest): Promise<FrameReply> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Drawing a frame took too long")), TIMEOUT_MS);
      const done = () => clearTimeout(timer);
      worker.onmessage = ({ data }: MessageEvent<FrameReply>) => {
        done();
        if (data.type === "failed") reject(new Error(data.message));
        else resolve(data);
      };
      worker.onerror = (event) => {
        done();
        reject(new Error(event.message || "A frame could not be drawn"));
      };
      if (request) worker.postMessage(request);
    });
  }
}
