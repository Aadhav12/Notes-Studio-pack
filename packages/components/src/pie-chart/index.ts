import type { NodeHandle } from "@notes/engine/build.ts";
import { circle, group, line, polygon, strokes } from "@notes/engine/studio.ts";
import type { Point } from "@notes/engine/pen.ts";
import { component, label, need, scale, type Common, type Component } from "../component.ts";
import { shade } from "../shade.ts";

export interface PieChartProps extends Common {
  data: { label: string; value: number }[];
}

export function pieChart(props: PieChartProps): Component<{ outline: NodeHandle; slices: NodeHandle[] }> {
  need(props.data, "pieChart()");
  const total = props.data.reduce((sum, d) => sum + d.value, 0);
  if (props.data.some((d) => !Number.isFinite(d.value) || d.value < 0) || !(total > 0)) throw new Error("pieChart() needs values of 0 or more that add up to something");
  const { size, u } = scale(props);
  const cx = 200 * u, cy = 148 * u, r = 88 * u;
  const on = (radius: number, a: number): Point => [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
  let a = -Math.PI / 2;
  const slices = props.data.map((d, i) => {
    const sweep = (2 * Math.PI * d.value) / total, from = a, steps = Math.max(2, Math.ceil(sweep * 8));
    a += sweep;
    const wedge: Point[] = [[cx, cy], ...Array.from({ length: steps + 1 }, (_, k) => on(r, from + (sweep * k) / steps))];
    const style = i % 4;
    const parts: NodeHandle[] = [];
    if (style < 2) parts.push(polygon(wedge, { fill: style ? "tint" : "ink", color: style ? "tint" : "ink" }));
    if (style === 2) {
      const lines = shade(wedge, 10 * u);
      if (lines.length) parts.push(strokes(lines, { color: "ink" }));
    }
    parts.push(line([cx, cy], on(r, from)));
    const mid = from + sweep / 2, c = Math.cos(mid);
    const anchor = Math.abs(c) < 0.25 ? "middle" : c > 0 ? "start" : "end";
    const [x, y] = on(r + 28 * u, mid);
    // Labels above the circle move up to leave room for their second line.
    const up = Math.sin(mid) < -0.85 ? 24 * u : 0;
    parts.push(
      line(on(r + 6 * u, mid), on(r + 20 * u, mid), { color: "ink" }),
      label(d.label, x, y + 2 * u - up, anchor, { size }),
      label(`${Math.round((100 * d.value) / total)}%`, x, y + 24 * u - up, anchor, { size: size * 0.9, color: "ink" }),
    );
    return group(parts, { name: d.label });
  });
  const outline = circle([cx, cy], r);
  return component("pie chart", props, [...slices, outline], { outline, slices });
}
