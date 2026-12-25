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
    expect(glyph.advance).toBeGreaterThan(60);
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

describe("numbers in maths", () => {
  it("keeps every digit, in a line and in eq()", () => {
    expect(written("$12.5$").text!.glyphs[0]!.math).toHaveLength(4);
    const movie = video(`import { scene, eq } from "@notes/studio";
export default scene("t", function* (s) { yield* s.add(eq("100")).write(); });`);
    const xs = Object.values(movie.nodes).filter((n) => n.kind === "path").map((n) => n.bounds.x);
    expect(xs).toHaveLength(3);
    expect(xs[2]! - xs[1]!).toBeGreaterThan(10);
  });
});
