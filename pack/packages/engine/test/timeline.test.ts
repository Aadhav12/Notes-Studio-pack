import { describe, expect, it } from "vitest";
import { hitTest, lineForNode, momentForLine, stateAt } from "../src/index.ts";
import { video } from "./helpers.ts";

const script = `import { scene, title, text, rect, all, stagger, wait, beat } from "@notes/studio";

export default scene("Test", function* (s) {
  const t = s.add(title("Mirror molecules", { at: [160, 140] }));
  yield* t.write(1.2);

  const a = s.add(rect(100, 400, 200, 100));
  yield* all(
    a.write(2),
    t.moveTo([200, 140], 1),
  );
  yield* wait(0.5);
  yield* beat("chiral");
  yield* label(s, "butan-2-ol");
  yield* a.fadeOut(1);
}, { beats: { chiral: 6 } });

function* label(s, words) {
  const l = s.add(text(words, { at: [100, 600] }));
  yield* l.write(1);
}
`;

describe("timeline", () => {
  const movie = video(script);
  const byName = (name: string) => Object.values(movie.nodes).find((n) => n.name === name)!;

  it("schedules in sequence, in parallel and against beats", () => {
    expect(movie.duration).toBeCloseTo(8);
    expect(movie.warnings).toEqual([]);
    const starts = movie.entries.map((e) => [e.effect, e.start]);
    expect(starts).toContainEqual(["move", 1.2]);
    expect(starts).toContainEqual(["write", 6]);
    expect(starts).toContainEqual(["fade out", 7]);
  });

  it("evaluates any moment without replaying", () => {
    const rectId = byName("rect").id, titleId = byName("title").id;
    expect(stateAt(movie, 0)[titleId]!.progress).toBe(0);
    expect(stateAt(movie, 0.6)[titleId]!.progress).toBeCloseTo(0.5);
    expect(stateAt(movie, 0.5)[rectId]!.visible).toBe(false);
    expect(stateAt(movie, 2.2)[rectId]!.progress).toBeCloseTo(0.5);
    expect(stateAt(movie, 1.2)[titleId]!.x).toBeCloseTo(160);
    expect(stateAt(movie, 2.2)[titleId]!.x).toBeCloseTo(200);
    expect(stateAt(movie, 7.5)[rectId]!.opacity).toBeCloseTo(0.5);
    expect(stateAt(movie, 3)).toEqual(stateAt(movie, 3));
  });

  it("links lines to moments", () => {
    expect(momentForLine(movie, 1, "end")).toBeCloseTo(movie.duration);
    expect(momentForLine(movie, 5, "end")).toBeCloseTo(1.2);
    expect(momentForLine(movie, 4, "end")).toBeCloseTo(1.2); // making the title shows its first animation
    expect(momentForLine(movie, 8, "end")).toBeCloseTo(3.2); // the longest of the parallel pair
    expect(momentForLine(movie, 10, "end")).toBeCloseTo(2.2);
    expect(momentForLine(movie, 10, "start")).toBeCloseTo(1.2);
    expect(momentForLine(movie, 14, "end")).toBeCloseTo(7); // the helper call
    expect(momentForLine(movie, 20, "end")).toBeCloseTo(7); // inside the helper
    expect(momentForLine(movie, 6, "end")).toBeCloseTo(1.2); // blank line: the one above
  });

  it("finds the line that made a clicked object", () => {
    const frame = stateAt(movie, 6.5);
    const hit = hitTest(movie, frame, [100, 450]);
    expect(hit?.name).toBe("rect");
    expect(lineForNode(movie, hit!.id)).toBe(7);
    expect(hitTest(movie, frame, [200, 450])).toBeNull(); // inside an unfilled box
  });

  it("keeps the same wobble when lines are added above", () => {
    const moved = video(script.replace("const t =", "const x = 1;\n\n  const t ="));
    const strokes = (m: typeof movie) => Object.values(m.nodes).find((n) => n.name === "rect")!.strokes;
    expect(strokes(moved)).toEqual(strokes(movie));
  });
});

describe("script errors", () => {
  const body = (line: string) => `import { scene, text, loop, wait } from "@notes/studio";
export default scene("x", function* (s) {
  ${line}
});`;

  it("blocks randomness and the clock", () => {
    expect(() => video(body("const n = Math.random();"))).toThrow(/every run/);
    expect(() => video(body("const n = Date.now();"))).toThrow(/every run/);
  });

  it("reports the line", () => {
    try {
      video(body('s.add(text("a"));\n  yield* wait(-1);'));
      expect.unreachable();
    } catch (e) {
      expect((e as { line: number }).line).toBe(4);
    }
  });

  it("stops a runaway loop of animations", () => {
    expect(() => video(body("while (true) yield* wait(0);"))).toThrow(/running away/);
  });
});

describe("speed (SPEC 4.2: well under 100 ms for a 5-minute video)", () => {
  it("builds 5 minutes quickly", () => {
    const source = `import { scene, text, rect, all } from "@notes/studio";
export default scene("Long", function* (s) {
  for (let i = 0; i < 150; i++) {
    const t = s.add(text("Line " + i + ": a carbon with four different groups is a chiral centre.", { at: [100, 100 + (i % 20) * 40] }));
    const r = s.add(rect(1500, 100 + (i % 20) * 40, 200, 30));
    yield* all(t.write(1), r.write(1));
    yield* all(t.fadeOut(1), r.fadeOut(1));
  }
});`;
    video(source); // warm up
    const started = performance.now();
    const movie = video(source);
    const ms = performance.now() - started;
    console.log(`5-minute build: ${ms.toFixed(1)} ms, ${movie.duration} s, ${movie.entries.length} entries`);
    expect(movie.duration).toBeCloseTo(300);
    expect(ms).toBeLessThan(100);
  });
});
