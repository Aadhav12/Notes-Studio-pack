import type { NodeHandle } from "@notes/engine/build.ts";
import { line, text, title, sequence } from "@notes/engine/studio.ts";
import { component, scale, type Common } from "../component.ts";

export interface EquationProps extends Common {
  /** What stands before the equals sign. */
  left?: string;
  top: string;
  bottom: string;
  times?: string;
  result?: string;
}

export function equation(props: EquationProps) {
  const { size, u } = scale(props);
  const top = text(props.top, { size }), bottom = text(props.bottom, { size });
  const left = props.left ? text(`${props.left} =`, { size }) : null;
  const x = left ? left.width + 12 * u : 0, w = Math.max(top.width, bottom.width) + 16 * u;
  const y = top.height + 4 * u;
  top.data.x = x + (w - top.width) / 2;
  bottom.data.x = x + (w - bottom.width) / 2;
  bottom.data.y = y + 4 * u;
  const bar = line([x, y], [x + w, y]);
  const beside = (node: NodeHandle, at: number) => {
    node.data.x = at;
    node.data.y = y - node.height / 2;
  };
  if (left) beside(left, 0);
  const times = props.times ? text(`× ${props.times}`, { size }) : null;
  if (times) beside(times, x + w + 12 * u);
  const result = props.result ? title(`==\\= ${props.result}==`, { size: size * 1.7, color: "text", at: [0, bottom.box().y + bottom.height + 10 * u] }) : null;
  const parts = [left, top, bar, bottom, times, result].filter((p): p is NodeHandle => p !== null);
  const node = component("equation", props, parts, { left, top, bar, bottom, times, result }, result ? [result] : []);
  return Object.assign(node, {
    /** Writes the answer. */
    solve: (seconds?: number) => sequence(...(result ? [result.write(seconds)] : [])),
  });
}
