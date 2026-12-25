import { focusOn, swipeFor, each } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { group, text, title } from "@notes/engine/studio.ts";
import { component, need, scale, stacked, type Common } from "../component.ts";

export interface DefinitionListProps extends Common {
  items: { term: string; meaning: string }[];
  width?: number;
}

export function definitionList(props: DefinitionListProps) {
  need(props.items, "definitionList()");
  const { size, u } = scale(props);
  let y = 0;
  const marks: NodeHandle[] = [];
  const items = props.items.map(({ term, meaning }) => {
    const head = title(term, { size: size * 1.35, at: [0, y] });
    const body = text(meaning, { size, width: props.width ?? 420 * u, at: [0, y + head.height + 2 * u] });
    y = stacked([body]) + 0.7 * size;
    const mark = swipeFor(head);
    marks.push(mark);
    return group([mark, head, body], { name: term });
  });
  const node = component("definition list", props, items, { items });
  const next = each(items.length, "term");
  return Object.assign(node, {
    /** Highlights a term: the one with this number, or the next. */
    highlight: (index?: number, seconds?: number) => marks[next(index)]!.write(seconds),
    focus: focusOn(items, "term"),
  });
}
