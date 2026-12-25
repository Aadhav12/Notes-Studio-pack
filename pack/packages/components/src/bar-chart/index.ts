import { extra, focusOn, item, mapped, reshape, swap } from "../actions.ts";
import type { Point } from "@notes/engine/pen.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { group, hatch, line, rect, text, title, all } from "@notes/engine/studio.ts";
import { component, label, scale, type Common } from "../component.ts";

export interface BarChartProps extends Common {
  data: { label: string; value: number }[];
  unit?: string;
  /** Index of the bar to pick out with shading. */
  highlight?: number;
  horizontal?: boolean;
  title?: string;
  max?: number;
}

export function barChart(props: BarChartProps) {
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
  let reach = 180 * u;
  // For each bar: its filled shapes, its value's text, and how long and where it is.
  const info: { shapes: NodeHandle[]; value: NodeHandle; length: number; to(length: number): (p: Point) => Point; place(length: number): Point }[] = [];
  if (props.horizontal) {
    // Category labels take the width of the longest, so measure them first.
    const names = data.map((d) => label(d.label, 0, 0, "end", words));
    const left = Math.max(...names.map((n) => n.width)) + 14 * u;
    const span = 520 * u - left - 80 * u;
    reach = span;
    bars = data.map((d, i) => {
      const y = top + (8 + i * 46) * u, w = Math.max(3 * u, (span * d.value) / max), picked = i === props.highlight;
      const name = names[i]!;
      name.data.x += left - 12 * u;
      name.data.y += y + 22 * u;
      const value = label(`${d.value}${unit}`, left + w + 12 * u, y + 22 * u, "start", { ...words, color: picked ? "ink" : "text" });
      const shapes = bar(left, y, w, 30 * u, picked);
      info.push({ shapes, value, length: w, to: (n) => ([px, py]) => [left + ((px - left) * n) / w, py], place: (n) => [left + n + 12 * u, value.data.y] });
      return group([name, ...shapes, value], { name: d.label });
    });
    axis = line([left, top], [left, top + (data.length * 46 + 8) * u]);
  } else {
    const chartW = Math.max(300, data.length * 92 + 20) * u, base = top + 226 * u;
    bars = data.map((d, i) => {
      const x = (24 + i * 92) * u, h = Math.max(3 * u, (180 * u * d.value) / max), picked = i === props.highlight;
      const name = label(d.label, x + 28 * u, base + 28 * u, "middle", { ...words, color: "ink" });
      const value = label(`${d.value}${unit}`, x + 28 * u, base - h - 10 * u, "middle", { ...words, color: picked ? "ink" : "text" });
      const shapes = bar(x, base - h, 56 * u, h, picked);
      const rise = value.data.y - (base - h);
      info.push({ shapes, value, length: h, to: (n) => ([px, py]) => [px, base - ((base - py) * n) / h], place: (n) => [value.data.x, base - n + rise] });
      return group([name, ...shapes, value], { name: d.label });
    });
    axis = line([8 * u, base], [chartW - 8 * u, base]);
  }
  const node = component("bar chart", props, [...(heading ? [heading] : []), axis, ...bars], { title: heading, axis, bars });
  let lit: NodeHandle | null = null, shaded = -1;
  return Object.assign(node, {
    /** Shades one bar, taking the shading off the last. */
    highlight: (index: number, seconds?: number) => {
      const b = bars[item(index, bars.length, "bar")]!, box = info[index]!.shapes[0]!.box();
      const old = lit;
      // Drawn in the bar's own coordinates, so that set() can stretch it with the bar.
      const shading = hatch(box.x, box.y, box.w, box.h, { gap: 9 * u });
      shading.data.x = b.data.x;
      shading.data.y = b.data.y;
      lit = extra(node, shading);
      shaded = index;
      return all(...(old ? [old.fadeTo(0)] : []), lit.write(seconds));
    },
    /** Changes a bar's value: it grows or shrinks to match. */
    set: (index: number, to: number, seconds = 1) => {
      const bar = info[item(index, bars.length, "bar")]!;
      if (!(to >= 0 && to <= max)) throw new Error(`set() takes a value from 0 to ${max}: give the chart a bigger max for more`);
      const length = Math.max(3 * u, (reach * to) / max);
      const [x, y] = bar.place(length);
      const next = text(`${to}${unit}`, { size, color: "ink" });
      next.data.x = x + bars[index]!.data.x;
      next.data.y = y + bars[index]!.data.y;
      const old = bar.value;
      bar.value = extra(node, next);
      const shapes = [...bar.shapes, ...(lit && shaded === index ? [lit] : [])];
      return all(...shapes.map((s) => reshape(s, mapped(s.data.strokes!, bar.to(length)), seconds)), swap(old, bar.value));
    },
    focus: focusOn(bars, "bar"),
  });
}
