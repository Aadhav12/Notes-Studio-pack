import { describe, expect, it } from "vitest";
import { stateAt, toScene } from "../src/evaluate.ts";
import { video } from "./helpers.ts";

const nodes = (movie: ReturnType<typeof video>, value: string) => Object.values(movie.nodes).find((n) => n.text?.value === value)!;

const two = `import { scene, video, text, wait } from "@notes/studio";
const a = scene("A", function* (s) { yield* s.add(text("first")).write(1); });
const b = scene("B", function* (s) { yield* s.add(text("second")).write(1); });`;

describe("a video of several scenes", () => {
  it("plays them in order and clears the page between them", () => {
    const movie = video(`${two}\nexport default video("Both", [a, b]);`);
    expect(movie.scenes).toEqual([{ name: "A", start: 0, end: 1.5 }, { name: "B", start: 1.5, end: 2.5 }]);
    const first = nodes(movie, "first").id;
    expect(stateAt(movie, 1)[first]).toMatchObject({ visible: true, opacity: 1 });
    expect(stateAt(movie, 1.25)[first]!.opacity).toBeCloseTo(0.5);
    expect(stateAt(movie, 2)[first]!.visible).toBe(false);
    expect(stateAt(movie, 1)[nodes(movie, "second").id]!.visible).toBe(false);
  });

  it("can cut straight over, or keep a scene on screen", () => {
    const cut = video(`${two}\nexport default video("Both", [a, b], { between: 0 });`);
    expect(cut.duration).toBe(2);
    expect(stateAt(cut, 1)[nodes(cut, "first").id]!.visible).toBe(false);
    const kept = video(`${two.replace('(text("first")).write(1); });', '(text("first")).write(1); }, { keep: true });')}\nexport default video("Both", [a, b]);`);
    expect(stateAt(kept, 2)[nodes(kept, "first").id]).toMatchObject({ visible: true, opacity: 1 });
  });

  it("counts a scene's beats from its own start", () => {
    const movie = video(`import { scene, video, text, beat, wait } from "@notes/studio";
      const a = scene("A", function* (s) { yield* wait(2); });
      const b = scene("B", function* (s) { yield* beat("go"); yield* s.add(text("late")).write(1); }, { beats: { go: 1 } });
      export default video("Both", [a, b], { between: 0 });`);
    expect(nodes(movie, "late").born).toBe(2 + 1); // the scene starts at 2
    expect(movie.duration).toBe(4);
  });

  it("takes scenes and drawings from files", () => {
    const movie = video(`import { video } from "@notes/studio";
      import intro from "./scenes/intro";
      export default video("From files", [intro]);`, {}, null, {
      "scenes/intro": `import { scene } from "@notes/studio";
        import badge from "../drawings/badge";
        export default scene("Intro", function* (s) { yield* s.add(badge({ at: [100, 100] })).enter(1); });`,
      "drawings/badge": `import { drawing, circle } from "@notes/studio";
        export default drawing(() => circle([500, 500], 50, { color: "primary", fill: "tint" }));`,
    });
    const ring = Object.values(movie.nodes).find((n) => n.strokes)!;
    expect(ring).toMatchObject({ color: "ink", fill: "tint" });
  });
});

describe("a drawing", () => {
  const made = `import { scene, drawing, rect, text } from "@notes/studio";
    const box = drawing(() => [rect(300, 400, 200, 100), text("in", { at: [320, 420], name: "word" })]);`;

  /** Where a point written inside the drawing ends up on the page. */
  const placed = (options: string, extra = "") => {
    const movie = video(`import { scene, drawing, rect, circle } from "@notes/studio";
      const d = drawing(() => [circle([0, 0], 100)${extra}]);
      export default scene("D", function* (s) { yield* s.add(d(${options})).enter(1); });`);
    return toScene(movie, stateAt(movie, 1), movie.nodes[movie.roots[0]!]!, [0, 0]);
  };

  it("puts its [0, 0] where at says, however it is sized or turned", () => {
    for (const options of ["{ at: [300, 200] }", "{ at: [300, 200], scale: 2 }", "{ at: [300, 200], rotation: 40, scale: 0.5 }"]) {
      const [x, y] = placed(options);
      expect(x).toBeCloseTo(300);
      expect(y).toBeCloseTo(200);
    }
  });

  it("does not shift when something is added beside it", () => {
    const extra = ", rect(-600, -400, 100, 100)";
    for (const options of ["{ at: [300, 200] }", "{ at: [300, 200], scale: 2, rotation: 90 }"]) {
      expect(placed(options, extra)[0]).toBeCloseTo(300);
      expect(placed(options, extra)[1]).toBeCloseTo(200);
    }
  });

  it("is as wide as asked for", () => {
    const movie = video(`${made}
      export default scene("D", function* (s) { yield* s.add(box({ width: 400 })).enter(1); });`);
    const { scale, bounds } = movie.nodes[movie.roots[0]!]!;
    expect(bounds.w * scale).toBeCloseTo(400);
  });

  it("names the parts it has when asked for one it does not", () => {
    expect(() => video(`${made}\nexport default scene("D", function* (s) { s.add(box()).part("nope"); });`)).toThrow(/"word"/);
  });

  it("is shown exactly as written from its own file, with its size", () => {
    const movie = video(`import { drawing, circle } from "@notes/studio";
      export default drawing(() => circle([200, 200], 50), { size: [600, 400] });`);
    const [x, y] = toScene(movie, stateAt(movie, 1), movie.nodes[movie.roots[0]!]!, [200, 200]);
    expect([x, y]).toEqual([200, 200]);
    expect(movie.drawing).toEqual({ size: [600, 400] });
  });

  it("scales by its size, not by what is in it", () => {
    const movie = video(`import { scene, drawing, circle } from "@notes/studio";
      const d = drawing(() => circle([100, 100], 50), { size: [400, 400] });
      export default scene("D", function* (s) { yield* s.add(d({ width: 200 })).enter(1); });`);
    expect(movie.nodes[movie.roots[0]!]!.scale).toBeCloseTo(0.5);
  });
});

describe("a drawing kept in assets", () => {
  const source = `import { drawing, circle, text } from "@notes/studio";
    export default drawing((o: { word?: string }) => [circle([0, 0], 100), text(o.word ?? "cell", { at: [-40, -20], name: "word" })]);`;
  const cell = { id: "cell", name: "cell", kind: "drawing" as const, tags: [], width: 200, height: 200, origin: [-100, -100] as [number, number], source, original: "" };

  it("is placed by asset(), with its parts and settings", () => {
    const movie = video(`import { scene, asset, highlight } from "@notes/studio";
      export default scene("S", function* (s) {
        const a = s.add(asset("cell", { at: [300, 200], word: "plant" }));
        yield* a.draw(1);
        yield* s.add(highlight(a.part("word"))).write();
      });`, { cell });
    const root = movie.nodes[movie.roots[0]!]!;
    const [x, y] = toScene(movie, stateAt(movie, 1), root, [0, 0]);
    expect([Math.round(x), Math.round(y)]).toEqual([300, 200]);
    expect(nodes(movie, "plant")).toBeDefined();
    expect(movie.drawing).toBeUndefined();
  });

  it("says so when the script is not a drawing any more", () => {
    expect(() => video(`import { scene, asset } from "@notes/studio";
      export default scene("S", function* (s) { s.add(asset("cell")); });`, { cell: { ...cell, source: "export default 1;" } })).toThrow(/cannot be read/);
  });
});

describe("a label arrow", () => {
  const at = (props: string) => video(`import { scene } from "@notes/studio";
    import { labelArrow } from "@notes/components";
    export default scene("S", function* (s) { yield* s.add(labelArrow(${props})).enter(1); });`);

  it("ends its straight line at the point, even left of and above the label", () => {
    const movie = at('{ text: "a", at: [500, 500], point: [-100, 120] }');
    const pointer = Object.values(movie.nodes).find((n) => n.strokes)!;
    const [from, to] = pointer.strokes![0]!;
    expect(pointer.strokes![0]).toHaveLength(2);
    expect(to).toEqual([-100, 120]);
    expect(from![0]).toBeLessThan(500);
  });

  it("refuses a point underneath the label", () => {
    expect(() => at('{ text: "a long label", at: [500, 500], point: [520, 520] }')).toThrow(/under the label/);
  });
});

describe("speed", () => {
  const timed = (body: string, options = "") => video(`import { scene, text, wait, speed, all, stagger } from "@notes/studio";
    export default scene("S", function* (s) { const a = s.add(text("a")), b = s.add(text("b")); ${body} }${options});`).duration;

  it("makes anything take proportionally less time", () => {
    expect(timed("yield* a.write(4).speed(2);")).toBe(2);
    expect(timed("yield* a.write(4).speed(0.5);")).toBe(8);
    expect(timed("yield* stagger(2, a.write(2), b.write(2)).speed(2);")).toBe(2);
    expect(timed("yield* speed(2, a.write(2), wait(2));")).toBe(2);
    expect(timed("yield* a.write().speed(2);")).toBeCloseTo(timed("yield* a.write();") / 2);
  });

  it("applies to a whole scene, waits included, and multiplies", () => {
    expect(timed("yield* a.write(4).speed(2); yield* wait(2);", ", { speed: 2 }")).toBe(2);
    expect(() => timed("yield* a.write(1).speed(0);")).toThrow(/speed/);
  });
});
