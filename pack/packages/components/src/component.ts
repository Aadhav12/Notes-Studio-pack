// What every component shares. A component is a group of ordinary nodes with named parts.
import type { NodeHandle, Animation } from "@notes/engine/build.ts";
import { circle, group, sequence, strokes, text } from "@notes/engine/studio.ts";
import { BODY_SIZE } from "@notes/engine/model.ts";
import type { Point } from "@notes/engine/pen.ts";
import type { PenId } from "@notes/tokens";
import { hide, shifted } from "./actions.ts";

export interface Common {
  /** Top left, in scene units. */
  at?: Point;
  /** Body text size; everything else in the component follows from it. The pen width does not change. */
  size?: number;
  /** A pen colour of its own, instead of the video's. */
  accent?: PenId;
  opacity?: number;
  name?: string;
}

export type Component<P> = NodeHandle & {
  parts: P;
  /** Draws the whole component, part after part. Without a duration it takes as long as a hand would. */
  enter(seconds?: number): Animation;
  exit(seconds?: number): Animation;
};

/**
 * `children` are in drawing order, positioned from the component's top left. Those in `later`
 * stay blank when it enters, until the component writes them itself.
 */
export function component<P>(name: string, options: Common, children: NodeHandle[], parts: P, later: NodeHandle[] = []): Component<P> {
  // Anything reaching past the top left is moved back inside, so `at` means what it says.
  const left = Math.min(0, ...children.map((c) => c.box().x)), top = Math.min(0, ...children.map((c) => c.box().y));
  for (const child of children) {
    child.data.x -= left;
    child.data.y -= top;
  }
  const node = group(children, { at: options.at, pen: options.accent, opacity: options.opacity, name: options.name ?? name });
  shifted(node, [left, top]);
  for (const item of later) hide(item);
  return Object.assign(node, {
    parts,
    enter: (seconds?: number) => {
      const first = shown(node);
      if (first.length === 1 && first[0] === node) return node.write(seconds);
      const total = first.reduce((sum, c) => sum + c.naturalSeconds(), 0) || 1;
      return sequence(...first.map((c) => c.write(seconds === undefined ? undefined : (seconds * c.naturalSeconds()) / total)));
    },
    exit: (seconds = 0.5) => node.fadeOut(seconds),
  });
}

/** What entering draws: everything but what waits for an animation, in as large pieces as there are. */
function shown(node: NodeHandle): NodeHandle[] {
  if (node.data.hidden) return [];
  const blank = (n: NodeHandle): boolean => !!n.data.hidden || n.children.some(blank);
  return blank(node) ? node.children.flatMap(shown) : [node];
}

export function need(list: readonly unknown[], what: string): void {
  if (!Array.isArray(list) || !list.length) throw new Error(`${what} needs a list with something in it`);
}

/** A filled dot. */
export const dot = (x: number, y: number, r: number) => circle([x, y], r, { fill: "ink", color: "ink" });

export const tick = (x: number, y: number, k: number) =>
  strokes([[[x - 7 * k, y], [x - 2 * k, y + 6 * k], [x + 9 * k, y - 9 * k]]], { color: "ink" });

/** Dashes from one point to another. */
export function dashes(a: Point, b: Point, step: number, color: "text" | "ink" | "rule" = "ink"): NodeHandle {
  const count = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
  const at = (t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return strokes(Array.from({ length: count }, (_, i) => [at(i / count), at((i + 0.58) / count)]), { color });
}

/** Text centred on a point, wrapping within `width`. */
export function centred(value: string, x: number, y: number, width: number, options: Parameters<typeof text>[1] = {}): NodeHandle {
  const node = text(value, { ...options, width, align: "center" });
  node.data.x = x - width / 2;
  node.data.y = y - node.height / 2;
  return node;
}

/** The body size, and `u`, one pixel of the Notes Kit's 20 px design at that size. */
export function scale(options: Common): { size: number; u: number } {
  const size = options.size ?? BODY_SIZE;
  return { size, u: size / 20 };
}

export const stacked = (nodes: NodeHandle[]) => nodes.reduce((y, n) => Math.max(y, n.box().y + n.box().h), 0);

/** Text placed by its baseline, as a label in a drawing is. */
export function label(value: string, x: number, baseline: number, anchor: "start" | "middle" | "end", options: Parameters<typeof text>[1] = {}): NodeHandle {
  const node = text(value, options);
  const line = node.data.text!.lines[0]!;
  node.data.x = x - (anchor === "middle" ? node.data.bounds.w / 2 : anchor === "end" ? node.data.bounds.w : 0);
  node.data.y = baseline - line.baseline;
  return node;
}
