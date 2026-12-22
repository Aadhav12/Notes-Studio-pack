// What every component shares. A component is a group of ordinary nodes with named parts.
import type { NodeHandle, Animation } from "@notes/engine/build.ts";
import { group, text } from "@notes/engine/studio.ts";
import { BODY_SIZE } from "@notes/engine/model.ts";
import type { Point } from "@notes/engine/pen.ts";
import type { PenId } from "@notes/tokens";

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

/** `children` are in drawing order, positioned from the component's top left. */
export function component<P>(name: string, options: Common, children: NodeHandle[], parts: P): Component<P> {
  const node = group(children, { at: options.at, pen: options.accent, opacity: options.opacity, name: options.name ?? name });
  return Object.assign(node, {
    parts,
    enter: (seconds?: number) => node.write(seconds),
    exit: (seconds = 0.5) => node.fadeOut(seconds),
  });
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
