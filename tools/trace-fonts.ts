// Writes approximate stroke fonts to assets/strokes/. Run with: npm run trace
// Each family is traced once from a reference cut and fitted to the other cuts, so
// corrections in tools/stroke-fixes.json apply to every weight.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createFont, type Font } from "../packages/strokefont/src/font.ts";
import { cuts, familyNames, type FontFamily } from "../packages/strokefont/src/cuts.ts";
import type { StrokeFontData } from "../packages/strokefont/src/format.ts";
import { coverage, flatten, stemOf, traceOutline, type P } from "../packages/strokefont/src/trace.ts";

const root = new URL("..", import.meta.url);
const fixes = JSON.parse(readFileSync(new URL("tools/stroke-fixes.json", root), "utf8")) as Record<string, Record<string, P[][]>>;
const REFERENCE = 400;

function glyphs(font: Font): Map<string, number> {
  const found = new Map<string, number>();
  for (let id = 0; id < 1000; id++) if (font.outline(id)) found.set(font.glyphName(id), id);
  return found;
}

/** Bounds of the pen's centre: the outline's bounds, less half a pen all round. */
function inner(font: Font, id: number, stem: number) {
  const points = flatten(font.outline(id)).flat();
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const x0 = Math.min(...xs) + stem / 2, x1 = Math.max(...xs) - stem / 2;
  const y0 = Math.min(...ys) + stem / 2, y1 = Math.max(...ys) - stem / 2;
  return { x0, y0, w: x1 - x0, h: y1 - y0 };
}

function fit(strokes: P[][], from: ReturnType<typeof inner>, to: ReturnType<typeof inner>, stem: number): P[][] {
  const map = (v: number, a: number, aw: number, b: number, bw: number) =>
    aw < stem * 1.5 || bw <= 0 ? b + bw / 2 + (v - a - aw / 2) : b + ((v - a) / aw) * bw;
  return strokes.map((s) => s.map(([x, y]): P => [Math.round(map(x, from.x0, from.w, to.x0, to.w)), Math.round(map(y, from.y0, from.h, to.y0, to.h))]));
}

mkdirSync(new URL("assets/strokes/", root), { recursive: true });
for (const family of Object.keys(cuts) as FontFamily[]) {
  const name = familyNames[family];
  const file = (weight: number) => `${name.replace(" ", "")}-${weight}`;
  const load = (weight: number) => {
    const bytes = readFileSync(new URL(`assets/fonts/${file(weight)}.ttf`, root));
    return { bytes, font: createFont(bytes, name, weight) };
  };
  const reference = load(REFERENCE).font;
  const referenceStem = stemOf(cuts[family].find((c) => c.weight === REFERENCE)!.ratio);
  const referenceIds = glyphs(reference);
  const traced = new Map([...referenceIds].map(([glyph, id]) => [glyph, fixes[name]?.[glyph] ?? traceOutline(reference.outline(id), referenceStem)]));

  for (const { weight, ratio } of cuts[family]) {
    const { bytes, font } = load(weight);
    const data: StrokeFontData = {
      format: "notes-strokefont", version: 1, family: name, weight,
      unitsPerEm: font.unitsPerEm, ascender: font.ascender, descender: font.descender,
      shapingFont: { file: `${file(weight)}.ttf`, sha256: createHash("sha256").update(bytes).digest("hex") },
      glyphs: {},
    };
    for (const [glyph, id] of glyphs(font)) {
      const strokes = traced.get(glyph);
      if (!strokes?.length) continue;
      let fitted = weight === REFERENCE ? strokes : fit(strokes, inner(reference, referenceIds.get(glyph)!, referenceStem), inner(font, id, stemOf(ratio)), referenceStem);
      // Where the cuts differ more than that (accents, mostly), trace this cut itself.
      if (weight !== REFERENCE && !fixes[name]?.[glyph] && coverage(font.outline(id), fitted, stemOf(ratio)).inside < 0.93) fitted = traceOutline(font.outline(id), stemOf(ratio));
      data.glyphs[id] = { advance: font.glyphAdvance(id), strokes: fitted.map((points) => ({ points })) };
    }
    writeFileSync(new URL(`assets/strokes/${file(weight)}.json`, root), JSON.stringify(data) + "\n");
    console.log(`${file(weight)}: ${Object.keys(data.glyphs).length} glyphs`);
  }
}
