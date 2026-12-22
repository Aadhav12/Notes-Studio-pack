import type { NodeHandle } from "@notes/engine/build.ts";
import { circle, group, text } from "@notes/engine/studio.ts";
import { component, need, scale, stacked, type Common, type Component } from "../component.ts";

export interface BulletListProps extends Common {
  items: string[];
  columns?: number;
  width?: number;
}

export function bulletList(props: BulletListProps): Component<{ items: NodeHandle[] }> {
  need(props.items, "bulletList()");
  const { size, u } = scale(props);
  const columns = Math.max(1, Math.min(4, Math.round(props.columns ?? 1)));
  const gap = 1.5 * size, indent = 29 * u;
  const column = ((props.width ?? 420 * u * columns) - gap * (columns - 1)) / columns;
  let y = 0, row: NodeHandle[] = [];
  const items = props.items.map((value, i) => {
    const x = (i % columns) * (column + gap);
    const bullet = circle([x + 9 * u, y + 12 * u], 5 * u, { color: "ink" });
    const body = text(value, { size, width: column - indent, at: [x + indent, y] });
    row.push(body);
    if (row.length === columns) {
      y = stacked(row) + 0.45 * size;
      row = [];
    }
    return group([bullet, body], { name: `item ${i + 1}` });
  });
  return component("bullet list", props, items, { items });
}
