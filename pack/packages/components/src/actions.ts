// What the components' own animations are built from.
import { adopt, type Animation, type NodeHandle } from "@notes/engine/build.ts";
import { all, highlight, sequence } from "@notes/engine/studio.ts";
import type { Point, Stroke } from "@notes/engine/pen.ts";

const shifts = new WeakMap<NodeHandle, Point>();
export const shifted = (root: NodeHandle, by: Point) => void shifts.set(root, by);

export function hide(node: NodeHandle): void {
  node.data.hidden = true;
  node.children.forEach(hide);
}

/** Adds something that stays blank until it is written. It is placed as the component's own children were. */
export function extra(root: NodeHandle, node: NodeHandle): NodeHandle {
  const [x, y] = shifts.get(root) ?? [0, 0];
  node.data.x -= x;
  node.data.y -= y;
  hide(node);
  adopt(root, node);
  return node;
}

/** Checks the number of an item. */
export function item(i: number, count: number, what: string): number {
  if (!Number.isInteger(i) || i < 0 || i >= count) throw new Error(`Give the ${what}'s number, from 0 to ${count - 1}`);
  return i;
}

/** Numbers for a one-off change to each item: the one asked for, or else the next not yet changed. */
export function each(count: number, what: string, done: number[] = []) {
  const used = new Set(done);
  return (index?: number): number => {
    const i = index ?? Array.from({ length: count }, (_, k) => k).find((k) => !used.has(k));
    if (i === undefined) throw new Error(`Every ${what} is already done`);
    item(i, count, what);
    if (used.has(i)) throw new Error(`The ${what} ${i} is already done`);
    used.add(i);
    return i;
  };
}

/** Fades all but one back. Without a number, brings them all up again. */
export const focusOn = (nodes: NodeHandle[], what: string) => (index?: number, seconds = 0.5): Animation => {
  if (index !== undefined) item(index, nodes.length, what);
  return all(...nodes.map((n, k) => n.fadeTo(index === undefined || k === index ? 1 : 0.3, seconds)));
};

export const pop = (node: NodeHandle, seconds = 0.5) => sequence(node.scaleTo(1.18, seconds / 2), node.scaleTo(1, seconds / 2));

/** One thing fades while another is written in its place. */
export const swap = (old: NodeHandle, next: NodeHandle, seconds?: number) => sequence(old.fadeTo(0, 0.2), next.write(seconds));

/** A highlighter swipe for a text of the component, blank until written. */
export function swipeFor(target: NodeHandle, words?: string): NodeHandle {
  const mark = highlight(target, words ? { words } : {});
  mark.target = null;
  mark.data.x = target.data.x;
  mark.data.y = target.data.y;
  hide(mark);
  return mark;
}

/** Blends a drawn shape into another with the same strokes and points. */
export function reshape(node: NodeHandle, strokes: Stroke[], seconds = 1): Animation {
  const keys = (node.data.keys ??= []);
  keys.push(strokes);
  return node.morphTo(keys.length - 1, keys.length, seconds);
}

export const mapped = (strokes: Stroke[], to: (p: Point) => Point): Stroke[] => strokes.map((s) => s.map(to));
