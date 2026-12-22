import type { NodeHandle } from "@notes/engine/build.ts";
import { text, title } from "@notes/engine/studio.ts";
import { component, scale, type Common, type Component } from "../component.ts";

export interface CalloutProps extends Common {
  title: string;
  text: string;
  /** Wrap the text to this width. */
  width?: number;
}

export function callout(props: CalloutProps): Component<{ title: NodeHandle; text: NodeHandle }> {
  const { size, u } = scale(props);
  const heading = title(props.title, { size: size * 1.35 });
  const body = text(props.text, { size, width: props.width ?? 420 * u, at: [0, heading.height + 6 * u] });
  return component("callout", props, [heading, body], { title: heading, text: body });
}
