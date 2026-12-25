import { each, extra, focusOn } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { group, line, text, title, circle, sequence } from "@notes/engine/studio.ts";
import { component, dot, need, scale, type Common } from "../component.ts";

export interface TimelineProps extends Common {
  items: { when: string; text: string }[];
  width?: number;
}

export function timeline(props: TimelineProps) {
  need(props.items, "timeline()");
  const { size, u } = scale(props);
  const width = props.width ?? 640 * u, gap = 1.4 * size, y = 10 * u;
  const column = (width - gap * (props.items.length - 1)) / props.items.length;
  const items = props.items.map((item, i) => {
    const x = i * (column + gap);
    const when = title(item.when, { size: size * 1.7, at: [x, y + 14 * u] });
    const body = text(item.text, { size, width: column, at: [x, when.box().y + when.height + 4 * u] });
    return group([dot(x + 10 * u, y, 7.5 * u), when, body], { name: item.when });
  });
  const axis = line([0, y], [width, y], { color: "ink" });
  const node = component("timeline", props, [axis, ...items], { line: axis, items });
  const next = each(items.length, "date");
  const x = (i: number) => i * (column + gap) + 10 * u;
  let reached = 0;
  return Object.assign(node, {
    /** Moves along to a date: the line is inked as far as it and its dot ringed. */
    advance: (index?: number, seconds?: number) => {
      const i = next(index), from = reached;
      reached = x(i);
      const ring = extra(node, circle([x(i), y], 13 * u, { color: "ink" }));
      if (x(i) <= from) return ring.write(seconds);
      return sequence(extra(node, line([from, y - 4 * u], [x(i), y - 4 * u], { color: "ink" })).write(seconds), ring.write(0.3));
    },
    focus: focusOn(items, "date"),
  });
}
