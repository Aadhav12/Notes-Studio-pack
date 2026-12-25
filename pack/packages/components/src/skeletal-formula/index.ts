import { extra } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { circle, line, polygon, strokes } from "@notes/engine/studio.ts";
import type { Point } from "@notes/engine/pen.ts";
import { component, label, need, scale, type Common } from "../component.ts";

export type Bond = [number, number] | [number, number, 1 | 2 | "wedge" | "hash"];
export interface SkeletalFormulaProps extends Common {
  /** Atom positions, in bond lengths. */
  atoms: [number, number][];
  bonds: Bond[];
  /** Text at an atom, by its index: { 3: "OH" }. */
  labels?: Record<number, string>;
  /** Indices of atoms to put a tinted disc behind. */
  tint?: number[];
  name?: string;
  /** Length of one bond, in the 20 px design. */
  scale?: number;
}

export function skeletalFormula(props: SkeletalFormulaProps) {
  need(props.atoms, "skeletalFormula() atoms");
  need(props.bonds, "skeletalFormula() bonds");
  const { size, u } = scale(props);
  const unit = (props.scale ?? 48) * u;
  const atoms = props.atoms.map(([x, y]): Point => [x * unit, y * unit]);
  const atom = (i: number) => {
    const at = atoms[i];
    if (!at) throw new Error(`skeletalFormula() has no atom ${i}`);
    return at;
  };
  const written = props.labels ?? {};
  const middle: Point = [atoms.reduce((s, a) => s + a[0], 0) / atoms.length, atoms.reduce((s, a) => s + a[1], 0) / atoms.length];

  const bonds = props.bonds.flatMap(([i, j, kind = 1]) => {
    let a = atom(i), b = atom(j);
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const d: Point = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    // Bonds stop short of a written atom.
    if (written[i]) a = [a[0] + d[0] * 13 * u, a[1] + d[1] * 13 * u];
    if (written[j]) b = [b[0] - d[0] * 13 * u, b[1] - d[1] * 13 * u];
    let n: Point = [-d[1], d[0]];
    const move = (p: Point, across: number, along = 0): Point => [p[0] + (n[0] * across + d[0] * along) * u, p[1] + (n[1] * across + d[1] * along) * u];
    if (kind === "wedge") return [polygon([a, move(b, 5), move(b, -5)], { fill: "text" })];
    if (kind === "hash") {
      return [strokes(Array.from({ length: 7 }, (_, k) => {
        const t = (k + 1) / 7;
        const at: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        return [move(at, 5 * t), move(at, -5 * t)];
      }))];
    }
    if (kind === 1) return [line(a, b)];
    if (written[i] || written[j]) return [line(move(a, -3), move(b, -3)), line(move(a, 3), move(b, 3), { color: "ink" })];
    // The second line of a ring's double bond lies inside the ring.
    if (n[0] * (middle[0] - a[0]) + n[1] * (middle[1] - a[1]) < 0) n = [-n[0], -n[1]];
    return [line(a, b), line(move(a, 7, 6), move(b, 7, -6), { color: "ink" })];
  });

  const labels = Object.entries(written).map(([key, value]) => {
    const i = Number(key), at = atom(i);
    const next = props.bonds.filter(([a, b]) => a === i || b === i).map(([a, b]) => atom(a === i ? b : a)[0]);
    const left = next.length > 0 && at[0] < next.reduce((s, x) => s + x, 0) / next.length - 2 * u && value.length > 1;
    const long = value.length > 1;
    return label(value, at[0] + (long ? (left ? 7 : -7) * u : 0), at[1] + 8 * u, long ? (left ? "end" : "start") : "middle", { size: 24 * u, color: "ink" });
  });

  const discs = (props.tint ?? []).map((i) => circle(atom(i), 20 * u, { fill: "tint", color: "tint" }));
  const bottom = Math.max(...atoms.map((a) => a[1])) + 46 * u;
  const name = props.name ? label(props.name, middle[0], bottom, "middle", { size, color: "ink" }) : null;
  const node = component("skeletal formula", props, [...discs, ...bonds, ...labels, ...(name ? [name] : [])], { bonds, labels, name });
  return Object.assign(node, {
    /** Rings an atom, by its index. */
    ring: (index: number, seconds?: number) => {
      const [x, y] = atom(index);
      return extra(node, circle([x, y], 22 * u, { color: "ink" })).write(seconds);
    },
  });
}
