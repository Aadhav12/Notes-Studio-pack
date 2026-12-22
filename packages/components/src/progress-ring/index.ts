import type { NodeHandle } from "@notes/engine/build.ts";
import { circle, polygon, strokes, title } from "@notes/engine/studio.ts";
import type { Point } from "@notes/engine/pen.ts";
import { centred, component, scale, type Common, type Component } from "../component.ts";
import { share } from "../progress.ts";

export interface ProgressRingProps extends Common {
  value: number;
  max?: number;
  label?: string;
  text?: string;
}

export function progressRing(props: ProgressRingProps): Component<{ rings: NodeHandle[]; band: NodeHandle[]; reading: NodeHandle; label: NodeHandle | null }> {
  const { size, u } = scale(props);
  const { part, reading: shown } = share(props);
  const c = 70 * u, turn = 2 * Math.PI * part;
  const on = (r: number, a: number): Point => [c + r * u * Math.cos(a - Math.PI / 2), c + r * u * Math.sin(a - Math.PI / 2)];
  const rings = [circle([c, c], 45 * u), circle([c, c], 60 * u)];
  const band: NodeHandle[] = [];
  if (part > 0) {
    const steps = Math.max(2, Math.ceil(part * 48));
    const arc = (r: number) => Array.from({ length: steps + 1 }, (_, i) => on(r, (turn * i) / steps));
    band.push(polygon([...arc(58), ...arc(46).reverse()], { fill: "tint", color: "tint" }));
    const ticks: Point[][] = [];
    for (let a = 0.1; a < turn - 0.04; a += 0.155) ticks.push([on(46, a - 0.05), on(58, a + 0.07)]);
    if (ticks.length) band.push(strokes(ticks, { color: "ink" }));
  }
  const reading = title(shown, { size: 34 * u, color: "text" });
  reading.data.x = c - reading.width / 2;
  reading.data.y = c - reading.height / 2;
  const label = props.label ? centred(props.label, c, 152 * u, 200 * u, { size }) : null;
  return component("progress ring", props, [...band, ...rings, reading, ...(label ? [label] : [])], { rings, band, reading, label });
}
