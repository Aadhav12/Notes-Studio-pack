// diagram(): boxes joined by arrows, placed by ELK (SPEC 3).
import type { NodeHandle, NodeOptions } from "@notes/engine/build.ts";
import { rect, strokes, text } from "@notes/engine/studio.ts";
import { BODY_SIZE } from "@notes/engine/model.ts";
import type { Point } from "@notes/engine/pen.ts";
import { assemble, label, type Assembled } from "./assemble.ts";
import { layout, type Direction } from "./layout.ts";

export interface DiagramOptions extends NodeOptions {
  /** Each link is [from, to] or [from, to, label]. Boxes are made from the names used. */
  links: ([string, string] | [string, string, string])[];
  /** Other text for a box, or boxes with no links. */
  boxes?: Record<string, string>;
  direction?: Direction;
}
export type Diagram = Assembled & {
  /** The box with this name. */
  box(name: string): NodeHandle;
  /** The arrow from one box to another. */
  link(from: string, to: string): NodeHandle;
};

export function diagram(options: DiagramOptions): Diagram {
  const { links, direction = "right" } = options;
  const names = [...new Set([...links.flatMap(([a, b]) => [a, b]), ...Object.keys(options.boxes ?? {})])];
  if (!names.length) throw new Error("diagram() needs links or boxes");
  const words = (name: string) => options.boxes?.[name] ?? name;
  const sizes = names.map((id) => {
    const t = text(words(id));
    return { id, width: Math.round(t.width + 56), height: Math.round(t.height + 36) };
  });
  const placed = layout(sizes, links.map(([from, to]) => ({ from, to })), direction);

  const boxes = new Map<string, NodeHandle[]>();
  for (const { id, width, height } of sizes) {
    const [x, y] = placed.nodes[id]!;
    boxes.set(id, [rect(x, y, width, height, { name: id }), label(words(id), [x + width / 2, y + height / 2])]);
  }
  const arrows = links.map(([, , caption], i) => {
    const route = placed.edges[i] as Point[];
    // Straight runs and square corners: a smoothed curve would bulge at each turn.
    const tip = route.at(-1)!, back = route.at(-2)!;
    const heading = Math.atan2(tip[1] - back[1], tip[0] - back[0]);
    const barb = (turn: number): Point[] => [[tip[0] - 20 * Math.cos(heading + turn), tip[1] - 20 * Math.sin(heading + turn)], tip];
    const line = strokes([route, barb(0.5), barb(-0.5)], { color: "ink", name: "link" });
    if (caption === undefined) return [line];
    // Beside the middle of the longest run.
    let best = 0, longest = 0;
    for (let k = 1; k < route.length; k++) {
      const d = Math.hypot(route[k]![0] - route[k - 1]![0], route[k]![1] - route[k - 1]![1]);
      if (d > longest) [longest, best] = [d, k];
    }
    const a = route[best - 1]!, b = route[best]!;
    const flat = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]);
    const mid: Point = [(a[0] + b[0]) / 2 + (flat ? 0 : 12), (a[1] + b[1]) / 2 - (flat ? 8 : 0)];
    return [line, label(caption, mid, flat ? 0.5 : 0, flat ? 1 : 0.5, { size: BODY_SIZE * 0.8, color: "ink" })];
  });

  // Written in reading order: each box, then the arrows that leave it.
  const order = names.flatMap((id) => [...boxes.get(id)!, ...links.flatMap(([from], i) => (from === id ? arrows[i]! : []))]);
  const { node } = assemble(order, options, "diagram");
  return Object.assign(node, {
    box: (name: string) => {
      const found = boxes.get(name);
      if (!found) throw new Error(`The diagram has no box "${name}"`);
      return found[0]!;
    },
    link: (from: string, to: string) => {
      const i = links.findIndex((l) => l[0] === from && l[1] === to);
      if (i < 0) throw new Error(`There is no arrow from "${from}" to "${to}"`);
      return arrows[i]![0]!;
    },
  }) as Diagram;
}
