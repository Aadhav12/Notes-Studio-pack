// The builders shown in the Library. In `lines`, {c} is the new name, {s} the stage and {at} its place.
import type { Insertion } from "./insert.ts";

export interface BuilderItem extends Insertion { title: string; category: string; about: string; lines: string[] }

export const builderItems: BuilderItem[] = [
  {
    name: "eq", title: "Equation builder", category: "Builders", from: "@notes/studio", example: "{}",
    about: "Any equation in LaTeX, typeset and revealed in reading order. morph() turns it into another, sliding the symbols that stay.",
    lines: [
      "const {c} = {s}.add(eq(String.raw`x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}`, { size: 56, at: {at} }));",
      "yield* {c}.enter();",
    ],
  },
  {
    name: "graph", title: "Graph builder", category: "Builders", from: "@notes/studio", example: "{}",
    about: "Axes, curves, points and shading. Move a curve with to(), and the points on it move too.",
    lines: [
      "const {c} = {s}.add(graph({ x: [0, 10], y: [0, 10], width: 640, height: 440, xLabel: \"Q\", yLabel: \"P\", at: {at} }));",
      "yield* {c}.enter();",
      "const {c}demand = {c}.plot((q) => 9 - 0.8 * q, { label: \"D\", color: \"text\" });",
      "const {c}supply = {c}.plot((q) => 1 + 0.8 * q, { label: \"S\" });",
      "yield* {c}demand.write();",
      "yield* {c}supply.write();",
      "const {c}point = {c}.intersect({c}demand, {c}supply, { label: \"E\", guides: true });",
      "yield* {c}point.write();",
      "yield* {c}supply.to((q) => 3 + 0.8 * q, 1.5);",
    ],
  },
  {
    name: "molecule", title: "Skeletal formula builder", category: "Builders", from: "@notes/studio", example: "{}",
    about: "A structure from SMILES, with wedge and hashed bonds. Atoms, bonds and lone pairs can be highlighted or pointed at.",
    lines: [
      "const {c} = {s}.add(molecule(\"CC[C@H](C)O\", { at: {at}, size: 110, label: \"butan-2-ol\" }));",
      "yield* {c}.enter();",
    ],
  },
  {
    name: "lewis", title: "Lewis structure builder", category: "Builders", from: "@notes/studio", example: "{}",
    about: "Every atom, bond and lone pair, worked out from SMILES. Ions are bracketed with their charge.",
    lines: [
      "const {c} = {s}.add(lewis(\"O=C=O\", { at: {at}, size: 130 }));",
      "yield* {c}.enter();",
    ],
  },
  {
    name: "curly", title: "Mechanism arrows", category: "Builders", from: "@notes/studio", example: "{}", also: ["molecule"],
    about: "Curly and fish-hook arrows between lone pairs, bonds and atoms, routed round the structure.",
    lines: [
      "const {c}oh = {s}.add(molecule(\"[OH-]\", { at: {at}, size: 130, lonePairs: true }));",
      "const {c}br = {s}.add(molecule(\"CBr\", { at: [560, 160], size: 160, carbons: true }));",
      "yield* {c}oh.enter();",
      "yield* {c}br.enter();",
      "const {c} = {s}.add(curly({c}oh.lonePair(\"O\"), {c}br.atom(\"C\")));",
      "const {c}out = {s}.add(curly({c}br.bond(\"C\", \"Br\"), {c}br.atom(\"Br\")));",
      "yield* {c}.write();",
      "yield* {c}out.write();",
    ],
  },
];

export const fill = (lines: string[], name: string, stage: string, at: [number, number]) =>
  lines.map((l) => l.replaceAll("{c}", name).replaceAll("{s}", stage).replaceAll("{at}", `[${at.join(", ")}]`));
