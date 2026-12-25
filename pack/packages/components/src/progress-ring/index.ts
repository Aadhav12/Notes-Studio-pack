import { extra, reshape, swap } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { circle, polygon, strokes, title, all } from "@notes/engine/studio.ts";
import type { Point } from "@notes/engine/pen.ts";
import { centred, component, scale, type Common } from "../component.ts";
import { share } from "../progress.ts";

export interface ProgressRingProps extends Common {
  value: number;
  max?: number;
  label?: string;
  text?: string;
}

export function progressRing(props: ProgressRingProps) {
  const { size, u } = scale(props);
  const { part, reading: shown } = share(props);
  const c = 70 * u;
  const on = (r: number, a: number): Point => [c + r * u * Math.cos(a - Math.PI / 2), c + r * u * Math.sin(a - Math.PI / 2)];
  const rings = [circle([c, c], 45 * u), circle([c, c], 60 * u)];
  const band: NodeHandle[] = [];
  // The band has the same number of points whatever its length, so that it can grow.
  const shape = (to: number) => {
    const turn = 2 * Math.PI * Math.max(to, 0.002);
    const arc = (r: number) => Array.from({ length: 49 }, (_, i) => on(r, (turn * i) / 48));
    const edge = [...arc(58), ...arc(46).reverse()];
    const ticks = Array.from({ length: 36 }, (_, i): Point[] => [on(46, (turn * (i + 0.2)) / 36), on(58, (turn * (i + 0.8)) / 36)]);
    return { edge: [[...edge, edge[0]!]], ticks };
  };
  const first = shape(part);
  band.push(polygon(first.edge[0]!, { fill: "tint", color: "tint" }), strokes(first.ticks, { color: "ink" }));
  band[0]!.data.strokes = first.edge;
  band[1]!.data.strokes = first.ticks;
  let reading = title(shown, { size: 34 * u, color: "text" });
  reading.data.x = c - reading.width / 2;
  reading.data.y = c - reading.height / 2;
  const label = props.label ? centred(props.label, c, 152 * u, 200 * u, { size }) : null;
  const node = component("progress ring", props, [...band, ...rings, reading, ...(label ? [label] : [])], { rings, band, reading, label });
  const set = (value: number, seconds = 1) => {
    const now = share({ value, max: props.max });
    const to = shape(now.part);
    const next = title(now.reading, { size: 34 * u, color: "text" });
    next.data.x = c - next.width / 2;
    next.data.y = c - next.height / 2;
    const old = reading;
    reading = extra(node, next);
    return all(reshape(band[0]!, to.edge, seconds), reshape(band[1]!, to.ticks, seconds), swap(old, reading));
  };
  return Object.assign(node, {
    /** Turns the ring to a new value. */
    set,
    complete: (seconds?: number) => set(props.max ?? 100, seconds),
  });
}
