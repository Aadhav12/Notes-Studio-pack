// How the pen writes: the strokes of a piece of text, and how long each part takes.
import type { Font } from "@notes/strokefont/font.ts";
import type { ColorRole } from "@notes/tokens";
import type { TextData } from "./model.ts";
import type { Point, Stroke } from "./pen.ts";
import { random } from "./random.ts";

/** Strokes in drawing order, with the pause before each while the pen is off the paper. */
export interface PenPath {
  strokes: Stroke[];
  pauses: number[];
  /** Hand speed in units per second. */
  speed: number;
  /** Extra distance charged per radian of turning, so that the hand slows on curves. */
  bend: number;
  /** For each stroke, a colour role where it differs from the node's. */
  colors?: (ColorRole | undefined)[];
  /** For maths: outlines to fill as far along as the pen has got on that stroke, which only times it. */
  fills?: (Stroke[] | undefined)[];
  /** The first and last stroke under each of the text's highlights. */
  marks?: { first: number; last: number }[];
}

const LIFT = 0.04, WORD_GAP = 0.11, LINE_GAP = 0.18;
const SHAPE_SPEED = 1400, SHAPE_BEND = 14;

export function shapePath(strokes: Stroke[]): PenPath {
  return { strokes, pauses: strokes.map((_, i) => (i ? LIFT * 2 : 0)), speed: SHAPE_SPEED, bend: SHAPE_BEND };
}

/** The pen paths of laid-out text, with a slight wobble that depends only on the node's seed. */
export function textPath(text: TextData, fontFor: (weight: number) => Font, seed: string): PenPath {
  const out: PenPath = { strokes: [], pauses: [], speed: text.size * 30, bend: text.size * 0.12, colors: [], fills: [] };
  const r = random(seed);
  const spans: { first: number; last: number }[] = [];
  let last: { word: number; line: number } | null = null;
  text.glyphs.forEach((glyph, n) => {
    if (glyph.math) {
      const first = out.strokes.length;
      glyph.math.forEach((outlines, i) => {
        const lines = outlines.map((l) => l.map(([x, y]): Point => [glyph.x + x, glyph.y + y]));
        const xs = lines.flat().map((p) => p[0]), ys = lines.flat().map((p) => p[1]);
        const left = Math.min(...xs), right = Math.max(...xs), low = Math.max(...ys);
        // There and back, so that a symbol takes about as long as a letter.
        out.strokes.push([[left, low], [right, low], [left, low], [right, low]]);
        out.pauses.push(!last ? 0 : i ? LIFT : last.line !== glyph.line ? LINE_GAP : last.word !== glyph.word ? WORD_GAP : LIFT);
        out.colors!.push(glyph.ink ? "ink" : undefined);
        out.fills![out.strokes.length - 1] = lines;
        last = glyph;
      });
      text.marks.forEach((mark, m) => {
        if (n < mark.from || n > mark.to) return;
        spans[m] = { first: spans[m]?.first ?? first, last: out.strokes.length - 1 };
      });
      return;
    }
    const size = glyph.size ?? text.size;
    const font = fontFor(glyph.weight ?? text.weight);
    const scale = size / font.unitsPerEm;
    const strokes = font.strokes(glyph.id);
    if (!strokes) return;
    const dx = r.noise(size * 0.012), dy = r.noise(size * 0.016), phase = r.next() * 6.3;
    const first = out.strokes.length;
    strokes.forEach((stroke, i) => {
      out.strokes.push(stroke.points.map(([px, py]): Point => {
        const x = px * scale, y = py * scale;
        return [glyph.x + x + dx + Math.sin((y / size) * 5 + phase) * size * 0.008, glyph.y - y + dy];
      }));
      out.pauses.push(!last ? 0 : i ? LIFT : last.line !== glyph.line ? LINE_GAP : last.word !== glyph.word ? WORD_GAP : LIFT);
      out.colors!.push(glyph.ink ? "ink" : undefined);
      last = glyph;
    });
    text.marks.forEach((mark, m) => {
      if (n < mark.from || n > mark.to) return;
      spans[m] = { first: spans[m]?.first ?? first, last: out.strokes.length - 1 };
    });
  });
  out.marks = spans;
  return out;
}

export interface TimedPath {
  path: PenPath;
  /** For each stroke, the time at which the pen reaches each point. */
  times: number[][];
  total: number;
}

export function timed(path: PenPath): TimedPath {
  let clock = 0;
  const times = path.strokes.map((stroke, n) => {
    clock += path.pauses[n]!;
    let heading: number | null = null;
    return stroke.map((p, i) => {
      if (i) {
        const q = stroke[i - 1]!;
        const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (d > 0) {
          const next = Math.atan2(p[1] - q[1], p[0] - q[0]);
          const turn: number = heading === null ? 0 : Math.abs(Math.atan2(Math.sin(next - heading), Math.cos(next - heading)));
          heading = next;
          clock += (d + turn * path.bend) / path.speed;
        }
      }
      return clock;
    });
  });
  return { path, times, total: clock };
}

/** What is on the paper after `progress` (0..1) of the writing time. */
export function written({ path, times, total }: TimedPath, progress: number): Stroke[] {
  if (progress >= 1) return path.strokes;
  if (progress <= 0) return [];
  const now = progress * total;
  const out: Stroke[] = [];
  for (let n = 0; n < path.strokes.length; n++) {
    const stroke = path.strokes[n]!, at = times[n]!;
    if (at[0]! >= now) break;
    let i = 1;
    while (i < stroke.length && at[i]! <= now) i++;
    if (i === stroke.length) out.push(stroke);
    else {
      const a = stroke[i - 1]!, b = stroke[i]!;
      const t = (now - at[i - 1]!) / (at[i]! - at[i - 1]!);
      out.push([...stroke.slice(0, i), [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]]);
    }
  }
  return out;
}
