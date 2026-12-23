// Layout helpers. They set where nodes are for the whole video; use moveTo to animate.
import type { NodeHandle } from "./build.ts";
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
