// What the diagram builders share: labelled parts, gathered into one object that draws itself in order.
import type { Animation, NodeHandle, NodeOptions } from "@notes/engine/build.ts";
import { group, text, } from "@notes/engine/studio.ts";
import type { TextOptions } from "@notes/engine/build.ts";
import type { Point } from "@notes/engine/pen.ts";

export type Assembled = NodeHandle & { enter(seconds?: number): Animation; exit(seconds?: number): Animation };

/** Text placed by a point on it: `ax` and `ay` are 0 at its left or top, 1 at its right or bottom. */
export function label(value: string, at: Point, ax = 0.5, ay = 0.5, options: TextOptions = {}): NodeHandle {
  const node = text(value, options);
  node.data.x = at[0] - node.width * ax;
  node.data.y = at[1] - node.height * ay;
  return node;
}

/** Shifts the parts so that `at` places the top left of the whole drawing, then groups them. */
export function assemble(parts: NodeHandle[], options: NodeOptions, name: string, natural?: number): { node: Assembled; dx: number; dy: number } {
  const boxes = parts.map((n) => n.box());
  const dx = -Math.min(...boxes.map((b) => b.x)), dy = -Math.min(...boxes.map((b) => b.y));
  for (const part of parts) {
    part.data.x += dx;
    part.data.y += dy;
  }
  const node = group(parts, { at: options.at, color: options.color, opacity: options.opacity, rotation: options.rotation, scale: options.scale, pen: options.pen, name: options.name ?? name }) as Assembled;
  node.enter = (seconds?: number) => node.write(seconds ?? natural);
  node.exit = (seconds = 0.5) => node.fadeOut(seconds);
  return { node, dx, dy };
}
