import { describe, expect, it } from "vitest";
import { paperIds } from "../../tokens/src/index.ts";
import { lineForNode, sceneBounds, stateAt, type Movie, type NodeData } from "../../engine/src/index.ts";
import { video } from "../../engine/test/helpers.ts";
import * as components from "../src/index.ts";

const { library } = components;
const script = (make: string, after: string) => `import { scene } from "@notes/studio";
import { ${library.map((e) => e.name).join(", ")} } from "@notes/components";
export default scene("x", function* (s) {
  const c = s.add(${make});
  yield* c.enter();
${after}
});`;
const root = (movie: Movie): NodeData => movie.nodes[movie.roots[0]!]!;

it("lists every component once", () => {
  const made = Object.keys(components).filter((k) => k !== "library");
  expect(library.map((e) => e.name).sort()).toEqual(made.sort());
  expect(library.length).toBe(33);
});

describe.each(library.map((e) => [e.name, e] as const))("%s", (_, entry) => {
  const make = `${entry.name}(${entry.example.replace(/ }$/, ", at: [100, 100] }")})`;
  const movie = video(script(make, "  yield* c.exit();"));
  const drawn = stateAt(movie, movie.duration - 0.5);

  it("builds, stays on the page and takes a sensible time to draw", () => {
    expect(movie.warnings).toEqual([]);
    const b = sceneBounds(movie, drawn, root(movie));
    expect(b.x).toBeGreaterThanOrEqual(85);
    expect(b.y).toBeGreaterThanOrEqual(85);
    expect(b.x + b.w).toBeLessThan(1920);
    expect(b.y + b.h).toBeLessThan(1080);
    expect(movie.duration).toBeGreaterThan(0.5);
    expect(movie.duration).toBeLessThan(45);
  });

  it("plays each of its animations", () => {
    const acted = video(script(make, entry.actions.map((a) => `  yield* c.${a.call};`).join("\n")));
    expect(entry.actions.length).toBeGreaterThan(0);
    expect(acted.warnings).toEqual([]);
    // Each one takes time and leaves the page different.
    let before = video(script(make, "")).duration;
    for (let n = 1; n <= entry.actions.length; n++) {
      const upTo = video(script(make, entry.actions.slice(0, n).map((a) => `  yield* c.${a.call};`).join("\n")));
      expect(upTo.duration, entry.actions[n - 1]!.call).toBeGreaterThan(before);
      before = upTo.duration;
    }
    const end = stateAt(acted, acted.duration);
    const b = sceneBounds(acted, end, root(acted));
    expect(b.x + b.w).toBeLessThan(1920);
    expect(b.y + b.h).toBeLessThan(1080);
  });

  it("starts empty, ends drawn, then leaves", () => {
    const leaves = Object.values(movie.nodes).filter((n) => !n.children.length);
    const start = stateAt(movie, 0), end = stateAt(movie, movie.duration);
    for (const n of leaves) {
      expect(start[n.id]!.progress, n.name).toBe(0);
      // What an animation will write stays blank.
      expect(drawn[n.id]!.progress, n.name).toBeCloseTo(n.hidden ? 0 : 1);
    }
    expect(end[root(movie).id]!.opacity).toBe(0);
  });

  it("jumps from any of its parts to the line that made it", () => {
    for (const id of Object.keys(movie.nodes)) expect(lineForNode(movie, id)).toBe(4);
  });

  it.each(paperIds)("is coloured by role, so it works on %s paper", () => {
    for (const n of Object.values(movie.nodes)) {
      expect(["text", "ink", "tint", "quiet", "rule"]).toContain(n.color);
    }
  });
});

it("keeps the back of a card and the answer of a quiz blank until asked", () => {
  for (const name of ["flashcard", "quiz"]) {
    const entry = library.find((e) => e.name === name)!;
    const movie = video(script(`${name}(${entry.example})`, ""));
    const end = stateAt(movie, movie.duration);
    expect(Object.values(movie.nodes).some((n) => !n.children.length && end[n.id]!.progress === 0)).toBe(true);
  }
});

it("says when an item does not exist or is already done", () => {
  const list = `checklist({ items: [{ text: "a" }, { text: "b", done: true }], at: [100, 100] })`;
  expect(() => video(script(list, "  yield* c.check(1);"))).toThrow(/already done/);
  expect(() => video(script(list, "  yield* c.check(2);"))).toThrow(/from 0 to 1/);
  expect(() => video(script(list, "  yield* c.check();\n  yield* c.check();"))).toThrow(/already done/);
});

it("sets an accent on the component, for its parts to inherit", () => {
  const movie = video(script('callout({ title: "a", text: "b", accent: "green" })', ""));
  expect(root(movie).pen).toBe("green");
});
