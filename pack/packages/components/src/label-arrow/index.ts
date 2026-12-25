import { hide } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { group, strokes, text, circle } from "@notes/engine/studio.ts";
import type { Point } from "@notes/engine/pen.ts";
import { scale, type Common } from "../component.ts";

export interface LabelArrowProps extends Common {
  text: string;
  /** What is being labelled: the line ends exactly here. */
  point?: Point;
  /** false leaves a plain line, without the arrow head. */
  head?: boolean;
}

/** A label and a straight line from it to a point. `at` is the label's top left. */
export function labelArrow(props: LabelArrowProps) {
  const { size, u } = scale(props);
  const [x, y] = props.at ?? [0, 0];
  const words = text(props.text, { size, color: "ink", at: [x, y] });
  const { width: w, height: h } = words;
  const to = props.point ?? [x + w + 110 * u, y + h + 70 * u];

  // The line leaves the edge of the label on the side facing the point.
  const cx = x + w / 2, cy = y + h / 2, dx = to[0] - cx, dy = to[1] - cy;
  // The box of a line of text has room above and below its letters, so it is trimmed to meet them.
  const gap = 3 * u, trim = size * 0.15;
  const out = Math.min((w / 2 + gap) / Math.abs(dx), (h / 2 - trim + gap) / Math.abs(dy));
  if (!(out < 1)) throw new Error(`labelArrow "${props.text}": its point is under the label. Move at or point further apart`);
  const from: Point = [cx + dx * out, cy + dy * out];
  const angle = Math.atan2(dy, dx), head = 16 * u;
  const barb = (side: number): Point => [to[0] - head * Math.cos(angle + side), to[1] - head * Math.sin(angle + side)];
  const pointer = strokes([[from, to], ...(props.head === false ? [] : [[barb(0.45), to, barb(-0.45)]])], { color: "ink" });

  // Grouped by hand: component() would shift points left of or above [0, 0], as a drawing has.
  const shown = group([words, pointer]);
  const spot = circle(to, 13 * u, { color: "ink" });
  hide(spot);
  const node = group([shown, spot], { pen: props.accent, opacity: props.opacity, name: props.name ?? "label arrow" });
  return Object.assign(node, {
    parts: { arrow: pointer, text: words },
    enter: (seconds?: number) => shown.write(seconds),
    /** Rings what the arrow points at. */
    point: (seconds?: number) => spot.write(seconds),
    exit: (seconds = 0.5) => node.fadeOut(seconds),
  });
}
