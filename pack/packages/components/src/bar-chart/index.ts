import type { NodeHandle } from "@notes/engine/build.ts";
import { group, hatch, line, rect, title } from "@notes/engine/studio.ts";
import { component, label, scale, type Common, type Component } from "../component.ts";

export interface BarChartProps extends Common {
  data: { label: string; value: number }[];
  unit?: string;
  /** Index of the bar to pick out with shading. */
  highlight?: number;
  horizontal?: boolean;
  title?: string;
  max?: number;
}

export function barChart(props: BarChartProps): Component<{ title: NodeHandle | null; axis: NodeHandle; bars: NodeHandle[] }> {
  const { size, u } = scale(props);
  const data = props.data;
  if (!data.length || data.some((d) => !Number.isFinite(d.value) || d.value < 0)) throw new Error("barChart() needs data with values of 0 or more");
  const max = props.max || Math.max(...data.map((d) => d.value)) || 1;
  const unit = props.unit ?? "";
  const heading = props.title ? title(props.title, { size: size * 1.35 }) : null;
  const top = heading ? heading.height + 14 * u : 0;
  const words = { size };

  const bar = (x: number, y: number, w: number, h: number, picked: boolean) => [
    rect(x, y, w, h, { fill: "tint", color: picked ? "ink" : "text" }),
    ...(picked ? [hatch(x, y, w, h, { gap: 9 * u })] : []),
  ];

  let axis: NodeHandle;
  let bars: NodeHandle[];
  if (props.horizontal) {
    // Category labels take the width of the longest, so measure them first.
    const names = data.map((d) => label(d.label, 0, 0, "end", words));
    const left = Math.max(...names.map((n) => n.width)) + 14 * u;
    const span = 520 * u - left - 80 * u;
    bars = data.map((d, i) => {
      const y = top + (8 + i * 46) * u, w = Math.max(3 * u, (span * d.value) / max), picked = i === props.highlight;
      const name = names[i]!;
      name.data.x += left - 12 * u;
      name.data.y += y + 22 * u;
      const value = label(`${d.value}${unit}`, left + w + 12 * u, y + 22 * u, "start", { ...words, color: picked ? "ink" : "text" });
      return group([name, ...bar(left, y, w, 30 * u, picked), value], { name: d.label });
    });
    axis = line([left, top], [left, top + (data.length * 46 + 8) * u]);
  } else {
    const chartW = Math.max(300, data.length * 92 + 20) * u, base = top + 226 * u;
    bars = data.map((d, i) => {
      const x = (24 + i * 92) * u, h = Math.max(3 * u, (180 * u * d.value) / max), picked = i === props.highlight;
      const name = label(d.label, x + 28 * u, base + 28 * u, "middle", { ...words, color: "ink" });
      const value = label(`${d.value}${unit}`, x + 28 * u, base - h - 10 * u, "middle", { ...words, color: picked ? "ink" : "text" });
      return group([name, ...bar(x, base - h, 56 * u, h, picked), value], { name: d.label });
    });
    axis = line([8 * u, base], [chartW - 8 * u, base]);
  }
  return component("bar chart", props, [...(heading ? [heading] : []), axis, ...bars], { title: heading, axis, bars });
}
