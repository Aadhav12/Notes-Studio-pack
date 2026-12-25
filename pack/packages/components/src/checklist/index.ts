import { each, extra, item } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { group, strokes, text, all } from "@notes/engine/studio.ts";
import { cornerTick, sketchBox } from "@notes/engine/pen.ts";
import { random } from "@notes/engine/random.ts";
import { component, need, scale, stacked, type Common } from "../component.ts";

export interface ChecklistProps extends Common {
  items: { text: string; done?: boolean }[];
  width?: number;
}

export function checklist(props: ChecklistProps) {
  need(props.items, "checklist()");
  const { size, u } = scale(props);
  const indent = 41 * u;
  let y = 0;
  const ticks: (NodeHandle | null)[] = [], bodies: NodeHandle[] = [], corners: [number, number][] = [];
  const items = props.items.map(({ text: value, done }, i) => {
    const side = 17 * u, top = y + 5 * u;
    const square = strokes([sketchBox(random(`check ${i} ${value}`), 4 * u, top, side)]);
    const body = text(value, { size, width: (props.width ?? 420 * u) - indent, color: done ? "quiet" : "text", at: [indent, y] });
    const mark = done ? strokes([cornerTick(4 * u, top, side)], { color: "ink" }) : null;
    ticks.push(mark);
    bodies.push(body);
    corners.push([4 * u, top]);
    const parts = [square, ...(mark ? [mark] : []), body];
    y = stacked([body]) + 0.45 * size;
    return group(parts, { name: `item ${i + 1}` });
  });
  const node = component("checklist", props, items, { items });
  const next = each(items.length, "item", props.items.flatMap((entry, i) => (entry.done ? [i] : [])));
  const change = (i: number, seconds: number) => {
    const [x, y] = corners[i]!;
    ticks[i] = extra(node, strokes([cornerTick(x, y, 17 * u)], { color: "ink" }));
    return all(ticks[i]!.write(seconds), bodies[i]!.fadeTo(0.5));
  };
  return Object.assign(node, {
    /** Ticks an item: the one with this number, or the next not yet done. */
    check: (index?: number, seconds = 0.4) => change(next(index), seconds),
    /** Takes a tick back off. */
    uncheck: (index: number, seconds = 0.4) => {
      const mark = ticks[item(index, items.length, "item")];
      if (!mark) throw new Error(`The item ${index} is not ticked`);
      ticks[index] = null;
      return all(mark.erase(seconds), bodies[index]!.fadeTo(1));
    },
  });
}
