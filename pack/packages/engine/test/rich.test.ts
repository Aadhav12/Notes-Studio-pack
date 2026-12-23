import { describe, expect, it } from "vitest";
import { parseRich, textPath, type NodeData } from "../src/index.ts";
import { fonts, video } from "./helpers.ts";

const node = (body: string): NodeData =>
  Object.values(video(`import { scene, text } from "@notes/studio";
export default scene("x", function* (s) { s.add(text(${JSON.stringify(body)}, { width: 600 })); });`).nodes)[0]!;

describe("marked-up text", () => {
  it("takes the marks out and styles what they held", () => {
    const { text, styles } = parseRich("a [[chiral]] ==C~2~== x^2^");
    expect(text).toBe("a chiral C2 x2");
    expect(styles[2]).toEqual({ ink: true });
    expect(styles[9]).toEqual({ mark: true });
    expect(styles[10]).toEqual({ mark: true, script: "sub" });
    expect(styles[13]).toEqual({ script: "sup" });
  });

  it("leaves a lone or escaped mark as it is", () => {
    for (const plain of ["about ~5 cm", "a == b", "[[open", "2^10"]) expect(parseRich(plain).text).toBe(plain);
    expect(parseRich("\\~5~ and \\[[x]]").text).toBe("~5~ and [[x]]");
  });

  it("lowers, shrinks, colours and highlights the right letters", () => {
    const n = node("CH~3~ is [[here]] and ==there==");
    const glyphs = n.text!.glyphs;
    const [h, three] = [glyphs[1]!, glyphs[2]!];
    expect(three.size).toBeLessThan(n.text!.size);
    expect(three.y).toBeGreaterThan(h.y);
    expect(glyphs.filter((g) => g.ink).length).toBe(4);
    expect(n.text!.marks.length).toBe(1);
    const path = textPath(n.text!, (w) => fonts.get("hand", w), n.seed);
    expect(path.colors!.filter(Boolean).length).toBeGreaterThanOrEqual(4);
    expect(path.marks![0]!.last).toBeGreaterThan(path.marks![0]!.first);
  });

  it("splits a highlight that wraps onto two lines", () => {
    expect(node("A carbon with ==four different groups is a chiral centre== here.").text!.marks.length).toBe(2);
  });
});
