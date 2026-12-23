// The diagonal reveal (SPEC 7): broad marker strokes, corner to corner, each uncovering what is under it.
import { random } from "./random.ts";
import type { Point } from "./pen.ts";

export type Corner = "top-left" | "top-right" | "bottom-left" | "bottom-right";

export interface RevealSettings {
  /** Where the first stroke clips the picture. */
  from?: Corner;
  /** How many marker strokes cross a full picture: fewer means broader. */
  strokes?: number;
  /** Every stroke goes the same way, instead of turn about. */
  oneWay?: boolean;
  /** Reveal only this part, with the rest dimmed: x, y, width and height as shares of the picture. */
  region?: [number, number, number, number];
}

export interface Band { polygon: Point[]; length: number }

const STEPS = 14;

/** The strokes as far as they have got at `progress`, clipping a picture of this size. */
export function revealAt(width: number, height: number, settings: RevealSettings, seed: string, progress: number): Band[] {
  if (progress <= 0) return [];
  const count = Math.max(4, Math.min(60, Math.round(settings.strokes ?? 20)));
  const from = settings.from ?? "top-left";
  const mirrorX = from.endsWith("right"), mirrorY = from.startsWith("bottom");
  const R = Math.SQRT1_2, reach = (width + height) * R, high = reach / count;
  const r = random(`reveal ${seed}`);
  const all = Array.from({ length: count }, (_, i) => {
    const v0 = i * high, v1 = v0 + high;
    // How far along the stroke direction the picture reaches, anywhere in this band.
    const ends = [v0, (v0 + v1) / 2, v1].map((v) => [Math.max(-v, v - height / R), Math.min(width / R - v, v)]);
    const lo = Math.min(...ends.map((e) => e[0]!)) - high * 0.8, hi = Math.max(...ends.map((e) => e[1]!)) + high * 0.8;
    const edge = () => Array.from({ length: STEPS + 1 }, () => r.noise(high * 0.22));
    return { v0: v0 - high * 0.45, v1: v1 + high * 0.45, lo, hi: Math.max(hi, lo), top: edge(), bottom: edge(), sway: r.noise(high * 0.15) };
  });
  // Long strokes take longer than corner ones, as a steady hand would.
  const mean = all.reduce((s, b) => s + b.hi - b.lo, 0) / count;
  const total = all.reduce((s, b) => s + b.hi - b.lo + mean * 0.25, 0);
  let left = progress >= 1 ? Infinity : progress * total;
  const out: Band[] = [];
  for (let i = 0; i < count && left > 0; i++) {
    const b = all[i]!, length = b.hi - b.lo, part = Math.min(1, left / (length || 1));
    left -= length + mean * 0.25;
    // u decreasing is down and to the left.
    const forward = settings.oneWay || i % 2 === 0;
    const start = forward ? b.hi : b.lo, stop = forward ? b.hi - length * part : b.lo + length * part;
    const point = (k: number, side: number[], v: number): Point => {
      const t = k / STEPS, u = start + (stop - start) * t;
      const across = v + side[k]! + Math.sin(t * Math.PI) * b.sway;
      const x = (across + u) * R, y = (across - u) * R;
      return [mirrorX ? width - x : x, mirrorY ? height - y : y];
    };
    const steps = Array.from({ length: STEPS + 1 }, (_, k) => k);
    const polygon = [...steps.map((k) => point(k, b.top, b.v0)), ...steps.reverse().map((k) => point(k, b.bottom, b.v1))];
    // All wound the same way, or strokes going opposite ways would cancel where they overlap.
    const turn = polygon.reduce((sum, [x, y], k) => {
      const [nx, ny] = polygon[(k + 1) % polygon.length]!;
      return sum + x * ny - nx * y;
    }, 0);
    out.push({ polygon: turn < 0 ? polygon.reverse() : polygon, length });
  }
  return out;
}
