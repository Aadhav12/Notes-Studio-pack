import type { NodeHandle } from "@notes/engine/build.ts";
import { text } from "@notes/engine/studio.ts";
import { component, scale, type Common, type Component } from "../component.ts";

export interface HighlightProps extends Common {
  /** Wrap the words to mark in ==two equals signs==. */
  text: string;
  width?: number;
}

export function highlightText(props: HighlightProps): Component<{ text: NodeHandle }> {
  const { size, u } = scale(props);
  const body = text(props.text, { size, width: props.width ?? 420 * u });
  return component("highlighted text", props, [body], { text: body });
}
