import type { NodeHandle } from "@notes/engine/build.ts";
import { circle, polygon, rect, text } from "@notes/engine/studio.ts";
import type { Point } from "@notes/engine/pen.ts";
import { component, scale, tick, type Common, type Component } from "../component.ts";

export interface StatusTagProps extends Common {
  kind?: "done" | "doing" | "todo";
  text?: string;
}

const WORDS = { done: "done", doing: "in progress", todo: "to do" };

export function statusTag(props: StatusTagProps = {}): Component<{ mark: NodeHandle[]; text: NodeHandle }> {
  const { size, u } = scale(props);
  const kind = props.kind ?? "todo";
  if (!Object.hasOwn(WORDS, kind)) throw new Error(`statusTag() kind is "done", "doing" or "todo", not "${kind}"`);
  const words = text(props.text ?? WORDS[kind], { size, at: [38 * u, 3 * u] });
  const x = 20 * u, y = 3 * u + words.height / 2;
  const mark = [circle([x, y], 8 * u, { color: "ink" })];
  if (kind === "done") mark.push(tick(x, y, 0.75 * u));
  if (kind === "doing") {
    const half = Array.from({ length: 17 }, (_, i): Point => {
      const a = -Math.PI / 2 + (Math.PI * i) / 16;
      return [x + 7.5 * u * Math.cos(a), y + 7.5 * u * Math.sin(a)];
    });
    mark.push(polygon(half, { fill: "ink", color: "ink" }));
  }
  const back = kind === "done" ? [rect(2 * u, 0, words.data.x + words.width + 10 * u, words.height + 6 * u, { fill: "tint", color: "tint" })] : [];
  return component("status tag", props, [...back, ...mark, words], { mark, text: words });
}
