import { describe, expect, it } from "vitest";
import { sceneBounds, stateAt, type Movie, type NodeData } from "../../engine/src/index.ts";
import { video } from "../../engine/test/helpers.ts";
import { layoutTex } from "../src/index.ts";

const run = (body: string) => video(`import { scene, eq, graph, wait } from "@notes/studio";
export default scene("x", function* (s) {
${body}
});`);
const QUADRATIC = String.raw`x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}`;
const chars = (tex: string) => layoutTex(tex).items.map((i) => (i.kind === "symbol" ? i.char : i.kind)).join(" ");
const named = (m: Movie, name: string): NodeData[] => Object.values(m.nodes).filter((n) => n.name === name);

describe("equations", () => {
  it("are written in reading order", () => {
    expect(chars(QUADRATIC)).toBe("x = − b ± radical b 2 − 4 a c rule 2 a");
    expect(chars(String.raw`\sum_{i=1}^{n} i`)).toBe("∑ i = 1 n i");
  });

  it("put the numerator above the bar and the denominator below", () => {
    const items = layoutTex(String.raw`\frac{a}{b}`).items;
    const y = items.map((i) => (i.kind === "radical" ? 0 : i.y));
    expect(y[0]!).toBeLessThan(y[1]!);
    expect(y[2]!).toBeGreaterThan(y[1]!);
  });

  it("write the quadratic formula symbol by symbol, on the page", () => {
    const m = run(`const e = s.add(eq(${JSON.stringify(QUADRATIC)}, { at: [200, 200], size: 60 }));\nyield* e.enter();`);
    const root = m.nodes[m.roots[0]!]!;
    expect(root.children.length).toBe(15);
    const box = sceneBounds(m, stateAt(m, m.duration), root);
    expect(box.x + box.w).toBeLessThan(1920);
    expect(box.w).toBeGreaterThan(300);
    expect(m.duration).toBeGreaterThan(2);
  });

  it("cover greek, limits and brackets", () => {
    for (const tex of [String.raw`[\alpha] = \frac{\alpha}{l \times c}`, String.raw`\int_0^\infty e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}`, String.raw`\left( \frac{\Delta G}{\Delta \xi} \right)_{p,T} \leq 0`, String.raw`\vec{F} \neq \sum \mu \cdot \lambda \rightarrow \omega`]) {
      expect(() => run(`s.add(eq(${JSON.stringify(tex)}));`), tex).not.toThrow();
    }
  });

  it("say what is wrong with bad input", () => {
    expect(() => run('s.add(eq("\\\\frac{1}"));')).toThrow(/could not read/);
  });

  it("morph by sliding the symbols that stay", () => {
    const m = run(`const e = s.add(eq("a+b=c"));\nyield* e.morph("a=c-b", 1);`);
    const before = stateAt(m, 0), after = stateAt(m, m.duration);
    const [a, plus, b] = m.nodes[m.roots[0]!]!.children.map((id) => m.nodes[id]!);
    expect(after[b!.id]!.x).toBeGreaterThan(before[b!.id]!.x + 20);
    expect(after[plus!.id]!.opacity).toBe(0);
    expect(after[a!.id]!.opacity).toBe(1);
    const minus = Object.values(m.nodes).find((n) => n.name === "−")!;
    expect(before[minus.id]!.progress).toBe(0);
    expect(after[minus.id]!.progress).toBeCloseTo(1);
  });
});

describe("graphs", () => {
  const market = `const g = s.add(graph({ x: [0, 10], y: [0, 10], xLabel: "Q", yLabel: "P", at: [300, 150] }));
yield* g.enter();
const d = g.plot((q) => 9 - 0.8 * q, { label: "D" });
const sup = g.plot((q) => 1 + 0.8 * q, { label: "S" });
yield* d.write(); yield* sup.write();
const e = g.intersect(d, sup, { label: "E", guides: true });
yield* e.write();
yield* wait(0.5);
yield* sup.to((q) => 3 + 0.8 * q, 2);`;
  const m = run(market);

  it("shift a curve and move the equilibrium with it", () => {
    expect(m.warnings).toEqual([]);
    const [dot] = named(m, "point").filter((n) => n.keys);
    const shape = (k: number) => (k === 0 ? dot!.strokes! : dot!.keys![k - 1]!)[0]!;
    const centre = (k: number) => shape(k).reduce((s, p) => [s[0] + p[0] / shape(k).length, s[1] + p[1] / shape(k).length], [0, 0]);
    const last = centre(dot!.keys!.length);
    // Less supply: less quantity, higher price.
    expect(last[0]!).toBeLessThan(centre(0)[0]! - 50);
    expect(last[1]!).toBeLessThan(centre(0)[1]! - 30);
    expect(stateAt(m, m.duration)[dot!.id]!.morph).toBeCloseTo(dot!.keys!.length);
    expect(stateAt(m, m.duration - 2)[dot!.id]!.morph).toBeCloseTo(0);
  });

  it("keeps every shape of a curve the same length, so it can blend", () => {
    for (const n of Object.values(m.nodes).filter((n) => n.keys))
      for (const key of n.keys!) expect(key.map((s) => s.length)).toEqual(n.strokes!.map((s) => s.length));
  });

  it("shows nothing before it is drawn", () => {
    const start = stateAt(m, 0);
    for (const n of named(m, "D").filter((n) => n.strokes)) expect(start[n.id]!.progress).toBe(0);
  });

  it("finds intercepts and shades", () => {
    const made = run(`const g = s.add(graph({ x: [-4, 4], y: [-5, 10], xTicks: 2, yTicks: 5 }));
const c = g.plot((x) => x * x - 4);
g.intercept(c, "x", { label: "root" });
g.area((x) => x * x - 4, { from: -2, to: 2 });`);
    expect(made.warnings).toEqual([]);
    expect(named(made, "area").length).toBe(1);
  });
});
