import { describe, expect, it } from "vitest";
import { parseRich, MATH } from "../src/rich.ts";
import { textPath } from "../src/write.ts";
import { fonts, video } from "./helpers.ts";

const written = (source: string) => {
  const movie = video(`import { scene, text } from "@notes/studio";
export default scene("t", function* (s) { yield* s.add(text(String.raw\`${source}\`, { size: 60 })).write(); });`);
  return Object.values(movie.nodes)[0]!;
};

describe("maths in text", () => {
  it("is one unbreakable character, and its marks are not the text's", () => {
    const { text, styles } = parseRich(String.raw`==so $x^2 = y_1$== here`);
    expect(text).toBe(`so ${MATH} here`);
    expect(styles[3]).toEqual({ mark: true, math: "x^2 = y_1" });
  });

  it("leaves money and escaped dollars alone", () => {
    for (const source of ["it costs $5 or $10", "$5-$10", "a $ sign $ here"]) expect(parseRich(source).text).toBe(source);
    expect(parseRich(String.raw`\$x$`).text).toBe("$x$");
  });

  it("is laid out in the line and written by the pen", () => {
    const node = written(String.raw`Energy $E = mc^2$ here`);
    const glyph = node.text!.glyphs.find((g) => g.math)!;
    expect(glyph.advance).toBeGreaterThan(100);
    const path = textPath(node.text!, (weight) => fonts.get(node.text!.family, weight), node.seed);
    expect(path.fills!.filter(Boolean)).toHaveLength(glyph.math!.length);
  });

  it("makes a line taller for a tall fraction", () => {
    expect(written(String.raw`a $\frac{\frac{1}{2}}{\frac{3}{4}}$ b`).bounds.h).toBeGreaterThan(written("a b").bounds.h);
  });

  it("says when the LaTeX cannot be read", () => {
    expect(() => written(String.raw`$\nope$`)).toThrow(/text\(\) could not read/);
  });
});
