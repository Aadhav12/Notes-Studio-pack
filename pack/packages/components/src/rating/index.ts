import type { NodeHandle } from "@notes/engine/build.ts";
import { circle, text } from "@notes/engine/studio.ts";
import { component, scale, type Common, type Component } from "../component.ts";

export interface RatingProps extends Common {
  value: number;
  max?: number;
  label?: string;
}

export function rating(props: RatingProps): Component<{ label: NodeHandle; marks: NodeHandle[]; reading: NodeHandle }> {
  const { size, u } = scale(props);
  const max = Math.max(1, Math.min(12, Math.round(props.max ?? 5)));
  const value = Math.max(0, Math.min(max, props.value || 0));
  const label = text(props.label ?? "", { size });
  const start = label.width ? label.width + 12 * u : 0, y = label.height / 2;
  const marks = Array.from({ length: max }, (_, i) => {
    const on = i < value;
    return circle([start + (17 + i * 32) * u, y], 11 * u, { color: on ? "ink" : "rule", ...(on && { fill: "ink" }) });
  });
  const reading = text(`${value} / ${max}`, { size: size * 0.85, color: "ink" });
  reading.data.x = start + (max * 32 + 16) * u;
  reading.data.y = y - reading.height / 2;
  return component("rating", props, [label, ...marks, reading], { label, marks, reading });
}
