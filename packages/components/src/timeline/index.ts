import type { NodeHandle } from "@notes/engine/build.ts";
import { group, line, text, title } from "@notes/engine/studio.ts";
import { component, dot, need, scale, type Common, type Component } from "../component.ts";

export interface TimelineProps extends Common {
  items: { when: string; text: string }[];
  width?: number;
}

export function timeline(props: TimelineProps): Component<{ line: NodeHandle; items: NodeHandle[] }> {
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
  return component("timeline", props, [axis, ...items], { line: axis, items });
}
