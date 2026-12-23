import type { Look, Movie } from "@notes/engine";

export type FrameRequest = { type: "start"; movie: Movie; look: Look; images: ReadonlyMap<string, ImageBitmap> } | { type: "frame"; index: number; time: number };

export type FrameReply =
  | { type: "loaded" }
  | { type: "ready" }
  | { type: "frame"; index: number; png: ArrayBuffer }
  | { type: "failed"; message: string };
