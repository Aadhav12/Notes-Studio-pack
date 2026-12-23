import { scene, title, text, molecule, highlight, around, all, wait, type NodeHandle, type Stage } from "@notes/studio";

// A silent lesson on IUPAC names: everything is read, so each step is held long enough to read.
export default scene("Naming organic compounds", function* (s: Stage) {
  const shown: NodeHandle[] = [];
  const put = <T extends NodeHandle>(node: T): T => {
    shown.push(node);
    return s.add(node);
  };
  function* clear() {
    yield* all(...shown.splice(0).map((n) => n.fadeOut(0.5)));
  }
  function* heading(words: string) {
    yield* put(title(words, { at: [120, 60] })).write(1);
  }
  function* say(words: string, x: number, y: number, hold = 1.5, size = 40) {
    yield* put(text(words, { at: [x, y], size })).write();
    yield* wait(hold);
  }
  /** Writes a carbon's number under it. An atom's box is measured from its molecule's top left. */
  function* number(target: NodeHandle, origin: [number, number], n: number, dy = 20) {
    const box = target.box();
    const at: [number, number] = [origin[0] + box.x + box.w / 2 - 9, origin[1] + box.y + box.h / 2 + dy];
    yield* put(text(String(n), { at, size: 34, color: "ink" })).write(0.25);
  }

  // 1. The three parts of a name
  yield* put(title("Naming organic compounds", { at: [360, 240] })).write(2);
  yield* wait(0.8);
  const parts: [string, string, number][] = [["prefix", "what hangs off the chain", 300], ["root", "how long the chain is", 820], ["suffix", "what kind of compound", 1340]];
  for (const [name, meaning, x] of parts) {
    const word = put(title(name, { at: [x, 500], color: "ink" }));
    yield* word.write(0.6);
    yield* say(meaning, x - 60, 640, 0.8, 34);
  }
  yield* wait(2);
  yield* clear();

  // 2. Roots
  yield* heading("The root counts the carbons");
  const roots = [["1", "meth"], ["2", "eth"], ["3", "prop"], ["4", "but"], ["5", "pent"], ["6", "hex"], ["7", "hept"], ["8", "oct"]];
  for (const [i, [count, root]] of roots.entries()) {
    const x = 220 + (i % 4) * 420, y = 300 + Math.floor(i / 4) * 280;
    yield* put(text(count!, { at: [x, y], size: 72, color: "ink" })).write(0.25);
    yield* put(text(root!, { at: [x + 80, y + 14], size: 56 })).write(0.45);
  }
  yield* wait(3);
  yield* clear();

  // 3. Suffixes
  yield* heading("The suffix says what it is");
  const kinds: [string, string, string, string, number, number][] = [
    ["-ane : single bonds only", "CC", "ethane", "", 180, 260],
    ["-ene : a double bond", "C=C", "ethene", "", 1080, 260],
    ["-yne : a triple bond", "C#C", "ethyne", "", 180, 660],
    ["-ol : an OH group", "CCO", "ethanol", "", 1080, 660],
  ];
  for (const [rule, smiles, name, , x, y] of kinds) {
    yield* put(text(rule, { at: [x, y], size: 44 })).write();
    yield* put(molecule(smiles, { at: [x + 60, y + 100], size: 170, carbons: true, label: name })).enter(1.2);
    yield* wait(1);
  }
  yield* wait(2);
  yield* clear();

  // 4. A first branched chain
  yield* heading("A branched alkane");
  const small = put(molecule("CC(C)CC", { at: [240, 340], size: 210 }));
  yield* small.enter(1.5);
  yield* wait(1);
  yield* say("1. Find the longest chain: 4 carbons, butane", 920, 300, 0);
  const chain4 = ([[0, 1], [1, 3], [3, 4]] as const).map(([a, b]) => put(highlight(small.bond(a, b))));
  for (const mark of chain4) yield* mark.write(0.4);
  yield* wait(1.5);
  yield* say("2. Number from the end nearer the branch", 920, 420, 0);
  for (const [i, atom] of [0, 1, 3, 4].entries()) yield* number(small.atom(atom), [240, 340], i + 1);
  yield* wait(1.5);
  yield* say("3. The branch is a methyl group on carbon 2", 920, 540, 0);
  yield* put(around(small.atom(2), "circle")).write(0.8);
  yield* wait(2);
  yield* put(title("2-methylbutane", { at: [920, 720], color: "ink" })).write(1.5);
  yield* wait(3);
  yield* clear();

  // 5. Two branches
  yield* heading("Two branches");
  const big = put(molecule("CCCC(CC)C(C)C", { at: [180, 320], size: 160 }));
  yield* big.enter(2);
  yield* wait(1);
  yield* say("Longest chain: 6 carbons, hexane", 1120, 260, 0, 36);
  for (const [a, b] of [[7, 6], [6, 3], [3, 2], [2, 1], [1, 0]] as const) yield* put(highlight(big.bond(a, b))).write(0.35);
  yield* say("Two chains tie? Take the one with more branches.", 1120, 340, 2, 30);
  for (const [i, atom] of [7, 6, 3, 2, 1, 0].entries()) yield* number(big.atom(atom), [180, 320], i + 1, atom === 6 ? -62 : 20); // above where a branch hangs below
  yield* wait(1);
  yield* say("carbon 2 : methyl", 1120, 460, 0.5, 36);
  yield* put(highlight(big.bond(6, 8), { pen: "yellow" })).write(0.6);
  yield* say("carbon 3 : ethyl", 1120, 540, 0.5, 36);
  for (const [a, b] of [[3, 4], [4, 5]] as const) yield* put(highlight(big.bond(a, b), { pen: "yellow" })).write(0.4);
  yield* say("List branches alphabetically: e before m", 1120, 640, 2, 36);
  yield* put(title("3-ethyl-2-methylhexane", { at: [460, 880], color: "ink" })).write(2);
  yield* wait(3.5);
  yield* clear();

  // 6. A functional group decides the numbering
  yield* heading("The main group comes first");
  const alcohol = put(molecule("CC(C)CC(C)O", { at: [200, 340], size: 180 }));
  yield* alcohol.enter(2);
  yield* wait(0.8);
  yield* say("5 carbons with OH : pentanol", 1060, 300, 1);
  for (const [a, b] of [[5, 4], [4, 3], [3, 1], [1, 0]] as const) yield* put(highlight(alcohol.bond(a, b))).write(0.35);
  yield* say("Number so that OH gets the lowest number", 1060, 420, 1);
  for (const [i, atom] of [5, 4, 3, 1, 0].entries()) yield* number(alcohol.atom(atom), [200, 340], i + 1);
  yield* say("OH on carbon 2, methyl on carbon 4", 1060, 540, 2);
  yield* put(title("4-methylpentan-2-ol", { at: [1060, 740], color: "ink" })).write(1.8);
  yield* wait(3.5);
  yield* clear();

  // 7. Try these
  yield* heading("Your turn: name these");
  const quiz: [string, string, number][] = [["C=CCC", "but-1-ene", 160], ["CC(O)C", "propan-2-ol", 800], ["CC(C)C", "2-methylpropane", 1360]];
  for (const [smiles, , x] of quiz) yield* put(molecule(smiles, { at: [x, 360], size: 180 })).enter(1);
  yield* wait(5);
  for (const [, name, x] of quiz) {
    yield* put(text(name, { at: [x, 760], size: 52, color: "ink" })).write(1);
    yield* wait(0.8);
  }
  yield* wait(3);
});
