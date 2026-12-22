// The generated stroke fonts in assets/strokes must match the outline fonts they came from.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { coverage, createFont, cuts, familyNames, parseStrokeFont, stemOf, type FontFamily } from "../src/index.ts";

const all = (Object.keys(cuts) as FontFamily[]).flatMap((family) => cuts[family].map((c) => ({ family, ...c })));

describe.each(all)("$family $weight strokes", ({ family, weight, ratio }) => {
  const file = `${familyNames[family].replace(" ", "")}-${weight}`;
  const bytes = readFileSync(new URL(`../../../assets/fonts/${file}.ttf`, import.meta.url));
  const data = parseStrokeFont(JSON.parse(readFileSync(new URL(`../../../assets/strokes/${file}.json`, import.meta.url), "utf8")));
  const font = createFont(bytes, familyNames[family], weight, data);

  it("was made from this font file (run `npm run trace` if not)", () => {
    expect(data.shapingFont.sha256).toBe(createHash("sha256").update(bytes).digest("hex"));
  });

  it("covers every character that leaves ink", () => {
    const text = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,;:!?'\"()[]-+=/%&*";
    const missing = [...text].filter((ch) => font.shape(ch).glyphs.some((g) => font.outline(g.id) && !font.strokes(g.id)?.length));
    expect(missing).toEqual([]);
  });

  it("keeps the pen inside the letter and reaches all of it", () => {
    const stem = stemOf(ratio);
    const poor: string[] = [];
    for (const key of Object.keys(data.glyphs)) {
      const id = Number(key);
      const { inside, reached } = coverage(font.outline(id), data.glyphs[key]!.strokes.map((s) => s.points), stem);
      if (inside < 0.9 || reached < 0.9) poor.push(`${font.glyphName(id)} inside ${inside.toFixed(2)} reached ${reached.toFixed(2)}`);
    }
    expect(poor).toEqual([]);
  });
});
