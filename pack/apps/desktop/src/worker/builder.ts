// Page side of the build worker: only the newest source matters, and a stuck script is stopped.
import type { BuildReply, BuildRequest } from "./protocol.ts";

const TIMEOUT_MS = 3000;
export type BuildResult = Extract<BuildReply, { type: "built" | "failed" }>;

export class Builder {
  private worker!: Worker;
  private ready = false;
  private busy = false;
  private next: BuildRequest | null = null;
  private timer = 0;
  private id = 0;
  /** The drawings, scenes and components kept in the app. */
  modules: Record<string, string> = {};

  /** The asset library, for asset() in scripts. */
  assets: BuildRequest["assets"] = {};

  /** The words of the narration, for beat(). */
  narration: BuildRequest["narration"] = null;

  constructor(private onResult: (result: BuildResult) => void) {
    this.start();
  }

  build(source: string): void {
    this.next = { id: ++this.id, source, modules: this.modules, assets: this.assets, narration: this.narration };
    this.pump();
  }

  dispose(): void {
    clearTimeout(this.timer);
    this.worker.terminate();
  }

  private start(): void {
    this.ready = this.busy = false;
    this.worker = new Worker(new URL("./build.worker.ts", import.meta.url), { type: "module" });
    this.worker.onmessage = ({ data }: MessageEvent<BuildReply>) => {
      if (data.type === "ready") this.ready = true;
      else {
        clearTimeout(this.timer);
        this.busy = false;
        this.onResult(data);
      }
      this.pump();
    };
    this.worker.onerror = (event) => this.onResult({ type: "failed", id: this.id, message: event.message || "The script runner could not start", line: null });
  }

  private pump(): void {
    if (!this.ready || this.busy || !this.next) return;
    const request = this.next;
    this.next = null;
    this.busy = true;
    this.worker.postMessage(request);
    this.timer = window.setTimeout(() => {
      this.worker.terminate();
      this.start();
      this.onResult({ type: "failed", id: request.id, message: `The script ran for more than ${TIMEOUT_MS / 1000} seconds and was stopped. Is there an endless loop?`, line: null });
    }, TIMEOUT_MS);
  }
}
