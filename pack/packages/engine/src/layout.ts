// Layout helpers. They set where nodes are for the whole video; use moveTo to animate.
import { NodeHandle, build, type NodeOptions } from "./build.ts";
import type { Point } from "./pen.ts";
import { union } from "./build.ts";

export type Edge = "left" | "right" | "top" | "bottom" | "centerX" | "centerY";

function shift(node: NodeHandle, dx: number, dy: number) {
  node.data.x += dx;
  node.data.y += dy;
}

export function align(nodes: NodeHandle[], edge: Edge): void {
  const all = union(nodes.map((n) => n.box()));
  for (const node of nodes) {
    const b = node.box();
    const dx = edge === "left" ? all.x - b.x : edge === "right" ? all.x + all.w - b.x - b.w : edge === "centerX" ? all.x + all.w / 2 - b.x - b.w / 2 : 0;
    const dy = edge === "top" ? all.y - b.y : edge === "bottom" ? all.y + all.h - b.y - b.h : edge === "centerY" ? all.y + all.h / 2 - b.y - b.h / 2 : 0;
    shift(node, dx, dy);
  }
}

/** Equal gaps between the first and last node, which stay put. */
export function distribute(nodes: NodeHandle[], axis: "x" | "y"): void {
  if (nodes.length < 3) return;
  const size = axis === "x" ? "w" : "h";
  const sorted = [...nodes].sort((a, b) => a.box()[axis] - b.box()[axis]);
  const first = sorted[0]!.box(), last = sorted[sorted.length - 1]!.box();
  const used = sorted.reduce((sum, n) => sum + n.box()[size], 0);
  const gap = (last[axis] + last[size] - first[axis] - used) / (sorted.length - 1);
  let pos = first[axis];
  for (const node of sorted) {
    const d = pos - node.box()[axis];
    shift(node, axis === "x" ? d : 0, axis === "y" ? d : 0);
    pos += node.box()[size] + gap;
  }
}

export function stack(nodes: NodeHandle[], { at, gap = 20, direction = "down" }: { at?: Point; gap?: number; direction?: "down" | "right" } = {}): void {
  if (!nodes.length) return;
  const first = nodes[0]!.box();
  let [x, y] = at ?? [first.x, first.y];
  for (const node of nodes) {
    const b = node.box();
    shift(node, x - b.x, y - b.y);
    if (direction === "down") y += b.h + gap;
    else x += b.w + gap;
  }
}

export function grid(nodes: NodeHandle[], { at, columns, gap = 40 }: { at: Point; columns: number; gap?: number }): void {
  const w = Math.max(...nodes.map((n) => n.width)), h = Math.max(...nodes.map((n) => n.height));
  nodes.forEach((node, i) => {
    const b = node.box();
    shift(node, at[0] + (i % columns) * (w + gap) - b.x, at[1] + Math.floor(i / columns) * (h + gap) - b.y);
  });
}

export function nextTo(node: NodeHandle, target: NodeHandle, side: "left" | "right" | "above" | "below", gap = 30): void {
  const t = target.box(), b = node.box();
  const x = side === "left" ? t.x - gap - b.w : side === "right" ? t.x + t.w + gap : t.x + t.w / 2 - b.w / 2;
  const y = side === "above" ? t.y - gap - b.h : side === "below" ? t.y + t.h + gap : t.y + t.h / 2 - b.h / 2;
  shift(node, x - b.x, y - b.y);
}

/** Empty space in a row() or column(). */
export class Spacer {
  constructor(readonly size: number | null) {}
}

/** Exactly this much space between its neighbours, instead of the gap. With no size it takes up what is left over. */
export function spacer(size?: number): Spacer {
  if (size !== undefined && !(Number.isFinite(size) && size >= 0)) throw new Error("A spacer's size is 0 or more");
  return new Spacer(size ?? null);
}

export type LayoutItem = NodeHandle | Spacer;

export interface RowOptions extends NodeOptions {
  /** Space between neighbours. */
  gap?: number;
  align?: "top" | "center" | "bottom";
  /** How long the row is, for spacer() to fill. */
  width?: number;
}

export interface ColumnOptions extends NodeOptions {
  gap?: number;
  align?: "left" | "center" | "right";
  /** How tall the column is, for spacer() to fill. */
  height?: number;
}

/** Objects side by side, placed and animated as one. `at` is its top left. */
export function row(items: LayoutItem[], { width, align = "top", ...options }: RowOptions = {}): NodeHandle {
  return line("row", items, width, align === "top" ? 0 : align === "center" ? 0.5 : 1, options);
}

/** Objects one under another, placed and animated as one. `at` is its top left. */
export function column(items: LayoutItem[], { height, align = "left", ...options }: ColumnOptions = {}): NodeHandle {
  return line("column", items, height, align === "left" ? 0 : align === "center" ? 0.5 : 1, options);
}

/** `across` is where each object sits in the other direction: 0 at the start, 1 at the end. */
function line(kind: "row" | "column", items: LayoutItem[], length: number | undefined, across: number, { at, gap = 20, ...options }: NodeOptions & { gap?: number }): NodeHandle {
  const nodes = items.filter((item): item is NodeHandle => item instanceof NodeHandle);
  if (!nodes.length || items.some((item) => !(item instanceof NodeHandle || item instanceof Spacer))) {
    throw new Error(`${kind}() takes a list of objects and spacers, such as ${kind}([text("A"), spacer(80), text("B")])`);
  }
  for (const node of nodes) {
    if (node.attached) throw new Error(`Put "${node.data.name}" in its ${kind} before adding it`);
    if (node.target) throw new Error(`Add highlight() and around() in the scene, after the ${kind}`);
  }
  if (!(gap >= 0)) throw new Error("A gap is 0 or more");
  const along = kind === "row" ? "w" : "h", other = kind === "row" ? "h" : "w";
  // The gap goes only between two objects that touch: a spacer says its own distance.
  const gaps = items.map((item, i) => (item instanceof NodeHandle && items[i - 1] instanceof NodeHandle ? gap : 0));
  const fixed = items.reduce((sum, item, i) => sum + gaps[i]! + (item instanceof NodeHandle ? item.box()[along] : (item.size ?? 0)), 0);
  const flexible = items.filter((item) => item instanceof Spacer && item.size === null).length;
  if (flexible && length === undefined) throw new Error(`A spacer() with no size needs the ${kind} to have a ${kind === "row" ? "width" : "height"}`);
  if (length !== undefined && fixed > length) build().warnings.push(`A ${kind} is ${Math.ceil(fixed - length)} longer than its ${kind === "row" ? "width" : "height"}`);
  const fill = flexible ? Math.max(0, length! - fixed) / flexible : 0;
  const breadth = Math.max(...nodes.map((n) => n.box()[other]));

  let pos = 0;
  items.forEach((item, i) => {
    pos += gaps[i]!;
    if (item instanceof Spacer) {
      pos += item.size ?? fill;
      return;
    }
    const b = item.box();
    const side = (breadth - b[other]) * across;
    shift(item, (kind === "row" ? pos : side) - b.x, (kind === "row" ? side : pos) - b.y);
    pos += b[along];
  });

  const node = new NodeHandle({ kind: "group", content: `${kind} ${nodes.map((n) => n.data.id).join(" ")}`, name: kind, bounds: { x: 0, y: 0, w: 0, h: 0 } }, options, nodes);
  // Its box is the whole of what was laid out, spacers at either end included, so that it keeps them inside
  // another row or column.
  const size = kind === "row" ? { w: Math.max(pos, length ?? 0), h: breadth } : { w: breadth, h: Math.max(pos, length ?? 0) };
  node.data.bounds = { x: 0, y: 0, ...size };
  node.data.anchor = [size.w / 2, size.h / 2];
  const b = node.box();
  const [x, y] = at ?? [0, 0];
  shift(node, x - b.x, y - b.y);
  return node;
}
