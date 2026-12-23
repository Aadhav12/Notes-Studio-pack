// molecule() and lewis(): structures drawn with the pen, with atoms, bonds and lone pairs to point at.
import { build, role, type Animation, type NodeHandle, type NodeOptions } from "@notes/engine/build.ts";
import { group, strokes, text } from "@notes/engine/studio.ts";
import { BODY_SIZE } from "@notes/engine/model.ts";
import { smooth, type Point, type Stroke } from "@notes/engine/pen.ts";
import { random } from "@notes/engine/random.ts";
import { readStructure, type Bond, type Structure } from "./chem.ts";

export interface MoleculeOptions extends NodeOptions {
  /** The length of a bond on the page. */
  size?: number;
  /** A name written underneath. */
  label?: string;
  /** Write every carbon and its hydrogens. */
  carbons?: boolean;
  /** Show lone pairs as dots. */
  lonePairs?: boolean;
}
export type LewisOptions = Omit<MoleculeOptions, "carbons" | "lonePairs">;

/** An atom by number (SMILES order), by element ("O"), or the nth of an element ("C:2"). */
export type AtomRef = number | string;

export type Molecule = NodeHandle & {
  readonly parts: { atoms: NodeHandle[]; bonds: NodeHandle[] };
  enter(seconds?: number): Animation;
  exit(seconds?: number): Animation;
  atom(ref: AtomRef): NodeHandle;
  bond(a: AtomRef, b: AtomRef): NodeHandle;
  lonePair(atom: AtomRef, which?: number): NodeHandle;
};

export interface Box { x: number; y: number; w: number; h: number }
/** Somewhere an arrow can start or end, in its molecule's own coordinates. */
export interface Site { kind: "atom" | "bond" | "pair"; at: Point; radius: number; owner: NodeHandle }
export const sites = new WeakMap<NodeHandle, Site>();
/** What arrows should keep clear of, for each molecule of a video. */
export const drawn = new WeakMap<object, { owner: NodeHandle; lines: Stroke[]; boxes: Box[] }[]>();

const VALENCE: Record<string, number> = { H: 1, Li: 1, Na: 1, K: 1, Be: 2, Mg: 2, Ca: 2, Zn: 2, B: 3, Al: 3, C: 4, Si: 4, N: 5, P: 5, O: 6, S: 6, Se: 6, F: 7, Cl: 7, Br: 7, I: 7, Xe: 8 };
/** Written H first when nothing is joined to them: HO, HS, HCl. */
const HYDROGEN_FIRST = new Set(["O", "S", "Se", "F", "Cl", "Br", "I"]);

const sup = (charge: number) => (charge ? `^${Math.abs(charge) > 1 ? Math.abs(charge) : ""}${charge > 0 ? "+" : "-"}^` : "");
const add = (a: Point, b: Point, k = 1): Point => [a[0] + b[0] * k, a[1] + b[1] * k];
const unit = (a: Point, b: Point): Point => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
};
const angle = (v: Point) => Math.atan2(v[1], v[0]);

/** How far from `centre` the ray in direction `dir` leaves the box. */
function exit(centre: Point, dir: Point, box: Box): number {
  const far = (at: number, d: number, low: number, high: number) => (Math.abs(d) < 1e-6 ? Infinity : ((d > 0 ? high : low) - at) / d);
  return Math.max(0, Math.min(far(centre[0], dir[0], box.x, box.x + box.w), far(centre[1], dir[1], box.y, box.y + box.h)));
}

const dot = (at: Point, r: number): Stroke => Array.from({ length: 9 }, (_, i): Point => [at[0] + r * Math.cos((i * Math.PI) / 4), at[1] + r * Math.sin((i * Math.PI) / 4)]);

/** A part with nothing to see, so that an unlabelled carbon can still be pointed at and highlighted. */
function anchor(at: Point, r: number): NodeHandle {
  // No strokes, rather than zero opacity, which a highlight on it would inherit.
  const node = strokes([[at, at]], { name: "carbon" });
  node.data.strokes = [];
  node.data.bounds = { x: at[0] - r, y: at[1] - r, w: r * 2, h: r * 2 };
  node.data.anchor = at;
  return node;
}

function make(structure: Structure, smiles: string, options: MoleculeOptions, lewisStyle: boolean): Molecule {
  options = { ...options, color: role(options.color) };
  const length = options.size ?? 100;
  if (!(length > 20)) throw new Error("A molecule's size is the length of a bond, above 20");
  const size = Math.min(BODY_SIZE * 1.3, length * 0.42);
  const r = random(`molecule ${smiles}`);
  const jitter = (p: Point): Point => [p[0] + r.noise(0.8), p[1] + r.noise(0.8)];
  const pen = (a: Point, b: Point): Stroke => smooth([jitter(a), jitter(add(a, [b[0] - a[0], b[1] - a[1]], 0.5)), jitter(b)]);

  const { atoms, bonds, rings } = structure;
  const left = Math.min(...atoms.map((a) => a.x)), top = Math.min(...atoms.map((a) => a.y));
  const at = atoms.map((a): Point => [(a.x - left) * length, (a.y - top) * length]);
  const around = atoms.map((_, i) => bonds.filter((b) => b.a === i || b.b === i).map((b) => (b.a === i ? b.b : b.a)));
  const netCharge = atoms.reduce((s, a) => s + a.charge, 0);
  const bracketed = lewisStyle && netCharge !== 0;
  // The pen colour marks a skeletal formula's atoms, and a Lewis structure's lines and dots; the rest is black.
  const letters = options.color ?? (lewisStyle ? "text" : "ink");
  const bondColor = options.color ?? (lewisStyle ? "ink" : undefined);
  const lineColor = bondColor ?? letters;
  const solid = (value: typeof bondColor) => (value === "ink" ? "ink" : "text") as "ink" | "text";

  const measure = (value: string, small = false) => build().fonts.measure(value, "hand", small ? size * 0.67 : size, BODY_SIZE);
  const boxes: (Box | null)[] = [];
  const hydrogenSide: (number | null)[] = [];
  const labels = atoms.map((a, i): NodeHandle => {
    const shown = lewisStyle || options.carbons || a.element !== "C" || a.charge !== 0 || !around[i]!.length;
    if (!shown) {
      boxes[i] = null;
      hydrogenSide[i] = null;
      return anchor(at[i]!, length * 0.18);
    }
    const n = a.hydrogens;
    const h = n ? `H${n > 1 ? `~${n}~` : ""}` : "";
    const hWidth = n ? measure("H") + (n > 1 ? measure(String(n), true) : 0) : 0;
    const leaning = around[i]!.reduce((s, j) => s + at[j]![0] - at[i]![0], 0);
    const first = n > 0 && (around[i]!.length ? leaning > length * 0.2 : HYDROGEN_FIRST.has(a.element));
    const charge = bracketed ? "" : sup(a.charge);
    const node = text(first ? `${h}${a.element}${charge}` : `${a.element}${h}${charge}`, { size, name: a.element, color: letters });
    const own = measure(a.element);
    node.data.x = at[i]![0] - own / 2 - (first ? hWidth : 0);
    node.data.y = at[i]![1] - node.height / 2;
    boxes[i] = { x: node.data.x - 3, y: at[i]![1] - size * 0.5, w: node.width + 6, h: size };
    hydrogenSide[i] = n ? (first ? Math.PI : 0) : null;
    return node;
  });

  const trim = (i: number, towards: Point): Point => (boxes[i] ? add(at[i]!, towards, exit(at[i]!, towards, boxes[i]!) + 4) : at[i]!);
  const lines: Stroke[] = [];
  const bondNode = (bond: Bond): NodeHandle => {
    const { a, b, order, stereo } = bond;
    const dir = unit(at[a]!, at[b]!), across: Point = [-dir[1], dir[0]];
    const from = trim(a, dir), to = trim(b, [-dir[0], -dir[1]]);
    lines.push([from, to]);
    if (stereo === "wedge") {
      const half = length * 0.085;
      const outline: Stroke = [from, add(to, across, half), add(to, across, -half), from];
      return strokes([outline], { fill: solid(bondColor), color: bondColor, name: "wedge" });
    }
    if (stereo === "hash") {
      const count = 6;
      return strokes(Array.from({ length: count }, (_, k): Stroke => {
        const t = (k + 0.7) / count, mid = add(from, [to[0] - from[0], to[1] - from[1]], t), half = length * 0.085 * t + 1;
        return [add(mid, across, half), add(mid, across, -half)];
      }), { name: "hashed bond", color: bondColor });
    }
    if (order === 1) return strokes([pen(from, to)], { name: "bond", color: bondColor });
    const gap = length * 0.13;
    const shifted = (k: number, short = 0): Stroke => pen(add(add(from, across, k), dir, short), add(add(to, across, k), dir, -short));
    if (order === 3) return strokes([shifted(0), shifted(gap), shifted(-gap)], { name: "triple bond", color: bondColor });
    const ring = rings.find((x) => x.includes(a) && x.includes(b));
    // The second line goes inside a ring, or to the side the chain carries on; a lone double bond straddles.
    const others = ring ? ring.filter((i) => i !== a && i !== b) : [...around[a]!, ...around[b]!].filter((i) => i !== a && i !== b);
    const lean = others.reduce((s, i) => s + Math.sign((at[i]![0] - at[a]![0]) * across[0] + (at[i]![1] - at[a]![1]) * across[1]), 0);
    if (!ring && (around[a]!.length === 1 || around[b]!.length === 1 || lean === 0)) return strokes([shifted(gap / 2), shifted(-gap / 2)], { name: "double bond", color: bondColor });
    return strokes([pen(from, to), shifted(Math.sign(lean) * gap, length * 0.12)], { name: "double bond", color: bondColor });
  };
  const bondNodes = bonds.map(bondNode);

  // Lone pairs sit in the widest gaps left around each atom.
  const pairs: { node: NodeHandle; at: Point }[][] = atoms.map(() => []);
  if (lewisStyle || options.lonePairs) {
    atoms.forEach((a, i) => {
      const used = bonds.reduce((s, b) => s + (b.a === i || b.b === i ? b.order : 0), 0);
      const count = Math.floor(((VALENCE[a.element] ?? 0) - a.charge - used - a.hydrogens) / 2);
      const taken = around[i]!.map((j) => angle(unit(at[i]!, at[j]!)));
      if (hydrogenSide[i] !== null) taken.push(hydrogenSide[i]!);
      for (let k = 0; k < count; k++) {
        let best = -Math.PI / 2, widest = 0;
        const sorted = taken.map((t) => (t + Math.PI * 2) % (Math.PI * 2)).sort((x, y) => x - y);
        sorted.forEach((t, n) => {
          const span = (n + 1 < sorted.length ? sorted[n + 1]! : sorted[0]! + Math.PI * 2) - t;
          if (span > widest + 1e-6) [widest, best] = [span, t + span / 2];
        });
        taken.push(best);
        const out: Point = [Math.cos(best), Math.sin(best)];
        const centre = add(at[i]!, out, size * 0.64), side: Point = [-out[1], out[0]];
        const node = strokes([dot(add(centre, side, size * 0.13), size * 0.045), dot(add(centre, side, -size * 0.13), size * 0.045)], { fill: solid(lineColor), color: lineColor, name: "lone pair" });
        pairs[i]!.push({ node, at: centre });
      }
    });
  }

  // Written as a hand would: an atom, then the bonds leading on from it, each followed by its far atom.
  const order: NodeHandle[] = [];
  const done = new Set<NodeHandle>();
  const put = (node: NodeHandle) => {
    if (!done.has(node)) order.push(node);
    done.add(node);
  };
  const atomWithPairs = (i: number) => {
    put(labels[i]!);
    for (const p of pairs[i]!) put(p.node);
  };
  atoms.forEach((_, i) => {
    atomWithPairs(i);
    bonds.forEach((b, k) => {
      if (b.a !== i && b.b !== i || done.has(bondNodes[k]!)) return;
      put(bondNodes[k]!);
      atomWithPairs(b.a === i ? b.b : b.a);
    });
  });

  const extent = () => {
    const xs = [...at.map((p) => p[0]), ...boxes.flatMap((b) => (b ? [b.x, b.x + b.w] : []))];
    const ys = [...at.map((p) => p[1]), ...boxes.flatMap((b) => (b ? [b.y, b.y + b.h] : []))];
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  };
  const e = extent();
  if (bracketed) {
    const pad = size * 0.8, x0 = e.x0 - pad, x1 = e.x1 + pad, y0 = e.y0 - pad, y1 = e.y1 + pad, lip = size * 0.35;
    order.push(strokes([[[x0 + lip, y0], [x0, y0], [x0, y1], [x0 + lip, y1]], [[x1 - lip, y0], [x1, y0], [x1, y1], [x1 - lip, y1]]], { name: "brackets", color: lineColor }));
    const mark = text(`${Math.abs(netCharge) > 1 ? Math.abs(netCharge) : ""}${netCharge > 0 ? "+" : "-"}`, { size, name: "charge", color: letters });
    mark.data.x = x1 + 6;
    mark.data.y = y0 - mark.height / 2;
    order.push(mark);
  }
  if (options.label) {
    const caption = text(options.label, { size: BODY_SIZE, color: "ink" });
    caption.data.x = (e.x0 + e.x1) / 2 - caption.width / 2;
    caption.data.y = e.y1 + size * (bracketed ? 1.1 : 0.4);
    order.push(caption);
  }

  // Shifted so that `at` places the top left of the whole drawing.
  const low = order.map((n) => n.box());
  const dx = -Math.min(...low.map((b) => b.x), ...at.map((p) => p[0])), dy = -Math.min(...low.map((b) => b.y), ...at.map((p) => p[1]));
  for (const node of order) {
    node.data.x += dx;
    node.data.y += dy;
  }
  const moved = (p: Point): Point => [p[0] + dx, p[1] + dy];
  const node = group(order, { at: options.at, color: options.color, opacity: options.opacity, rotation: options.rotation, scale: options.scale, pen: options.pen, name: options.name ?? options.label ?? "molecule" }) as Molecule;

  const b = build();
  const list = drawn.get(b.scene) ?? [];
  drawn.set(b.scene, list);
  list.push({
    owner: node,
    lines: lines.map((l) => l.map(moved)),
    boxes: boxes.flatMap((x) => (x ? [{ ...x, x: x.x + dx, y: x.y + dy }] : [])),
  });
  labels.forEach((label, i) => sites.set(label, { kind: "atom", at: moved(at[i]!), radius: boxes[i] ? size * 0.55 : 6, owner: node }));
  bondNodes.forEach((n, k) => sites.set(n, { kind: "bond", at: moved([(at[bonds[k]!.a]![0] + at[bonds[k]!.b]![0]) / 2, (at[bonds[k]!.a]![1] + at[bonds[k]!.b]![1]) / 2]), radius: 8, owner: node }));
  for (const list2 of pairs) for (const p of list2) sites.set(p.node, { kind: "pair", at: moved(p.at), radius: size * 0.2, owner: node });

  const find = (ref: AtomRef): number => {
    let i = typeof ref === "number" ? ref : -1;
    if (typeof ref === "string") {
      const [element, nth = "1"] = ref.split(":");
      i = atoms.map((a, k) => ({ a, k })).filter((x) => x.a.element === element)[Number(nth) - 1]?.k ?? -1;
    }
    if (!atoms[i]) throw new Error(`${smiles} has no atom ${JSON.stringify(ref)}. Atoms are numbered from 0 to ${atoms.length - 1}, or named like "O" or "C:2".`);
    return i;
  };

  return Object.assign(node, {
    parts: { atoms: labels, bonds: bondNodes },
    enter: (seconds?: number) => node.write(seconds),
    exit: (seconds = 0.5) => node.fadeOut(seconds),
    atom: (ref: AtomRef) => labels[find(ref)]!,
    bond: (first: AtomRef, second: AtomRef) => {
      const i = find(first), j = find(second);
      const k = bonds.findIndex((x) => (x.a === i && x.b === j) || (x.a === j && x.b === i));
      if (k < 0) throw new Error(`${smiles} has no bond between those atoms`);
      return bondNodes[k]!;
    },
    lonePair: (ref: AtomRef, which = 0) => {
      const found = pairs[find(ref)]![which];
      if (!found) throw new Error(`That atom has no such lone pair${options.lonePairs || lewisStyle ? "" : ". Pass { lonePairs: true } to molecule()"}`);
      return found.node;
    },
  });
}

export function molecule(smiles: string, options: MoleculeOptions = {}): Molecule {
  return make(readStructure(smiles), smiles, options, false);
}

export function lewis(smiles: string, options: LewisOptions = {}): Molecule {
  return make(readStructure(smiles, true), smiles, options, true);
}
