import type { NodeHandle } from "@notes/engine/build.ts";
import { arrow } from "@notes/engine/studio.ts";
import type { Point } from "@notes/engine/pen.ts";
import { centred, component, need, scale, type Common, type Component } from "../component.ts";

export interface CycleProps extends Common {
  items: string[];
  centre?: string;
}

export function cycle(props: CycleProps): Component<{ items: NodeHandle[]; arrows: NodeHandle[]; centre: NodeHandle | null }> {
  need(props.items, "cycle()");
  const { size, u } = scale(props);
  const n = props.items.length;
  const cx = 240 * u, cy = 165 * u, rx = 172 * u, ry = 124 * u;
  const angle = (i: number) => -Math.PI / 2 + (2 * Math.PI * i) / n;
  const on = (a: number): Point => [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  const items = props.items.map((value, i) => centred(value, ...on(angle(i)), 6.6 * size, { size }));
  const arrows = props.items.map((_, i) => arrow(Array.from({ length: 6 }, (__, k) => on(angle(i) + ((2 * Math.PI) / n) * (0.3 + (0.42 * k) / 5)))));
  const centre = props.centre ? centred(props.centre, cx, cy, 8 * size, { size, color: "ink" }) : null;
  return component("cycle", props, [...items.flatMap((item, i) => [item, arrows[i]!]), ...(centre ? [centre] : [])], { items, arrows, centre });
}
