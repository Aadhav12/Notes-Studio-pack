// circuit(): components between points of a grid, with dots where wires join (SPEC 5, later diagrams).
import type { NodeHandle, NodeOptions } from "@notes/engine/build.ts";
import { strokes } from "@notes/engine/studio.ts";
import { BODY_SIZE } from "@notes/engine/model.ts";
import type { Point, Stroke } from "@notes/engine/pen.ts";
import { assemble, label, type Assembled } from "./assemble.ts";

export type PartKind = "wire" | "resistor" | "capacitor" | "inductor" | "battery" | "source" | "lamp" | "switch" | "diode" | "ammeter" | "voltmeter" | "ground";
export type Part = [kind: PartKind, from: [number, number], to: [number, number], label?: string];
export interface CircuitOptions extends NodeOptions {
  parts: Part[];
  /** The length of one grid step. */
  unit?: number;
}
export type Circuit = Assembled & {
  /** A part by its number in the list, or by its label. */
  part(ref: number | string): NodeHandle;
};

const circlePoints = (r: number, x = 0): Stroke => Array.from({ length: 21 }, (_, i): Point => [x + r * Math.cos((i * Math.PI) / 10), r * Math.sin((i * Math.PI) / 10)]);

/** Each symbol, drawn along the x axis about the origin: half its length, its lines, and a letter inside. */
function symbol(kind: PartKind): { half: number; lines: Stroke[]; letter?: string } {
  switch (kind) {
    case "wire": return { half: 0, lines: [] };
    case "resistor": return { half: 48, lines: [[[-48, 0], [-40, -18], [-24, 18], [-8, -18], [8, 18], [24, -18], [40, 18], [48, 0]]] };
    case "capacitor": return { half: 9, lines: [[[-9, -30], [-9, 30]], [[9, -30], [9, 30]]] };
    case "battery": return { half: 10, lines: [[[-10, -34], [-10, 34]], [[10, -18], [10, 18]]] };
    case "inductor": return { half: 48, lines: [Array.from({ length: 33 }, (_, i): Point => [-48 + i * 3, -18 * Math.abs(Math.sin((i * Math.PI) / 8))])] };
    case "source": return { half: 32, lines: [circlePoints(32), Array.from({ length: 13 }, (_, i): Point => [-18 + i * 3, -10 * Math.sin((i * Math.PI) / 6)])] };
    case "lamp": return { half: 30, lines: [circlePoints(30), [[-21, -21], [21, 21]], [[-21, 21], [21, -21]]] };
    case "switch": return { half: 36, lines: [circlePoints(5, -31), circlePoints(5, 31), [[-27, -3], [26, -30]]] };
    case "diode": return { half: 22, lines: [[[-22, -22], [-22, 22], [22, 0], [-22, -22]], [[22, -22], [22, 22]]] };
    case "ammeter": return { half: 32, lines: [circlePoints(32)], letter: "A" };
    case "voltmeter": return { half: 32, lines: [circlePoints(32)], letter: "V" };
    case "ground": return { half: 0, lines: [] };
  }
  throw new Error(`circuit() has no part called "${String(kind)}"`);
}

export function circuit(options: CircuitOptions): Circuit {
  const { parts, unit = 220 } = options;
  if (!parts?.length) throw new Error("circuit() needs a list of parts");
  const ends = new Map<string, { at: Point; count: number }>();
  const nodes: NodeHandle[][] = parts.map(([kind, from, to, text]) => {
    const a: Point = [from[0] * unit, from[1] * unit], b: Point = [to[0] * unit, to[1] * unit];
    for (const p of kind === "ground" ? [a] : [a, b]) {
      const end = ends.get(String(p)) ?? { at: p, count: 0 };
      end.count++;
      ends.set(String(p), end);
    }
    if (kind === "ground") {
      const lines: Stroke[] = [[a, [a[0], a[1] + 34]], ...[30, 19, 8].map((w, i): Stroke => [[a[0] - w, a[1] + 34 + i * 12], [a[0] + w, a[1] + 34 + i * 12]])];
      return [strokes(lines, { name: "ground" })];
    }
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const s = symbol(kind);
    if (length < s.half * 2 + 10) throw new Error(`A ${kind} needs its two points further apart`);
    const u: Point = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const turn = ([x, y]: Point): Point => [mid[0] + x * u[0] - y * u[1], mid[1] + x * u[1] + y * u[0]];
    const lines: Stroke[] = s.half
      ? [[a, turn([-s.half, 0])], ...s.lines.map((l) => l.map(turn)), [turn([s.half, 0]), b]]
      : [[a, b]];
    const out = [strokes(lines, { name: kind })];
    if (s.letter) out.push(label(s.letter, mid));
    // Above a flat part, to the right of an upright one.
    const flat = Math.abs(u[0]) >= Math.abs(u[1]);
    if (text) out.push(label(text, flat ? [mid[0], mid[1] - 38] : [mid[0] + 44, mid[1]], flat ? 0.5 : 0, flat ? 1 : 0.5, { size: BODY_SIZE * 0.85, color: "ink" }));
    return out;
  });
  const dots = [...ends.values()].filter((e) => e.count > 2).map((e) => strokes([circlePoints(7).map(([x, y]): Point => [x + e.at[0], y + e.at[1]])], { fill: "text", name: "junction" }));

  const { node } = assemble([...nodes.flat(), ...dots], options, "circuit");
  return Object.assign(node, {
    part: (ref: number | string) => {
      const i = typeof ref === "number" ? ref : parts.findIndex((p) => p[3] === ref);
      if (!nodes[i]) throw new Error(`The circuit has no part ${JSON.stringify(ref)}`);
      return nodes[i]![0]!;
    },
  }) as Circuit;
}
