import { describe, expect, it } from "vitest";
import { shapePath, stateAt, textPath, timed, written, type Movie, type NodeData } from "../src/index.ts";
import { fonts, video } from "./helpers.ts";

const script = (body: string) => `import { scene, text, rect, group, highlight, around } from "@notes/studio";
export default scene("x", function* (s) {
${body}
});`;
const named = (movie: Movie, name: string): NodeData => Object.values(movie.nodes).find((n) => n.name === name)!;
const pathOf = (n: NodeData) => textPath(n.text!, (weight) => fonts.get(n.text!.family, weight), n.seed);
const length = (strokes: [number, number][][]) => strokes.reduce((sum, s) => sum + s.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - s[i]![0], p[1] - s[i]![1]), 0), 0);

describe("the pen", () => {
  const movie = video(script(`const t = s.add(text("chiral centre", { at: [100, 100] })); yield* t.write();`));
  const node = named(movie, "text");

  it("takes a natural time when none is given", () => {
    expect(movie.duration).toBeCloseTo(timed(pathOf(node)).total);
    expect(movie.duration).toBeGreaterThan(0.5);
    expect(movie.duration).toBeLessThan(3);
  });

  it("writes stroke by stroke, never taking ink away", () => {
    const path = timed(pathOf(node));
    let before = 0;
    for (let p = 0; p <= 1.0001; p += 0.05) {
      const now = length(written(path, p));
      expect(now).toBeGreaterThanOrEqual(before - 1e-9);
      before = now;
    }
    expect(before).toBeCloseTo(length(path.path.strokes));
  });

  it("pauses between words for longer than between letters", () => {
    const { pauses } = pathOf(node);
    expect(Math.max(...pauses)).toBeGreaterThan(0.1);
    expect(pauses.filter((p) => p > 0.1).length).toBe(1);
  });

  it("slows down on curves", () => {
    const straight = timed(shapePath([[[0, 0], [50, 0], [100, 0]]])).total;
    const bent = timed(shapePath([[[0, 0], [50, 0], [50, 50]]])).total;
    expect(bent).toBeGreaterThan(straight);
  });

  it("wobbles the same way every time", () => {
    expect(pathOf(node)).toEqual(pathOf(node));
  });

  it("draws a group part by part, and erases it in reverse", () => {
    const g = video(script(`const g = s.add(group([rect(0, 0, 100, 100), rect(200, 0, 100, 100)])); yield* g.write(2); yield* g.erase(2);`));
    const [a, b] = Object.values(g.nodes).filter((n) => n.name === "rect") as [NodeData, NodeData];
    expect(stateAt(g, 0.5)[b.id]!.progress).toBe(0);
    expect(stateAt(g, 0.5)[a.id]!.progress).toBeGreaterThan(0.3);
    expect(stateAt(g, 2.5)[a.id]!.progress).toBe(1);
    expect(stateAt(g, 2.5)[b.id]!.progress).toBeLessThan(1);
  });
});

describe("highlights and rings", () => {
  const source = `const t = s.add(text("A carbon with four different groups is a chiral centre.", { at: [100, 100], width: 500 }));
const h = s.add(highlight(t, { words: "chiral centre", pen: "yellow" }));
const c = s.add(around(t, "box"));
yield* h.write();`;
  const movie = video(script(source));
  const t = named(movie, "text"), h = named(movie, "highlight"), c = named(movie, "box");

  it("belong to what they mark", () => {
    expect(movie.warnings).toEqual([]);
    expect(t.children).toEqual([h.id, c.id]);
    expect(h.parent).toBe(t.id);
    expect(h.pen).toBe("yellow");
    expect(movie.roots).toEqual([t.id]);
  });

  it("fit the words, and the whole block", () => {
    expect(h.bounds.w).toBeLessThan(t.bounds.w);
    expect(h.bounds.w).toBeGreaterThan(100);
    expect(c.bounds.h).toBeGreaterThan(h.bounds.h);
  });

  it("explain mistakes", () => {
    expect(() => video(script(`const t = s.add(text("abc")); s.add(highlight(t, { words: "zebra" }));`))).toThrow(/not in this text/);
    expect(video(script(`const t = text("abc"); s.add(highlight(t));`)).warnings[0]).toMatch(/never added/);
  });
});
