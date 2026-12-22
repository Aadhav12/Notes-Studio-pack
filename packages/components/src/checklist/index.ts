import type { NodeHandle } from "@notes/engine/build.ts";
import { group, strokes, text } from "@notes/engine/studio.ts";
import { cornerTick, sketchBox } from "@notes/engine/pen.ts";
import { random } from "@notes/engine/random.ts";
import { component, need, scale, stacked, type Common, type Component } from "../component.ts";

export interface ChecklistProps extends Common {
  items: { text: string; done?: boolean }[];
  width?: number;
}

export function checklist(props: ChecklistProps): Component<{ items: NodeHandle[] }> {
  need(props.items, "checklist()");
  const { size, u } = scale(props);
  const indent = 41 * u;
  let y = 0;
  const items = props.items.map(({ text: value, done }, i) => {
    const side = 17 * u, top = y + 5 * u;
    const square = strokes([sketchBox(random(`check ${i} ${value}`), 4 * u, top, side)]);
    const body = text(value, { size, width: (props.width ?? 420 * u) - indent, color: done ? "quiet" : "text", at: [indent, y] });
    const parts = [square, ...(done ? [strokes([cornerTick(4 * u, top, side)], { color: "ink" })] : []), body];
    y = stacked([body]) + 0.45 * size;
    return group(parts, { name: `item ${i + 1}` });
  });
  return component("checklist", props, items, { items });
}
