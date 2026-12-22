import type { NodeHandle } from "@notes/engine/build.ts";
import { arrow, text } from "@notes/engine/studio.ts";
import { component, scale, type Common, type Component } from "../component.ts";

export interface LabelArrowProps extends Common {
  text: string;
  /** Which way the arrow points. */
  direction?: "left" | "right";
}

export function labelArrow(props: LabelArrowProps): Component<{ arrow: NodeHandle; text: NodeHandle }> {
  const { size, u } = scale(props);
  const left = props.direction !== "right";
  const words = text(props.text, { size, color: "ink" });
  const x0 = left ? 0 : words.width + 12 * u;
  const curve = (left ? [[92, 12], [70, 8], [50, 34], [10, 38]] : [[8, 12], [30, 8], [50, 34], [90, 38]]) as [number, number][];
  const pointer = arrow(curve.map(([x, y]) => [x0 + x * u, y * u]));
  words.data.x = left ? 104 * u : 0;
  words.data.y = 12 * u - words.height / 2;
  return component("label arrow", props, [words, pointer], { arrow: pointer, text: words });
}
