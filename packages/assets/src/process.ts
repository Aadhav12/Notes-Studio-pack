// What happens to a picture at import (SPEC 7): decide what it is, and work out how to draw it.
import type { Point, Stroke } from "@notes/engine/pen.ts";
import type { Region } from "@notes/engine/model.ts";
import { area, centreLines, outlines, simplify } from "./trace.ts";

/** RGBA pixels, as a canvas gives them. */
export interface Pixels { width: number; height: number; data: Uint8ClampedArray | Uint8Array }

/** Colour over white paper, so that see-through areas count as paper. */
function colour(p: Pixels, i: number): [number, number, number] {
  const a = p.data[i * 4 + 3]! / 255;
  return [0, 1, 2].map((k) => p.data[i * 4 + k]! * a + 255 * (1 - a)) as [number, number, number];
}
const light = ([r, g, b]: number[]) => 0.299 * r! + 0.587 * g! + 0.114 * b!;

export function classify(p: Pixels): "line" | "flat" | "photo" {
  const n = p.width * p.height, step = Math.max(1, Math.floor(n / 40000));
  const bins = new Map<number, number>();
  let seen = 0, coloured = 0, extreme = 0, dark = 0;
  for (let i = 0; i < n; i += step) {
    const c = colour(p, i), l = light(c);
    const bin = ((c[0] >> 5) << 6) | ((c[1] >> 5) << 3) | (c[2] >> 5);
    bins.set(bin, (bins.get(bin) ?? 0) + 1);
    seen++;
    if (Math.max(...c) - Math.min(...c) > 60) coloured++;
    if (l > 200 || l < 80) extreme++;
    if (l < 128) dark++;
  }
  const ink = Math.min(dark, seen - dark) / seen;
  if (coloured / seen < 0.02 && extreme / seen > 0.9 && ink < 0.3) return "line";
  const top = [...bins.values()].sort((a, b) => b - a).slice(0, 8).reduce((a, b) => a + b, 0);
  return top / seen > 0.85 ? "flat" : "photo";
}

/** The grey level that best separates ink from paper (Otsu). */
function threshold(levels: Uint8Array): number {
  const count = new Array<number>(256).fill(0);
  for (const v of levels) count[v]!++;
  const all = count.reduce((s, c, v) => s + c * v, 0);
  let below = 0, sum = 0, best = 128, most = 0;
  for (let t = 0; t < 256; t++) {
    below += count[t]!;
    sum += count[t]! * t;
    const above = levels.length - below;
    if (!below || !above) continue;
    const between = below * above * (sum / below - (all - sum) / above) ** 2;
    if (between > most) [most, best] = [between, t];
  }
  return best;
}

const lengthOf = (s: Stroke) => s.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - s[i]![0], p[1] - s[i]![1]), 0);
const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Joins lines that meet end to end and carry straight on, to save lifting the pen. */
function join(lines: Stroke[]): Stroke[] {
  const out = lines.map((l) => [...l]);
  const heading = (a: Point, b: Point) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  for (let i = 0; i < out.length; i++) {
    for (let grew = true; grew; ) {
      grew = false;
      const line = out[i]!;
      if (!line.length) break;
      const end = line.at(-1)!, going = heading(line[Math.max(0, line.length - 4)]!, end);
      let best = -1, flip = false, turn = 1.2;
      out.forEach((other, j) => {
        if (j === i || !other.length) return;
        for (const reversed of [false, true]) {
          const o = reversed ? [...other].reverse() : other;
          if (gap(end, o[0]!) > 2.5) continue;
          const bend = Math.abs(Math.atan2(Math.sin(heading(o[0]!, o[Math.min(3, o.length - 1)]!) - going), Math.cos(heading(o[0]!, o[Math.min(3, o.length - 1)]!) - going)));
          if (bend < turn) [best, flip, turn] = [j, reversed, bend];
        }
      });
      if (best >= 0) {
        const o = flip ? out[best]!.reverse() : out[best]!;
        line.push(...o.slice(1));
        out[best] = [];
        grew = true;
      }
    }
  }
  return out.filter((l) => l.length > 1);
}

/** The order a person might draw in: long outlines before detail, each pass from the top, near things next. */
export function drawingOrder(lines: Stroke[]): Stroke[] {
  const lengths = lines.map(lengthOf), longest = Math.max(0, ...lengths);
  const out: Stroke[] = [];
  for (const big of [true, false]) {
    const rest = lines.filter((_, i) => (lengths[i]! >= longest * 0.25) === big);
    let pen: Point | null = null;
    while (rest.length) {
      let best = 0, flip = false, score = Infinity;
      rest.forEach((l, i) => {
        for (const reversed of [false, true]) {
          const start = reversed ? l.at(-1)! : l[0]!;
          // Starting out: the highest, then leftmost end. After that: the nearest.
          const s = pen ? gap(pen, start) : start[1] * 4 + start[0];
          if (s < score) [best, flip, score] = [i, reversed, s];
        }
      });
      const [line] = rest.splice(best, 1);
      out.push(flip ? [...line!].reverse() : line!);
      pen = out.at(-1)!.at(-1)!;
    }
  }
  return out;
}

export function lineArt(p: Pixels): Stroke[] {
  const n = p.width * p.height;
  const grey = new Uint8Array(n);
  for (let i = 0; i < n; i++) grey[i] = Math.round(light(colour(p, i)));
  const t = threshold(grey);
  const mask = new Uint8Array(n);
  let marked = 0;
  for (let i = 0; i < n; i++) marked += mask[i] = grey[i]! <= t ? 1 : 0;
  // Light lines on a dark ground.
  if (marked > n / 2) for (let i = 0; i < n; i++) mask[i] = 1 - mask[i]!;
  const lines = join(centreLines(mask, p.width, p.height)).map((l) => simplify(l));
  return drawingOrder(lines.filter((l) => lengthOf(l) >= Math.max(4, Math.max(p.width, p.height) * 0.008)));
}

const hex = (c: number[]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const apart = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

/** A flat illustration: its areas of colour, biggest first, and their outlines. */
export function flatArt(p: Pixels): { strokes: Stroke[]; regions: Region[] } {
  const { width, height } = p, n = width * height;
  const bins = new Map<number, { sum: number[]; count: number }>();
  for (let i = 0; i < n; i++) {
    const c = colour(p, i);
    const key = ((c[0] >> 4) << 8) | ((c[1] >> 4) << 4) | (c[2] >> 4);
    const bin = bins.get(key) ?? { sum: [0, 0, 0], count: 0 };
    c.forEach((v, k) => (bin.sum[k]! += v));
    bin.count++;
    bins.set(key, bin);
  }
  const palette: number[][] = [];
  for (const bin of [...bins.values()].sort((a, b) => b.count - a.count)) {
    const c = bin.sum.map((v) => v / bin.count);
    if (palette.length < 12 && bin.count > n * 0.002 && palette.every((q) => apart(q, c) > 40)) palette.push(c);
  }
  if (!palette.length) palette.push([0, 0, 0]);
  const index = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const c = colour(p, i);
    let best = 0;
    for (let k = 1; k < palette.length; k++) if (apart(palette[k]!, c) < apart(palette[best]!, c)) best = k;
    index[i] = best;
  }

  // The paper is whatever colour most of the edge is.
  const border = new Array<number>(palette.length).fill(0);
  for (let x = 0; x < width; x++) for (const y of [0, height - 1]) border[index[y * width + x]!]!++;
  for (let y = 0; y < height; y++) for (const x of [0, width - 1]) border[index[y * width + x]!]!++;
  const paper = border.indexOf(Math.max(...border));

  const label = new Int32Array(n).fill(-1);
  const found: { region: Region; size: number; outer: Stroke[] }[] = [];
  for (let start = 0, id = 0; start < n; start++) {
    if (label[start]! >= 0) continue;
    const c = index[start]!, pixels = [start];
    label[start] = id;
    let edge = false;
    for (let at = 0; at < pixels.length; at++) {
      const i = pixels[at]!, x = i % width, y = Math.floor(i / width);
      if (!x || !y || x === width - 1 || y === height - 1) edge = true;
      for (const j of [x ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (j >= 0 && j < n && label[j]! < 0 && index[j] === c) {
          label[j] = id;
          pixels.push(j);
        }
      }
    }
    // Specks and the paper around the drawing are left out.
    if (pixels.length >= Math.max(12, n * 0.0006) && !(c === paper && edge)) {
      const own = id;
      const loops = outlines(pixels, width, (x, y) => x >= 0 && y >= 0 && x < width && y < height && label[y * width + x] === own)
        .map((l) => simplify(l, 1.4))
        .filter((l) => l.length > 3 && Math.abs(area(l)) > 16);
      if (loops.length) found.push({ region: { color: hex(palette[c]!), rings: loops }, size: pixels.length, outer: loops.filter((l) => area(l) > 0) });
    }
    id++;
  }
  found.sort((a, b) => b.size - a.size);
  return { strokes: found.flatMap((f) => f.outer), regions: found.map((f) => f.region) };
}
