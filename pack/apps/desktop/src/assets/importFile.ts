// Reading a chosen file into an asset: decode it, decide what it is, and precompute how it is drawn.
import { classify, flatArt, lineArt, simplify } from "@notes/assets";
import type { AssetData, Point, Region, Stroke } from "@notes/engine";
import { swatchOf } from "@notes/tokens";

export const ACCEPT = ".svg,.png,.jpg,.jpeg,.webp,.mp3,.wav,.m4a,.aac,.flac,.ogg";
const AUDIO = ["mp3", "wav", "m4a", "aac", "flac", "ogg"];
const TYPES: Record<string, string> = { svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
/** Longest side: of the picture that is traced, and of a photo kept for drawing. */
const TRACED = 900, SHOWN = 1600;

export const extension = (name: string) => name.split(".").pop()!.toLowerCase();

export async function decode(bytes: ArrayBuffer, ext: string): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(new Blob([bytes], { type: TYPES[ext] }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } catch {
    throw new Error("That picture could not be read");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvasOf(image: HTMLImageElement, most: number) {
  const w = image.naturalWidth || most, h = image.naturalHeight || most;
  const scale = Math.min(1, most / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { canvas, context };
}

/** The picture at the size it is revealed at. */
export async function photoBitmap(image: HTMLImageElement): Promise<ImageBitmap> {
  return createImageBitmap(canvasOf(image, SHOWN).canvas);
}

export async function thumbnail(image: HTMLImageElement): Promise<Uint8Array> {
  const { canvas } = canvasOf(image, 240);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  return new Uint8Array(await blob!.arrayBuffer());
}

const round = (strokes: Stroke[]): Stroke[] => strokes.map((s) => s.map(([x, y]): Point => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]));

const toHex = (rgb: number[]) => `#${rgb.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

/** An SVG's own shapes, which are far better than tracing its picture. Null if it has things only a picture can show. */
function vectors(source: string): Pick<AssetData, "kind" | "width" | "height" | "strokes" | "regions" | "inks"> | null {
  const parsed = new DOMParser().parseFromString(source, "image/svg+xml").documentElement;
  if (parsed.nodeName !== "svg" || parsed.querySelector("image, text, use, linearGradient, radialGradient, pattern, filter")) return null;
  // It goes into the page to be measured, so nothing in it may run or fetch.
  parsed.querySelectorAll("script, foreignObject, style, a, animate, set").forEach((n) => n.remove());
  for (const el of [parsed, ...parsed.querySelectorAll("*")])
    for (const a of [...el.attributes]) if (/^on|href$/i.test(a.name) || /url\s*\(/i.test(a.value)) el.removeAttribute(a.name);
  const box = parsed.getAttribute("viewBox")?.split(/[\s,]+/).map(Number);
  const w = box?.[2] || parseFloat(parsed.getAttribute("width") ?? "") || 300;
  const h = box?.[3] || parseFloat(parsed.getAttribute("height") ?? "") || 300;
  if (!box) parsed.setAttribute("viewBox", `0 0 ${w} ${h}`);
  const scale = TRACED / Math.max(w, h);
  parsed.setAttribute("width", String(w * scale));
  parsed.setAttribute("height", String(h * scale));

  const host = document.createElement("div");
  host.style.cssText = "position:absolute;left:-99999px;visibility:hidden";
  host.append(document.importNode(parsed, true));
  document.body.append(host);
  try {
    const strokes: Stroke[] = [];
    const inks: (string | null)[] = [];
    const regions: (Region & { size: number })[] = [];
    let coloured = false;
    for (const el of host.querySelectorAll<SVGGeometryElement>("path, rect, circle, ellipse, line, polyline, polygon")) {
      if (el.closest("defs, clipPath, mask, symbol, marker")) continue;
      const style = getComputedStyle(el), matrix = el.getCTM();
      if (!matrix || style.display === "none") continue;
      const length = el.getTotalLength(), grow = Math.hypot(matrix.a, matrix.b);
      const count = Math.min(3000, Math.max(2, Math.ceil((length * grow) / 3)));
      const parts: Point[][] = [[]];
      let last: DOMPoint | null = null;
      for (let i = 0; i <= count; i++) {
        const own = el.getPointAtLength((length * i) / count);
        // A jump further than the pen travelled is a move to another part of the path.
        if (last && Math.hypot(own.x - last.x, own.y - last.y) > (length / count) * 1.5) parts.push([]);
        last = own;
        const p = own.matrixTransform(matrix);
        parts.at(-1)!.push([p.x, p.y]);
      }
      const lines = parts.filter((p) => p.length > 1).map((p) => simplify(p, 0.6));
      const fill = style.fill.match(/[\d.]+/g)?.map(Number);
      if (style.fill !== "none" && fill && el.tagName !== "line" && (fill[3] ?? 1) > 0.05) {
        const [r, g, b] = fill as [number, number, number];
        coloured ||= Math.max(r, g, b) > 60;
        const xs = lines.flat().map((p) => p[0]), ys = lines.flat().map((p) => p[1]);
        regions.push({ color: toHex(fill), rings: round(lines), size: (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) });
      }
      strokes.push(...lines);
      const edge = style.stroke === "none" ? null : style.stroke.match(/[\d.]+/g)?.map(Number);
      const ink = edge && (edge[3] ?? 1) > 0.05 ? toHex(edge) : null;
      inks.push(...lines.map(() => ink && swatchOf(ink) !== "text" ? ink : null));
    }
    if (!strokes.length) return null;
    return {
      kind: coloured ? "flat" : "line",
      width: Math.round(w * scale), height: Math.round(h * scale),
      strokes: round(strokes),
      inks: inks.some(Boolean) ? inks : undefined,
      // Outline-only art drops its black fills. Colour is brushed in as the file stacks it.
      regions: coloured ? regions.map(({ color, rings }) => ({ color, rings })) : undefined,
    };
  } finally {
    host.remove();
  }
}

/** The processed part of an asset's record. `kind` overrides the guess. */
export async function process(bytes: ArrayBuffer, ext: string, kind?: AssetData["kind"]): Promise<Pick<AssetData, "kind" | "width" | "height" | "strokes" | "regions" | "inks">> {
  if (AUDIO.includes(ext)) return { kind: "audio", width: 0, height: 0 };
  if (!TYPES[ext]) throw new Error("Assets are SVG, PNG, JPEG or WebP pictures, or sound files");
  if (ext === "svg" && kind !== "photo") {
    const found = vectors(new TextDecoder().decode(bytes));
    if (found && (!kind || kind === found.kind)) return found;
    if (found && kind === "line") return { ...found, kind, regions: undefined };
  }
  const image = await decode(bytes, ext);
  const traced = canvasOf(image, TRACED);
  const pixels = traced.context.getImageData(0, 0, traced.canvas.width, traced.canvas.height);
  const what = kind ?? classify(pixels);
  if (what === "photo") {
    const shown = canvasOf(image, SHOWN).canvas;
    return { kind: "photo", width: shown.width, height: shown.height };
  }
  const size = { width: pixels.width, height: pixels.height };
  if (what === "line") return { kind: "line", ...size, strokes: round(lineArt(pixels)) };
  const flat = flatArt(pixels);
  return { kind: "flat", ...size, strokes: round(flat.strokes), regions: flat.regions.map((r) => ({ color: r.color, rings: round(r.rings) })) };
}
