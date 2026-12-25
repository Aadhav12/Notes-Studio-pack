import { focusOn } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { group, hatch, line, rect } from "@notes/engine/studio.ts";
import { component, label, need, scale, type Common } from "../component.ts";

export interface SplitBarProps extends Common {
  parts: { label: string; value: number }[];
  width?: number;
}

export function splitBar(props: SplitBarProps) {
  need(props.parts, "splitBar()");
  const total = props.parts.reduce((sum, d) => sum + d.value, 0);
  if (props.parts.some((d) => !Number.isFinite(d.value) || d.value < 0) || !(total > 0)) throw new Error("splitBar() needs values of 0 or more that add up to something");
  const { size, u } = scale(props);
  const width = props.width ?? 480 * u;
  let x = 4 * u;
  const segments = props.parts.map((d, i) => {
    const w = ((width - 8 * u) * d.value) / total, y = 6 * u, h = 38 * u;
    const parts: NodeHandle[] = [];
    if (i % 3 < 2 && w > 1) parts.push(rect(x, y, w, h, { fill: "tint", color: "tint" }));
    if (i % 3 === 0 && w > 1) parts.push(hatch(x, y, w, h, { gap: 9 * u }));
    if (i) parts.push(line([x, 4 * u], [x, 46 * u]));
    parts.push(label(d.label, x + w / 2, 72 * u, "middle", { size }), label(`${Math.round((100 * d.value) / total)}%`, x + w / 2, 96 * u, "middle", { size: size * 0.9, color: "ink" }));
    x += w;
    return group(parts, { name: d.label });
  });
  const outline = rect(4 * u, 6 * u, width - 8 * u, 38 * u);
  const node = component("split bar", props, [...segments, outline], { outline, segments });
  return Object.assign(node, { focus: focusOn(segments, "part") });
}
