import { describe, expect, it } from "vitest";
import { library } from "../../../packages/components/src/index.ts";
import { componentSource, stateAt, type Movie } from "../../../packages/engine/src/index.ts";
import { execute, type ScriptModule } from "../../../packages/engine/src/execute.ts";
import { compile, compilePlain } from "../../../packages/engine/src/compile.ts";
import * as components from "../../../packages/components/src/index.ts";
import { fonts, video } from "../../../packages/engine/test/helpers.ts";
import { freeSpot, insertComponent } from "../src/library/insert.ts";
import { builderItems } from "../src/library/builders.ts";
import { sample } from "../src/editor/sample.ts";

const module = (code: string) => new Function("require", "exports", "Math", "Date", "__at", code) as ScriptModule;

describe("putting a component in a script", () => {
  it("gives a script that runs, for every component", () => {
    for (const entry of library) {
      const { source } = insertComponent(sample, 1, { ...entry, from: "@notes/components" });
      expect(() => video(source), entry.name).not.toThrow();
    }
  });

  it("gives a script that runs, for every builder, twice over", () => {
    for (const item of builderItems) {
      const once = insertComponent(sample, 1, item);
      expect(() => video(insertComponent(once.source, once.line, item).source), item.name).not.toThrow();
    }
  });

  it("finds room clear of what is there", () => {
    const first = { x: 160, y: 100, w: 600, h: 300 };
    const [x, y] = freeSpot([first], { w: 600, h: 300 });
    expect(x >= 790 || y >= 430).toBe(true);
    expect(freeSpot([], { w: 100, h: 100 })).toEqual([160, 100]);
  });

  it("numbers repeats and keeps one import", () => {
    const item = { ...library[0]!, from: "@notes/components" };
    const once = insertComponent(sample, 1, item);
    const twice = insertComponent(once.source, once.line, item);
    expect(twice.source).toContain(`const ${item.name}2 = `);
    expect(twice.source.match(/from "@notes\/components"/g)!.length).toBe(1);
    expect(twice.source.split("\n")[twice.line - 1]).toContain(`${item.name}2.enter()`);
  });

  it("waits for the end of a statement over several lines", () => {
    const script = `import { scene, text } from "@notes/studio";
export default scene("x", function* (s) {
  const a = s.add(text("(", {
    size: 40,
  }));
  yield* a.write();
});`;
    const { source } = insertComponent(script, 3, { name: "divider", from: "@notes/components", example: "{}" });
    expect(source.indexOf("divider1")).toBeGreaterThan(source.indexOf("}));"));
    expect(video(source).warnings).toEqual([]);
  });
});

describe("saving objects as a component", () => {
  const scene = `import { scene, text, highlight, circle } from "@notes/studio";
import { callout, barChart } from "@notes/components";
export default scene("x", function* (s) {
  const a = s.add(callout({ title: "Remember", text: "Four ==different== groups", at: [200, 200] }));
  const b = s.add(barChart({ data: [{ label: "R", value: 2 }], highlight: 0, at: [200, 500] }));
  const c = s.add(text("A note that wraps onto two lines", { width: 300, at: [900, 200] }));
  s.add(highlight(c, { words: "note" }));
  s.add(circle([1000, 600], 40, { fill: "tint" }));
  yield* a.enter();
});`;
  const original = video(scene);
  const source = componentSource("mine", original, stateAt(original, original.duration), original.roots);

  const use = (call: string): Movie => {
    const compiled = compile(`import { scene } from "@notes/studio";
import { mine } from "./components/mine";
export default scene("y", function* (s) {
  const m = s.add(${call});
  yield* m.enter();
});`);
    return execute(module(compiled.code), compiled.locs, fonts, { "@notes/components": components }, { mine: module(compilePlain(source).code) });
  };

  it("draws the same things in the same places", () => {
    const made = use("mine({ at: [200, 200] })");
    const words = (m: Movie) => Object.values(m.nodes).filter((n) => n.text).map((n) => n.text!.value).sort();
    expect(words(made)).toEqual(words(original));
    const leaves = (m: Movie) => Object.values(m.nodes).filter((n) => !n.children.length).length;
    // The highlight's text and its swipe are separate leaves in the saved copy.
    expect(leaves(made)).toBeGreaterThanOrEqual(leaves(original));
    const root = made.nodes[made.roots[0]!]!;
    expect([root.x, root.y]).toEqual([200, 200]);
    expect(Math.abs(root.bounds.x)).toBeLessThan(12);
    expect(made.warnings).toEqual([]);
  });

  it("lets its text be changed", () => {
    const made = use('mine({ text1: "Changed" })');
    expect(Object.values(made.nodes).some((n) => n.text?.value === "Changed")).toBe(true);
  });
});
