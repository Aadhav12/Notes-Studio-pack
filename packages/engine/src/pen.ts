// Pen geometry, ported from design/notes-kit/bundle.js. Every helper returns centre lines
// (polylines) in drawing order; nothing here knows about colour or width.
import { random, type Random } from "./random.ts";

export type Point = [number, number];
export type Stroke = Point[];

/** One pen: every stroke is this fraction of the body text size. */
export const PEN_RATIO = 0.078;
export const penWidth = (bodySize: number) => PEN_RATIO * bodySize;

/** Catmull-Rom through the points, sampled into a polyline. */
export function smooth(points: Point[], closed = false, step = 6): Stroke {
  const n = points.length;
  if (n < 2) return points.slice();
  const at = (i: number) => points[closed ? (i + n) % n : Math.min(Math.max(i, 0), n - 1)]!;
  const out: Stroke = [points[0]!];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const u: Point = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6];
    const v: Point = [c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6];
    const k = Math.min(48, Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)));
    for (let j = 1; j <= k; j++) {
      const t = j / k, s = 1 - t;
      const w0 = s * s * s, w1 = 3 * s * s * t, w2 = 3 * s * t * t, w3 = t * t * t;
      out.push([w0 * b[0] + w1 * u[0] + w2 * v[0] + w3 * c[0], w0 * b[1] + w1 * u[1] + w2 * v[1] + w3 * c[1]]);
    }
  }
  return out;
}

/** A slightly wobbly straight line. */
export function line(r: Random, from: Point, to: Point, wobble = 1.6): Stroke {
  const [x1, y1] = from, [x2, y2] = to;
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  const k = Math.max(3, Math.round(len / 130) + 2);
  const bow = r.noise(wobble);
  const points: Point[] = [];
  for (let i = 0; i < k; i++) {
    const t = i / (k - 1);
    const off = bow * Math.sin(Math.PI * t) + r.noise(wobble * 0.5);
    points.push([x1 + (x2 - x1) * t - uy * off, y1 + (y2 - y1) * t + ux * off]);
  }
  return smooth(points);
}

/** A circle drawn in one go, overlapping itself a little. */
export function ring(r: Random, cx: number, cy: number, radius: number, start = -2, sweep = 6.75): Stroke {
  const points: Point[] = [];
  for (let i = 0; i < 13; i++) {
    const t = start + (sweep * i) / 12, q = radius * (1 + r.noise(0.018));
    points.push([cx + q * Math.cos(t), cy + q * Math.sin(t)]);
  }
  return smooth(points, false, 3);
}

/** A rounded rectangle in one stroke, closing where it started. */
export function box(r: Random, x: number, y: number, w: number, h: number, wobble = 2): Stroke {
  const q = Math.min(10, h / 4, w / 4);
  const j = () => r.noise(wobble);
  const corner = (cx: number, cy: number, from: Point, to: Point): Point[] =>
    [0.25, 0.5, 0.75].map((t) => {
      const s = 1 - t;
      return [s * s * from[0] + 2 * s * t * cx + t * t * to[0], s * s * from[1] + 2 * s * t * cy + t * t * to[1]];
    });
  const side = (a: Point, b: Point): Stroke => line(r, a, b, wobble * 0.7);
  const out: Stroke = [];
  const tr: Point = [x + w - q, y + j() * 0.4];
  out.push(...side([x + q, y], tr));
  out.push(...corner(x + w, y, tr, [x + w, y + q]));
  out.push(...side([x + w, y + q], [x + w + j() * 0.3, y + h - q]));
  out.push(...corner(x + w, y + h, [x + w, y + h - q], [x + w - q, y + h]));
  out.push(...side([x + w - q, y + h], [x + q, y + h + j() * 0.4]));
  out.push(...corner(x, y + h, [x + q, y + h], [x, y + h - q]));
  out.push(...side([x, y + h - q], [x, y + q]));
  out.push(...corner(x, y, [x, y + q], [x + q, y]));
  out.push([x + q, y]);
  return out;
}

/** A square drawn in one go: the pen starts and stops a little past the corner. */
export function sketchBox(r: Random, x: number, y: number, s: number): Stroke {
  const k = s / 17, j = () => r.noise(0.5 * k);
  return smooth([
    [x + 0.6 * k, y - k], [x + j(), y + s / 2], [x + j(), y + s - 0.5 * k], [x + 0.6 * k, y + s + j()],
    [x + s / 2, y + s + j()], [x + s - 0.6 * k, y + s + j()], [x + s + j(), y + s - 0.5 * k], [x + s + j(), y + s / 2],
    [x + s + j(), y + 0.6 * k], [x + s - 0.5 * k, y + j()], [x + s / 2, y + j()], [x - 1.2 * k, y + 0.6 * k],
  ], false, 2);
}

/** A tick that starts inside a box of side `s` and runs out of its top right corner. */
export function cornerTick(x: number, y: number, s: number): Stroke {
  const k = s / 17;
  return smooth([[x + 4 * k, y + 7.5 * k], [x + 6 * k, y + 10.2 * k], [x + 8.2 * k, y + 13.4 * k], [x + 12.6 * k, y + 5.4 * k], [x + 21.6 * k, y - 4 * k]], false, 2);
}

/** An arrow along the points, with its head as a second stroke. */
export function arrow(r: Random, points: Point[], head = 14, wobble = 1): Stroke[] {
  const path = points.length === 2 ? line(r, points[0]!, points[1]!, wobble) : smooth(points);
  const tip = path[path.length - 1]!, back = path[Math.max(0, path.length - 5)]!;
  const a = Math.atan2(tip[1] - back[1], tip[0] - back[0]);
  const barb = (s: number): Point => [tip[0] - head * Math.cos(a + s), tip[1] - head * Math.sin(a + s)];
  return [path, [barb(0.5), tip, barb(-0.5)]];
}

/** Slanting pencil shading inside a box. */
export function hatch(r: Random, x: number, y: number, w: number, h: number, gap = 14): Stroke[] {
  const out: Stroke[] = [];
  for (let k = gap * 0.6; k < w + h; k += gap) {
    const a: Point = [x + Math.min(k, w), y + Math.max(0, k - w)];
    const b: Point = [x + Math.max(0, k - h), y + Math.min(k, h)];
    out.push([a, [b[0] + r.noise(1.1), b[1] + r.noise(1.1)]]);
  }
  return out;
}

/** The outline of a highlighter swipe, to be filled. */
export function swipe(key: string, x: number, y: number, w: number, h: number): Stroke {
  const r = random(key);
  const n = Math.max(3, Math.round(w / 90) + 2);
  const edge = (yy: number): Point[] =>
    Array.from({ length: n }, (_, i) => [x + (w * i) / (n - 1), yy + r.noise(h * 0.09)] as Point);
  const top = edge(y), bottom = edge(y + h).reverse();
  return [...smooth(top), [x + w + h * 0.12, y + h * 0.5], ...smooth(bottom), [x - h * 0.12, y + h * 0.5]];
}

export function length(stroke: Stroke): number {
  let total = 0;
  for (let i = 1; i < stroke.length; i++) total += Math.hypot(stroke[i]![0] - stroke[i - 1]![0], stroke[i]![1] - stroke[i - 1]![1]);
  return total;
}

/** The first `progress` (0..1) of a set of strokes, by drawn length. */
export function partial(strokes: Stroke[], progress: number): Stroke[] {
  if (progress >= 1) return strokes;
  if (progress <= 0) return [];
  let left = strokes.reduce((sum, s) => sum + length(s), 0) * progress;
  const out: Stroke[] = [];
  for (const stroke of strokes) {
    if (left <= 0) break;
    const part: Stroke = [stroke[0]!];
    for (let i = 1; i < stroke.length && left > 0; i++) {
      const a = stroke[i - 1]!, b = stroke[i]!;
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const t = d > left ? left / d : 1;
      part.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      left -= d;
    }
    out.push(part);
  }
  return out;
}

export function svgPath(stroke: Stroke, closed = false): string {
  const d = stroke.map(([x, y], i) => `${i ? "L" : "M"}${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`).join("");
  return closed ? d + "Z" : d;
}
