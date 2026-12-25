// The glyphs equations are set in. They are KaTeX's own for now; hand-drawn replacements go in here.
import type { Font } from "@notes/strokefont/font.ts";
import type { Point, Stroke } from "@notes/engine/pen.ts";

export const mathFontNames = [
  "Main-Regular", "Main-Bold", "Main-Italic", "Main-BoldItalic", "Math-Italic", "Math-BoldItalic",
  "AMS-Regular", "Caligraphic-Regular", "Fraktur-Regular", "SansSerif-Regular", "Script-Regular", "Typewriter-Regular",
  "Size1-Regular", "Size2-Regular", "Size3-Regular", "Size4-Regular",
] as const;
export type MathFontName = (typeof mathFontNames)[number];

const fonts = new Map<MathFontName, Font>();
export const addMathFont = (name: MathFontName, font: Font) => fonts.set(name, font);

/** An SVG path as closed polygons, y still pointing up. */
function polygons(path: string): Stroke[] {
  const out: Stroke[] = [];
  let line: Point[] = [], at: Point = [0, 0];
  for (const [, command, rest] of path.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const n = rest!.trim() ? rest!.trim().split(/[\s,]+/).map(Number) : [];
    const points = Array.from({ length: n.length / 2 }, (_, i): Point => [n[i * 2]!, n[i * 2 + 1]!]);
    if (command === "M") out.push((line = [(at = points[0]!)]));
    else if (command === "L") line.push((at = points[0]!));
    else if (command === "Z") line.push(line[0]!);
    else {
      const from = at, to = points.at(-1)!;
      for (let i = 1; i <= 10; i++) {
        const t = i / 10, u = 1 - t;
        line.push(command === "Q"
          ? [u * u * from[0] + 2 * u * t * points[0]![0] + t * t * to[0], u * u * from[1] + 2 * u * t * points[0]![1] + t * t * to[1]]
          : [0, 1].map((k) => u * u * u * from[k]! + 3 * u * u * t * points[0]![k]! + 3 * u * t * t * points[1]![k]! + t * t * t * to[k]!) as Point);
      }
      at = to;
    }
  }
  return out.filter((l) => l.length > 2);
}

/** How wide `char` is, in ems. */
export function advance(char: string, wanted: MathFontName): number {
  for (const name of [wanted, "Main-Regular"] as const) {
    const font = fonts.get(name);
    if (!font) throw new Error("The maths fonts are not loaded");
    const run = font.shape(char);
    if (run.glyphs[0]?.id) return run.advance / font.unitsPerEm;
  }
  return 0.5;
}

/** The outline of `char` in the first of these fonts that has it, in ems with y up. */
export function glyph(char: string, wanted: MathFontName): Stroke[] | null {
  for (const name of [wanted, "Main-Regular", "AMS-Regular", "Size1-Regular"] as const) {
    const font = fonts.get(name);
    if (!font) throw new Error("The maths fonts are not loaded");
    const found = font.shape(char).glyphs[0];
    if (!found?.id) continue;
    const lines = polygons(font.outline(found.id));
    if (lines.length) return lines.map((l) => l.map(([x, y]): Point => [x / font.unitsPerEm, y / font.unitsPerEm]));
  }
  return null;
}
