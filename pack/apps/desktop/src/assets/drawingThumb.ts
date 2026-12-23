// The small picture kept for a drawing in the asset library.
import { CanvasRenderer, SCENE_HEIGHT, SCENE_WIDTH, stateAt, type Look, type Movie } from "@notes/engine";
import type { FontLibrary } from "@notes/strokefont";
import { drawing } from "../canvas.ts";
import { extent } from "../library/Player.tsx";

export async function drawingThumb(movie: Movie, fonts: FontLibrary, look: Look): Promise<Uint8Array> {
  const page = Object.assign(document.createElement("canvas"), { width: SCENE_WIDTH, height: SCENE_HEIGHT });
  new CanvasRenderer(page.getContext("2d", drawing)!, fonts).render(movie, stateAt(movie, movie.duration), look);
  const box = extent(movie);
  const fit = 240 / Math.max(box.w, box.h, 1);
  const small = Object.assign(document.createElement("canvas"), { width: Math.ceil(box.w * fit) + 8, height: Math.ceil(box.h * fit) + 8 });
  small.getContext("2d")!.drawImage(page, box.x - 4 / fit, box.y - 4 / fit, small.width / fit, small.height / fit, 0, 0, small.width, small.height);
  const blob = await new Promise<Blob | null>((done) => small.toBlob(done, "image/png"));
  return new Uint8Array(await blob!.arrayBuffer());
}
