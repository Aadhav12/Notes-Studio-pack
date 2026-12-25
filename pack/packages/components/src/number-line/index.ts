import { item } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { arrow, group, line, rect } from "@notes/engine/studio.ts";
import { component, dot, label, scale, type Common } from "../component.ts";

export interface NumberLineProps extends Common {
  min: number;
  max: number;
  step?: number;
  markers?: { at: number; label: string }[];
  /** A stretch of the line to tint. */
  range?: [number, number];
  width?: number;
}

export function numberLine(props: NumberLineProps) {
  const { min, max } = props;
  if (!(max > min)) throw new Error("numberLine() needs max above min");
  const step = props.step ?? (max - min) / 7;
  if (!(step > 0) || (max - min) / step > 60) throw new Error("numberLine() step must be above 0 and give at most 60 ticks");
  const { size, u } = scale(props);
  const width = props.width ?? 540 * u, y = 74 * u;
  const X = (v: number) => 30 * u + ((width - 60 * u) * (v - min)) / (max - min);
  const ticks: NodeHandle[] = [line([22 * u, y], [width - 22 * u, y])];
  for (let i = 0; min + i * step <= max + 1e-9; i++) {
    const v = min + i * step;
    ticks.push(line([X(v), y - 6 * u], [X(v), y + 6 * u]), label(String(+v.toFixed(2)), X(v), y + 32 * u, "middle", { size: size * 0.9 }));
  }
  const axis = group(ticks, { name: "axis" });
  const range = props.range ? rect(X(props.range[0]), y - 13 * u, X(props.range[1]) - X(props.range[0]), 26 * u, { fill: "tint", color: "tint" }) : null;
  const markers = (props.markers ?? []).map((m) => group(
    [dot(X(m.at), y, 7 * u), arrow([[X(m.at), 34 * u], [X(m.at), 62 * u]]), label(m.label, X(m.at), 24 * u, "middle", { size, color: "ink" })],
    { name: m.label },
  ));
  const node = component("number line", props, [...(range ? [range] : []), axis, ...markers], { axis, markers, range });
  const home = markers.map((m) => [m.data.x, m.data.y] as const);
  return Object.assign(node, {
    /** Slides a marker to another value. */
    move: (index: number, to: number, seconds = 1) => {
      const i = item(index, markers.length, "marker");
      if (!(to >= min && to <= max)) throw new Error(`move() takes a value from ${min} to ${max}`);
      return markers[i]!.moveTo([home[i]![0] + X(to) - X(props.markers![i]!.at), home[i]![1]], seconds);
    },
  });
}
