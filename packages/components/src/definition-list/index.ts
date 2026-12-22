import type { NodeHandle } from "@notes/engine/build.ts";
import { group, text, title } from "@notes/engine/studio.ts";
import { component, need, scale, stacked, type Common, type Component } from "../component.ts";

export interface DefinitionListProps extends Common {
  items: { term: string; meaning: string }[];
  width?: number;
}

export function definitionList(props: DefinitionListProps): Component<{ items: NodeHandle[] }> {
  need(props.items, "definitionList()");
  const { size, u } = scale(props);
  let y = 0;
  const items = props.items.map(({ term, meaning }) => {
    const head = title(term, { size: size * 1.35, at: [0, y] });
    const body = text(meaning, { size, width: props.width ?? 420 * u, at: [0, y + head.height + 2 * u] });
    y = stacked([body]) + 0.7 * size;
    return group([head, body], { name: term });
  });
  return component("definition list", props, items, { items });
}
