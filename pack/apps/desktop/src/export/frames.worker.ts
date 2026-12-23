// Draws frames for export, away from the interface, with the same renderer as the preview.
import { CanvasRenderer, SCENE_HEIGHT, SCENE_WIDTH, stateAt, type Look, type Movie } from "@notes/engine";
import { drawing } from "../canvas.ts";
import { loadFonts } from "../fonts.ts";
import type { FrameReply, FrameRequest } from "./protocol.ts";

const canvas = new OffscreenCanvas(SCENE_WIDTH, SCENE_HEIGHT);
let job: { movie: Movie; look: Look; renderer: CanvasRenderer } | null = null;

const reply = (message: FrameReply, transfer: Transferable[] = []) => self.postMessage(message, { transfer });

self.onmessage = async ({ data }: MessageEvent<FrameRequest>) => {
  try {
    if (data.type === "start") {
      const context = canvas.getContext("2d", drawing) as unknown as CanvasRenderingContext2D;
      job = { movie: data.movie, look: data.look, renderer: new CanvasRenderer(context, await loadFonts()) };
      job.renderer.images = data.images;
      return reply({ type: "ready" });
    }
    const { movie, look, renderer } = job!;
    renderer.render(movie, stateAt(movie, data.time), look);
    const png = await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer();
    reply({ type: "frame", index: data.index, png }, [png]);
  } catch (error) {
    reply({ type: "failed", message: error instanceof Error ? error.message : String(error) });
  }
};

// HarfBuzz loads with a top-level await, and messages sent before this point are lost.
reply({ type: "loaded" });
