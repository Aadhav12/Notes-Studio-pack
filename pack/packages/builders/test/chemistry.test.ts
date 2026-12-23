import { describe, expect, it } from "vitest";
import { isShown, sceneBounds, stateAt, type Movie, type NodeData } from "../../engine/src/index.ts";
import { video } from "../../engine/test/helpers.ts";
import { readStructure } from "../src/index.ts";

const run = (body: string) => video(`import { scene, molecule, lewis, curly, highlight } from "@notes/studio";
export default scene("x", function* (s) {
${body}
});`);
const named = (m: Movie, name: string): NodeData[] => Object.values(m.nodes).filter((n) => n.name === name);
const texts = (m: Movie) => Object.values(m.nodes).filter((n) => n.text).map((n) => n.text!.value);

describe("skeletal formulae", () => {
  it("draw butan-2-ol with a wedge or a hashed bond", () => {
    const m = run(`const b = s.add(molecule("CC[C@H](C)O", { at: [400, 300], label: "butan-2-ol" }));\nyield* b.enter();`);
    expect(m.warnings).toEqual([]);
    expect(named(m, "wedge").length + named(m, "hashed bond").length).toBe(1);
    expect(named(m, "bond").length).toBe(3);
    expect(texts(m)).toContain("butan-2-ol");
    expect(texts(m).some((t) => t === "OH" || t === "HO")).toBe(true);
    const box = sceneBounds(m, stateAt(m, m.duration), m.nodes[m.roots[0]!]!);
    expect(box.x).toBeGreaterThan(395);
    expect(box.y).toBeGreaterThan(295);
  });

  it("swaps wedge for hash in the mirror image", () => {
    const count = (smiles: string) => named(run(`s.add(molecule(${JSON.stringify(smiles)}));`), "wedge").length;
    expect(count("CC[C@H](C)O") + count("CC[C@@H](C)O")).toBe(1);
  });

  it("draw rings, charges and written carbons", () => {
    expect(named(run(`s.add(molecule("c1ccccc1O"));`), "double bond").length).toBe(3);
    expect(texts(run(`s.add(molecule("[OH-]"));`))).toEqual(["HO^-^"]);
    expect(texts(run(`s.add(molecule("CBr", { carbons: true }));`))).toEqual(["H~3~C", "Br"]);
  });

  it("show a highlight on a carbon that has no letter", () => {
    const m = run(`const b = s.add(molecule("CCC"));\nyield* b.enter();\nyield* s.add(highlight(b.atom(1))).write();`);
    const mark = named(m, "highlight")[0]!;
    expect(isShown(m, stateAt(m, m.duration), mark)).toBe(true);
    expect(mark.bounds.w).toBeGreaterThan(10);
  });

  it("say what is wrong", () => {
    expect(() => run(`s.add(molecule("C((("));`)).toThrow(/not a SMILES/);
    expect(() => run(`s.add(molecule("CCO").atom(9));`)).toThrow(/no atom 9/);
    expect(() => run(`s.add(molecule("CCO").lonePair("O"));`)).toThrow(/lonePairs: true/);
  });
});

describe("Lewis structures", () => {
  it("show every atom and count the lone pairs", () => {
    const water = run(`s.add(lewis("O"));`);
    expect(texts(water).sort()).toEqual(["H", "H", "O"]);
    expect(named(water, "lone pair").length).toBe(2);
    expect(named(run(`s.add(lewis("O=C=O"));`), "lone pair").length).toBe(4);
    expect(named(run(`s.add(lewis("N"));`), "lone pair").length).toBe(1);
  });

  it("put ions in brackets with their charge", () => {
    const m = run(`s.add(lewis("[OH-]"));`);
    expect(named(m, "brackets").length).toBe(1);
    expect(named(m, "lone pair").length).toBe(3);
    expect(texts(m)).toContain("-");
  });
});

describe("mechanisms", () => {
  it("draw an SN2 with curly arrows", () => {
    const m = run(`const hydroxide = s.add(molecule("[OH-]", { at: [200, 400], lonePairs: true }));
const bromide = s.add(molecule("CBr", { at: [600, 400], carbons: true, size: 140 }));
yield* hydroxide.enter(); yield* bromide.enter();
const attack = s.add(curly(hydroxide.lonePair("O"), bromide.atom("C")));
const leave = s.add(curly(bromide.bond("C", "Br"), bromide.atom("Br")));
yield* attack.write(); yield* leave.write();`);
    expect(m.warnings).toEqual([]);
    const arrows = named(m, "curly arrow");
    expect(arrows.length).toBe(2);
    // Three strokes each: the curve and two barbs, ending to the right of where the first began.
    for (const a of arrows) expect(a.strokes!.length).toBe(3);
    const attackLine = arrows[0]!.strokes![0]!;
    expect(attackLine.at(-1)![0]).toBeGreaterThan(attackLine[0]![0] + 100);
  });

  it("draw fish-hooks, and refuse anything that is not part of a molecule", () => {
    const m = run(`const c = s.add(molecule("ClCl", { size: 150 }));\ns.add(curly(c.bond(0, 1), c.atom(0), { half: true }));`);
    expect(named(m, "fish-hook arrow")[0]!.strokes!.length).toBe(2);
    expect(() => run(`const c = s.add(molecule("CC"));\ns.add(curly(c, c.atom(0)));`)).toThrow(/parts of molecules/);
  });

  it("reads the same structure every time", () => {
    expect(readStructure("CCO")).toEqual(readStructure("CCO"));
  });
});
