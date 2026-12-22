import { describe, expect, it } from "vitest";
import { lineForNode, sceneBounds, stateAt, type Movie, type NodeData } from "../../engine/src/index.ts";
import { video } from "../../engine/test/helpers.ts";

const script = (make: string, extra = "") => `import { scene } from "@notes/studio";
import { sectionTitle, callout, stepList, barChart, tetraCentre } from "@notes/components";
export default scene("x", function* (s) {
  const c = s.add(${make});
  yield* c.enter();
${extra}
});`;

const cases = {
  sectionTitle: 'sectionTitle({ text: "Mirror molecules", note: "a note", at: [100, 100] })',
  callout: 'callout({ title: "Remember", text: "A ==chiral== [[centre]] in C~2~H~5~", at: [100, 100] })',
  stepList: 'stepList({ steps: ["one", { text: "two", detail: "more" }], at: [100, 100] })',
  barChart: 'barChart({ title: "t", data: [{ label: "a", value: 3 }, { label: "b", value: 0 }], highlight: 0, at: [100, 100] })',
  barChartFlat: 'barChart({ horizontal: true, data: [{ label: "alpha", value: 3 }, { label: "b", value: 9 }], at: [100, 100] })',
  tetraCentre: 'tetraCentre({ top: "OH", left: "CH~3~", back: "H", front: "C~2~H~5~", tint: true, caption: "butan-2-ol", at: [100, 100] })',
};

const root = (movie: Movie): NodeData => movie.nodes[movie.roots[0]!]!;

describe.each(Object.entries(cases))("%s", (_, make) => {
  const movie = video(script(make, "  yield* c.exit();"));

  it("builds, stays on the page and takes a sensible time to draw", () => {
    expect(movie.warnings).toEqual([]);
    const b = sceneBounds(movie, stateAt(movie, movie.duration), root(movie));
    expect(b.x).toBeGreaterThanOrEqual(60);
    expect(b.y).toBeGreaterThanOrEqual(60);
    expect(b.x + b.w).toBeLessThan(1920);
    expect(b.y + b.h).toBeLessThan(1080);
    expect(movie.duration).toBeGreaterThan(1);
    expect(movie.duration).toBeLessThan(25);
  });

  it("starts empty, ends drawn, then leaves", () => {
    const leaves = Object.values(movie.nodes).filter((n) => !n.children.length);
    const start = stateAt(movie, 0), drawn = stateAt(movie, movie.duration - 0.5), end = stateAt(movie, movie.duration);
    for (const n of leaves) {
      expect(start[n.id]!.progress, n.name).toBe(0);
      expect(drawn[n.id]!.progress, n.name).toBeCloseTo(1);
    }
    expect(end[root(movie).id]!.opacity).toBe(0);
  });

  it("jumps from any of its parts to the line that made it", () => {
    for (const id of Object.keys(movie.nodes)) expect(lineForNode(movie, id)).toBe(4);
  });
});

describe("accents", () => {
  it("are set on the component, for its parts to inherit", () => {
    const movie = video(script('callout({ title: "a", text: "b", accent: "green" })'));
    expect(root(movie).pen).toBe("green");
  });
});
