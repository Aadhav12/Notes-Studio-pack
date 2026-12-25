import { extra, swipeFor } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { text, title, rect } from "@notes/engine/studio.ts";
import { component, scale, type Common } from "../component.ts";

export interface CalloutProps extends Common {
  title: string;
  text: string;
  /** Wrap the text to this width. */
  width?: number;
}

export function callout(props: CalloutProps) {
  const { size, u } = scale(props);
  const heading = title(props.title, { size: size * 1.35 });
  const body = text(props.text, { size, width: props.width ?? 420 * u, at: [0, heading.height + 6 * u] });
  const mark = swipeFor(body);
  const node = component("callout", props, [mark, heading, body], { title: heading, text: body }, [mark]);
  return Object.assign(node, {
    /** Runs the highlighter over the text. */
    highlight: (seconds?: number) => mark.write(seconds),
    /** Draws a box round it all. */
    frame: (seconds?: number) => {
      const boxes = [heading.box(), body.box()];
      const right = Math.max(...boxes.map((b) => b.x + b.w)), bottom = Math.max(...boxes.map((b) => b.y + b.h));
      return extra(node, rect(-12 * u, -8 * u, right + 24 * u, bottom + 18 * u, { color: "ink" })).write(seconds);
    },
  });
}
