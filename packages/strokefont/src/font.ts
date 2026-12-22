// The only file that talks to HarfBuzz (SPEC 3: wrap each library).
import * as hb from "harfbuzzjs";
import type { GlyphStroke, StrokeFontData } from "./format.ts";
import { familyNames, pickCut, type FontFamily } from "./cuts.ts";

export interface ShapedGlyph {
  id: number;
  /** Pen position of the glyph origin, in font units from the start of the run. */
  x: number;
  y: number;
  advance: number;
  /** Index of the first character this glyph came from. */
  cluster: number;
}

export interface Font {
  family: string;
  weight: number;
  unitsPerEm: number;
  ascender: number;
  descender: number;
  shape(text: string): { glyphs: ShapedGlyph[]; advance: number };
  /** The glyph's name in the font, stable across cuts of a family. */
  glyphName(id: number): string;
  glyphAdvance(id: number): number;
  /** SVG path of the outline in font units, y up. */
  outline(id: number): string;
  /** Pen paths, once a stroke font has been attached. */
  strokes(id: number): GlyphStroke[] | undefined;
}

export function createFont(bytes: ArrayBuffer | Uint8Array, family: string, weight: number, strokeData?: StrokeFontData): Font {
  const face = new hb.Face(new hb.Blob(bytes));
  const font = new hb.Font(face);
  const extents = font.hExtents();
  const outlines = new Map<number, string>();
  if (strokeData && strokeData.unitsPerEm !== face.upem) throw new Error("Stroke font unitsPerEm does not match its shaping font");

  return {
    family,
    weight,
    unitsPerEm: face.upem,
    ascender: extents.ascender,
    descender: extents.descender,
    shape(text) {
      const buffer = new hb.Buffer();
      buffer.addText(text);
      buffer.guessSegmentProperties();
      hb.shape(font, buffer);
      const infos = buffer.getGlyphInfos(), positions = buffer.getGlyphPositions();
      let pen = 0;
      const glyphs = infos.map((info, i) => {
        const p = positions[i]!;
        const glyph = { id: info.codepoint, x: pen + p.xOffset, y: p.yOffset, advance: p.xAdvance, cluster: info.cluster };
        pen += p.xAdvance;
        return glyph;
      });
      return { glyphs, advance: pen };
    },
    glyphName: (id) => font.glyphName(id),
    glyphAdvance: (id) => font.glyphHAdvance(id),
    outline(id) {
      let path = outlines.get(id);
      if (path === undefined) outlines.set(id, (path = font.glyphToPath(id)));
      return path;
    },
    strokes: (id) => strokeData?.glyphs[id]?.strokes,
  };
}

/** Every loaded cut. Scripts and the renderer ask by family and size, never by weight. */
export class FontLibrary {
  private fonts = new Map<string, Font>();

  add(font: Font): void {
    this.fonts.set(`${font.family} ${font.weight}`, font);
  }

  get(family: FontFamily, weight: number): Font {
    const font = this.fonts.get(`${familyNames[family]} ${weight}`);
    if (!font) throw new Error(`Font not loaded: ${familyNames[family]} ${weight}`);
    return font;
  }

  forSize(family: FontFamily, size: number, bodySize: number): Font {
    return this.get(family, pickCut(family, size, bodySize));
  }

  /** Width of `text` in the same units as `size`. */
  measure(text: string, family: FontFamily, size: number, bodySize: number): number {
    const font = this.forSize(family, size, bodySize);
    return (font.shape(family === "caps" ? text.toUpperCase() : text).advance * size) / font.unitsPerEm;
  }
}
