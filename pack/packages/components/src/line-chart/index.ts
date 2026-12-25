import { extra, focusOn, item } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { arrow, circle, group, line, path, sequence } from "@notes/engine/studio.ts";
import type { Point } from "@notes/engine/pen.ts";
import { component, dashes, dot, label, need, scale, type Common } from "../component.ts";

export interface LineChartProps extends Common {
  series: { name?: string; points: [number, number][] }[];
  xTicks?: number[];
  yTicks?: number[];
  xLabel?: string;
  yLabel?: string;
  /** Top of the y axis, which starts at 0. */
  max?: number;
}

export function lineChart(props: LineChartProps) {
  need(props.series, "lineChart()");
  for (const s of props.series) need(s.points, "lineChart() points");
  const { size, u } = scale(props);
  const every = props.series.flatMap((s) => s.points);
  if (every.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y) || y < 0)) throw new Error("lineChart() points are numbers, with y of 0 or more");
  const x0 = Math.min(...every.map((p) => p[0])), x1 = Math.max(...every.map((p) => p[0]));
  const y1 = props.max || Math.max(...every.map((p) => p[1])) || 1;
  const W = 460, L = 54, B = 246;
  const X = (v: number) => (L + 14 + ((W - L - 90) * (v - x0)) / (x1 - x0 || 1)) * u;
  const Y = (v: number) => (B - 4 - (200 * v) / y1) * u;
  const small = { size: size * 0.9 };

  const marks: NodeHandle[] = [
    arrow([[L * u, (B + 4) * u], [L * u, 18 * u]], { color: "text" }),
    arrow([[(L - 4) * u, B * u], [(W - 22) * u, B * u]], { color: "text" }),
  ];
  for (const t of props.xTicks ?? []) marks.push(line([X(t), B * u], [X(t), (B + 7) * u]), label(String(t), X(t), (B + 28) * u, "middle", small));
  for (const t of props.yTicks ?? []) marks.push(line([(L - 7) * u, Y(t)], [L * u, Y(t)]), label(String(t), (L - 12) * u, Y(t) + 6 * u, "end", small));
  if (props.yLabel) marks.push(label(props.yLabel, (L + 14) * u, 22 * u, "start", { ...small, color: "ink" }));
  if (props.xLabel) marks.push(label(props.xLabel, (W - 24) * u, (B + 52) * u, "end", { ...small, color: "ink" }));
  const axes = group(marks, { name: "axes" });

  const series = props.series.map((s, i) => {
    const points = s.points.map(([x, y]): Point => [X(x), Y(y)]);
    const stroke: NodeHandle[] = [];
    if (points.length > 1) {
      if (i) stroke.push(...points.slice(1).map((p, k) => dashes(points[k]!, p, 15 * u, "text")));
      else stroke.push(path(points, { color: "ink" }));
    }
    const dots = points.map(([x, y]) => (i ? circle([x, y], 4 * u) : dot(x, y, 4.5 * u)));
    const end = points.at(-1)!;
    const name = s.name ? [label(s.name, end[0] + 10 * u, end[1] + 6 * u, "start", { ...small, color: i ? "text" : "ink" })] : [];
    return group([...stroke, ...dots, ...name], { name: s.name ?? `series ${i + 1}` });
  });
  const node = component("line chart", props, [axes, ...series], { axes, series });
  return Object.assign(node, {
    /** Runs a point along a series. */
    trace: (index = 0, seconds = 2) => {
      const points = props.series[item(index, series.length, "series")]!.points.map(([x, y]): Point => [X(x), Y(y)]);
      const [x0, y0] = points[0]!;
      const marker = extra(node, circle([x0, y0], 9 * u, { color: "ink" }));
      const home = [marker.data.x, marker.data.y];
      const each = seconds / Math.max(1, points.length - 1);
      return sequence(marker.write(0.2), ...points.slice(1).map(([x, y]) => marker.moveTo([home[0]! + x - x0, home[1]! + y - y0], each, "linear")));
    },
    focus: focusOn(series, "series"),
  });
}
