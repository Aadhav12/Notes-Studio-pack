import { each, swipeFor } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { text } from "@notes/engine/studio.ts";
import { component, scale, type Common } from "../component.ts";

export interface HighlightProps extends Common {
  /** Wrap the words to mark in ==two equals signs==. */
  text: string;
  width?: number;
}

export function highlightText(props: HighlightProps) {
  const { size, u } = scale(props);
  const phrases = [...props.text.matchAll(/==(.+?)==/g)].map((m) => m[1]!);
  const body = text(props.text.replace(/==/g, ""), { size, width: props.width ?? 420 * u });
  const marks = phrases.length ? phrases.map((words) => swipeFor(body, words)) : [swipeFor(body)];
  const node = component("highlighted text", props, [...marks, body], { text: body }, marks);
  const next = each(marks.length, "phrase");
  return Object.assign(node, {
    /** Highlights a phrase: the one with this number, or the next. */
    mark: (index?: number, seconds?: number) => marks[next(index)]!.write(seconds),
  });
}
