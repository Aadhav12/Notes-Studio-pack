import ELK from "elkjs/lib/elk.bundled.js";
import { describe, expect, it } from "vitest";
import { sceneBounds, stateAt, type Movie, type NodeData } from "../../engine/src/index.ts";
import { video } from "../../engine/test/helpers.ts";
import { layoutsWanted, solveLayouts } from "../src/index.ts";

const source = (body: string) => `import { scene, lanes, diagram, map, circuit, highlight } from "@notes/studio";
export default scene("x", function* (s) {
${body}
});`;
const run = (body: string) => video(source(body));
const named = (m: Movie, name: string): NodeData[] => Object.values(m.nodes).filter((n) => n.name === name);
const root = (m: Movie) => sceneBounds(m, stateAt(m, m.duration), m.nodes[m.roots[0]!]!);

describe("lanes", () => {
  it("draws a row for each, with spans and points", () => {
    const m = run(`yield* s.add(lanes({ at: [100, 100], from: 1800, to: 1900, lanes: [
  { name: "Pasteur", events: [{ at: 1822, to: 1895, text: "life" }, { at: 1848, text: "crystals" }] },
  { name: "Kekule", events: [{ at: 1865, text: "benzene" }] }] })).enter();`);
    expect(m.warnings).toEqual([]);
    expect(named(m, "span").length).toBe(1);
    expect(named(m, "event").length).toBe(2);
    expect(root(m).x).toBeCloseTo(100, -1);
  });
  it("refuses events outside its years", () => {
    expect(() => run(`s.add(lanes({ from: 0, to: 1, lanes: [{ name: "a", events: [{ at: 5 }] }] }));`)).toThrow(/outside/);
  });
});

describe("diagrams", () => {
  it("is laid out by ELK on the second run", async () => {
    const body = `const d = s.add(diagram({ at: [100, 100], links: [["light", "leaf"], ["water", "leaf"], ["leaf", "sugar", "makes"]] }));\nyield* d.enter();\nyield* s.add(highlight(d.box("leaf"))).write();`;
    run(body);
    expect(layoutsWanted()).toBe(true);
    await solveLayouts(new ELK());
    const m = run(body);
    expect(layoutsWanted()).toBe(false);
    const [light, leaf, water] = ["light", "leaf", "water"].map((n) => named(m, n)[0]!.bounds);
    // The two inputs sit in one column, left of what they feed.
    expect(Math.abs(light!.x - water!.x)).toBeLessThan(40);
    expect(leaf!.x).toBeGreaterThan(water!.x + water!.w);
    expect(leaf!.x).toBeGreaterThan(light!.x + light!.w);
    expect(named(m, "link").length).toBe(3);
  });
});

describe("maps", () => {
  it("draws the world, shades countries and marks places", () => {
    const m = run(`const w = s.add(map({ at: [100, 100], width: 1200, highlight: ["India", "brazil"],
  markers: [{ at: [77.2, 28.6], text: "Delhi" }], routes: [{ from: [77.2, 28.6], to: [-0.1, 51.5] }] }));\nyield* w.enter();`);
    expect(m.warnings).toEqual([]);
    expect(named(m, "land")[0]!.strokes!.length).toBeGreaterThan(100);
    expect(named(m, "India").length).toBe(1);
    expect(named(m, "route").length).toBe(1);
    expect(root(m).w).toBeLessThan(1260);
    expect(m.duration).toBeCloseTo(3, 1);
  });
  it("zooms, and draws a globe", () => {
    expect(named(run(`s.add(map({ focus: ["India"] }));`), "land")[0]!.strokes!.length).toBeGreaterThan(3);
    expect(named(run(`s.add(map({ projection: "globe", highlight: ["Japan"] }));`), "globe").length).toBe(1);
  });
  it("draws states, names them and shades one", () => {
    const m = run(`s.add(map({ states: "India", highlight: ["Kerala"], names: "all", graticule: true }));`);
    expect(named(m, "state borders")[0]!.strokes!.length).toBeGreaterThan(30);
    expect(named(m, "Kerala").length).toBe(1);
    expect(named(m, "graticule").length).toBe(1);
    expect(Object.values(m.nodes).map((n) => n.text?.value)).toContain("Kerala");
  });
  it("finds a state's country by itself, and tells the two Georgias apart", () => {
    expect(named(run(`s.add(map({ highlight: ["California"] }));`), "state borders").length).toBe(1);
    expect(named(run(`s.add(map({ highlight: ["Georgia"] }));`), "state borders").length).toBe(0);
    expect(named(run(`s.add(map({ states: "United States of America", highlight: ["Georgia"] }));`), "state borders").length).toBe(1);
    expect(() => run(`s.add(map({ states: "France" }));`)).toThrow(/no states for "France"/);
  });
  it("leaves no line along the edge it cuts at, and is not shrunk by Alaska", () => {
    const m = run(`s.add(map({ width: 900, height: 900, focus: ["United States of America"] }));`);
    const land = named(m, "land")[0]!;
    const { x, y, w, h } = land.bounds;
    for (const line of land.strokes!)
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1]!, line[i]!];
        const along = [x, x + w].some((v) => Math.abs(a[0] - v) < 0.6 && Math.abs(b[0] - v) < 0.6) || [y, y + h].some((v) => Math.abs(a[1] - v) < 0.6 && Math.abs(b[1] - v) < 0.6);
        expect(along && Math.hypot(b[0] - a[0], b[1] - a[1]) > 40).toBe(false);
      }
  });
  it("thins its lines, and backs its labels with paper on request", () => {
    const plain = run(`s.add(map({ markers: [{ at: [0, 0], text: "Here" }] }));`);
    expect(named(plain, "land")[0]!.lineWidth).toBe(0.5);
    expect(named(plain, "label background").length).toBe(0);
    const m = run(`s.add(map({ lineWidth: 0.3, highlight: ["India"], names: true, labelBackground: true, markers: [{ at: [0, 0], text: "Here" }] }));`);
    expect(named(m, "land")[0]!.lineWidth).toBe(0.3);
    const patches = named(m, "label background");
    expect(patches.length).toBe(2);
    expect(patches[0]!.fill).toBe("paper");
  });
  it("says which country it does not know", () => {
    expect(() => run(`s.add(map({ highlight: ["Atlantis"] }));`)).toThrow(/no country or state "Atlantis"/);
  });
});

describe("circuits", () => {
  it("draws parts and a dot where three wires meet", () => {
    const m = run(`const c = s.add(circuit({ at: [200, 200], parts: [
  ["battery", [0, 0], [0, 1], "9 V"], ["resistor", [0, 0], [1, 0], "R"], ["capacitor", [1, 0], [1, 1], "C"],
  ["wire", [1, 0], [2, 0]], ["lamp", [2, 0], [2, 1]], ["wire", [0, 1], [1, 1]], ["wire", [1, 1], [2, 1]], ["ground", [1, 1], [1, 1]] ] }));
yield* c.enter();\nyield* s.add(highlight(c.part("R"))).write();`);
    expect(m.warnings).toEqual([]);
    expect(named(m, "junction").length).toBe(2);
    expect(named(m, "resistor").length).toBe(1);
  });
  it("refuses unknown parts", () => {
    expect(() => run(`s.add(circuit({ parts: [["valve", [0, 0], [1, 0]]] }));`)).toThrow(/no part called "valve"/);
  });
});
