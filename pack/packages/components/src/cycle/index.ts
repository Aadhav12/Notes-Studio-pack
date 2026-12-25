import { focusOn, pop } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { arrow, sequence } from "@notes/engine/studio.ts";
import type { Point } from "@notes/engine/pen.ts";
import { centred, component, need, scale, type Common } from "../component.ts";

export interface CycleProps extends Common {
  items: string[];
  centre?: string;
}

export function cycle(props: CycleProps) {
  need(props.items, "cycle()");
  const { size, u } = scale(props);
  const n = props.items.length;
  const cx = 240 * u, cy = 165 * u, rx = 172 * u, ry = 124 * u;
  const angle = (i: number) => -Math.PI / 2 + (2 * Math.PI * i) / n;
  const on = (a: number): Point => [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  const items = props.items.map((value, i) => centred(value, ...on(angle(i)), 6.6 * size, { size }));
  const arrows = props.items.map((_, i) => arrow(Array.from({ length: 6 }, (__, k) => on(angle(i) + ((2 * Math.PI) / n) * (0.3 + (0.42 * k) / 5)))));
  const centre = props.centre ? centred(props.centre, cx, cy, 8 * size, { size, color: "ink" }) : null;
  const node = component("cycle", props, [...items.flatMap((item, i) => [item, arrows[i]!]), ...(centre ? [centre] : [])], { items, arrows, centre });
  return Object.assign(node, {
    /** Goes round the loop: each stage jumps and its arrow is drawn again. */
    run: (times = 1) => {
      if (!Number.isInteger(times) || times < 1 || times > 20) throw new Error("run() takes a whole number of times, from 1 to 20");
      return sequence(...Array.from({ length: times }, () => items.map((stage, i) => sequence(pop(stage), arrows[i]!.write()))).flat());
    },
    focus: focusOn(items, "stage"),
  });
}
