import { item } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { circle, group, line, polygon, strokes, all } from "@notes/engine/studio.ts";
import type { Point } from "@notes/engine/pen.ts";
import { component, label, need, scale, type Common } from "../component.ts";
import { shade } from "../shade.ts";

export interface PieChartProps extends Common {
  data: { label: string; value: number }[];
}

export function pieChart(props: PieChartProps) {
  need(props.data, "pieChart()");
  const total = props.data.reduce((sum, d) => sum + d.value, 0);
  if (props.data.some((d) => !Number.isFinite(d.value) || d.value < 0) || !(total > 0)) throw new Error("pieChart() needs values of 0 or more that add up to something");
  const { size, u } = scale(props);
  const cx = 200 * u, cy = 148 * u, r = 88 * u;
  const on = (radius: number, a: number): Point => [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
  let a = -Math.PI / 2;
  const middles: number[] = [];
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
    middles.push(mid);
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
  const node = component("pie chart", props, [...slices, outline], { outline, slices });
  const home = slices.map((s): Point => [s.data.x, s.data.y]);
  const move = (index: number | null, seconds: number) => all(outline.fadeTo(index === null ? 1 : 0.25, seconds), ...slices.map((s, i) => {
    const out = i === index ? 18 * u : 0;
    return s.moveTo([home[i]![0] + out * Math.cos(middles[i]!), home[i]![1] + out * Math.sin(middles[i]!)], seconds);
  }));
  return Object.assign(node, {
    /** Slides one slice out, and any other back. */
    pull: (index: number, seconds = 0.6) => move(item(index, slices.length, "slice"), seconds),
    close: (seconds = 0.6) => move(null, seconds),
  });
}
