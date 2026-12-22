import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createFont, cuts, FontLibrary, familyNames, parseStrokeFont, pickCut, type FontFamily, type StrokeFontData } from "../src/index.ts";

const bytes = (name: string) => readFileSync(new URL(`../../../assets/fonts/${name}.ttf`, import.meta.url));

describe("cuts", () => {
  it("picks the cut from the SPEC table", () => {
    for (const [family, list] of Object.entries(cuts))
      for (const c of list) expect(pickCut(family as FontFamily, c.ratio * 38, 38)).toBe(c.weight);
  });
});

describe("outline fonts", () => {
  const library = new FontLibrary();
  for (const [family, list] of Object.entries(cuts))
    for (const { weight } of list) {
      const name = familyNames[family as FontFamily];
      library.add(createFont(bytes(`${name.replace(" ", "")}-${weight}`), name, weight));
    }

  it("shapes text and returns outlines", () => {
    const font = library.get("hand", 400);
    const { glyphs, advance } = font.shape("Hello");
    expect(glyphs).toHaveLength(5);
    expect(advance).toBeGreaterThan(1000);
    expect(font.outline(glyphs[0]!.id)).toMatch(/^M/);
    expect(font.strokes(glyphs[0]!.id)).toBeUndefined();
  });

  it("rotates letter variants", () => {
    const [a, b] = library.get("hand", 400).shape("aa").glyphs;
    expect(a!.id).not.toBe(b!.id);
  });

  it("measures in the units of the size", () => {
    expect(library.measure("word", "hand", 76, 38)).toBeGreaterThan(library.measure("word", "hand", 38, 38) * 1.5);
  });
});

describe("stroke fonts", () => {
  const data: StrokeFontData = {
    format: "notes-strokefont", version: 1, family: "Notes Hand", weight: 400,
    unitsPerEm: 1000, ascender: 950, descender: -330,
    shapingFont: { file: "NotesHand-400.ttf", sha256: "test" },
    glyphs: {},
  };

  it("drop in by glyph id without other changes", () => {
    const outline = createFont(bytes("NotesHand-400"), "Notes Hand", 400);
    const id = outline.shape("l").glyphs[0]!.id;
    const withStrokes = createFont(bytes("NotesHand-400"), "Notes Hand", 400,
      parseStrokeFont({ ...data, glyphs: { [id]: { advance: 200, strokes: [{ points: [[50, 700], [60, 0]] }] } } }));
    expect(withStrokes.strokes(id)![0]!.points).toHaveLength(2);
  });

  it("rejects bad data", () => {
    expect(() => parseStrokeFont({ ...data, version: 2 })).toThrow(/version/);
    expect(() => parseStrokeFont({ ...data, glyphs: { a: {} } })).toThrow(/glyph id/);
    expect(() => parseStrokeFont({ ...data, glyphs: { 4: { advance: 1, strokes: [{ points: [[0]] }] } } })).toThrow(/bad stroke/);
  });
});
