// The stroke-font file format (SPEC 9.2): one JSON file per font and weight.

export interface GlyphStroke {
  /** Centre-line points in font units, y up, in drawing order. */
  points: [number, number][];
  /** Optional tablet timing, one value per point, in seconds from the glyph's start. */
  t?: number[];
}

export interface StrokeGlyph {
  advance: number;
  strokes: GlyphStroke[];
  anchors?: Record<string, [number, number]>;
  alternates?: number[];
  italicCorrection?: number;
  height?: number;
  depth?: number;
}

export interface StrokeFontData {
  format: "notes-strokefont";
  version: 1;
  family: string;
  weight: number;
  unitsPerEm: number;
  ascender: number;
  descender: number;
  /**
   * The font file that was used to shape text when the glyphs were keyed.
   * Glyph ids are only meaningful for that exact file.
   */
  shapingFont: { file: string; sha256: string };
  /** Keyed by HarfBuzz glyph id. */
  glyphs: Record<string, StrokeGlyph>;
  kerning?: Record<string, number>;
}

/** Checks untrusted JSON and returns it typed. Throws with the first problem found. */
export function parseStrokeFont(value: unknown): StrokeFontData {
  const fail = (why: string): never => {
    throw new Error(`Invalid stroke font: ${why}`);
  };
  const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
  const isPair = (v: unknown) => Array.isArray(v) && v.length === 2 && v.every(isNumber);
  if (!value || typeof value !== "object") fail("not an object");
  const f = value as Partial<StrokeFontData>;
  if (f.format !== "notes-strokefont" || f.version !== 1) fail("unknown format or version");
  if (typeof f.family !== "string") fail("family missing");
  for (const key of ["weight", "unitsPerEm", "ascender", "descender"] as const) if (!isNumber(f[key])) fail(`${key} must be a number`);
  if (typeof f.shapingFont?.file !== "string" || typeof f.shapingFont.sha256 !== "string") fail("shapingFont missing");
  if (!f.glyphs || typeof f.glyphs !== "object") fail("glyphs missing");
  for (const [id, glyph] of Object.entries(f.glyphs!)) {
    if (!/^\d+$/.test(id)) fail(`glyph key "${id}" is not a glyph id`);
    if (!isNumber(glyph?.advance) || !Array.isArray(glyph.strokes)) fail(`glyph ${id} needs advance and strokes`);
    for (const stroke of glyph.strokes) {
      if (!Array.isArray(stroke?.points) || !stroke.points.length || !stroke.points.every(isPair)) fail(`glyph ${id} has a bad stroke`);
      if (stroke.t && (stroke.t.length !== stroke.points.length || !stroke.t.every(isNumber))) fail(`glyph ${id} has bad timing`);
    }
  }
  return f as StrokeFontData;
}
