import type { NodeHandle } from "@notes/engine/build.ts";
import { line, text } from "@notes/engine/studio.ts";
import { component, scale, type Common, type Component } from "../component.ts";

export interface DividerProps extends Common {
  label?: string;
  width?: number;
}

export function divider(props: DividerProps = {}): Component<{ lines: NodeHandle[]; label: NodeHandle | null }> {
  const { size, u } = scale(props);
  const width = props.width ?? 640 * u;
  const label = props.label ? text(props.label, { size, color: "ink" }) : null;
  const y = label ? label.height / 2 : 4 * u;
  const rule = (from: number, to: number) => line([from, y], [to, y], { color: "rule" });
  let lines: NodeHandle[];
  if (label) {
    label.data.x = (width - label.width) / 2;
    lines = [rule(0, label.data.x - 16 * u), rule(label.data.x + label.width + 16 * u, width)];
  } else lines = [rule(0, width)];
  return component("divider", props, label ? [lines[0]!, label, lines[1]!] : lines, { lines, label });
}
