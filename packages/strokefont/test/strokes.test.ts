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
      // Solid or tiny marks (bullet, trade mark, raised and lowered minus) are a little bigger than a thin pen fills.
      const enough = /u(2022|2122|207B|208B)$/.test(font.glyphName(id)) ? 0.85 : 0.9;
      if (inside < 0.9 || reached < enough) poor.push(`${font.glyphName(id)} inside ${inside.toFixed(2)} reached ${reached.toFixed(2)}`);
    }
    expect(poor).toEqual([]);
  }, 30_000);
});

describe("how particular letters are written", () => {
  const load = (family: FontFamily, weight: number) => {
    const file = `${familyNames[family].replace(" ", "")}-${weight}`;
    const data = parseStrokeFont(JSON.parse(readFileSync(new URL(`../../../assets/strokes/${file}.json`, import.meta.url), "utf8")));
    const font = createFont(readFileSync(new URL(`../../../assets/fonts/${file}.ttf`, import.meta.url)), familyNames[family], weight, data);
    return (ch: string) => font.strokes(font.shape(ch).glyphs[0]!.id)!.map((s) => s.points);
  };

  it.each(all)("$family $weight writes P, D and B as a stem and then the bowls", ({ family, weight }) => {
    const strokes = load(family, weight);
    for (const ch of "PDB") {
      const [stem, bowl, ...rest] = strokes(ch);
      expect(rest, ch).toEqual([]);
      expect(stem![0]![1], `${ch} stem goes down`).toBeGreaterThan(stem![stem!.length - 1]![1]);
      expect(bowl![1]![0], `${ch} bowl goes right`).toBeGreaterThan(bowl![0]![0]);
    }
  });

  it.each(cuts.hand)("hand $weight starts g, q, a and ä at the top right, going left", ({ weight }) => {
    const strokes = load("hand", weight);
    for (const ch of "gqaä") {
      const body = strokes(ch)[0]!;
      const [x, y] = body[0]!;
      expect(body[1]![0], ch).toBeLessThan(x);
      expect(x, ch).toBeGreaterThan(Math.min(...body.map((p) => p[0])) + (Math.max(...body.map((p) => p[0])) - Math.min(...body.map((p) => p[0]))) * 0.5);
      expect(y, ch).toBeGreaterThan(Math.min(...body.map((p) => p[1])) + (Math.max(...body.map((p) => p[1])) - Math.min(...body.map((p) => p[1]))) * 0.5);
    }
  });
});
