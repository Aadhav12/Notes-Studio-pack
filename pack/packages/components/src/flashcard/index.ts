import type { Animation, NodeHandle } from "@notes/engine/build.ts";
import { group, rect, sequence, text } from "@notes/engine/studio.ts";
import { component, scale, type Common, type Component } from "../component.ts";

export interface FlashcardProps extends Common {
  front: string;
  back: string;
  width?: number;
}

export function flashcard(props: FlashcardProps): Component<{ card: NodeHandle; front: NodeHandle; back: NodeHandle }> & {
  /** Swaps the question for the answer. */
  turn(seconds?: number): Animation;
  turnBack(seconds?: number): Animation;
} {
  const { size, u } = scale(props);
  const width = props.width ?? 340 * u, padX = 1.2 * size, inner = width - 2 * padX;
  const make = (heading: string, value: string) => {
    const head = text(heading, { size: size * 0.85, color: "ink", at: [padX, size] });
    const body = text(value, { size, width: inner, at: [padX, size + head.height + 0.7 * size] });
    return { parts: [head, body], bottom: body.box().y + body.height };
  };
  const q = make("question", props.front), a = make("answer", props.back);
  const height = Math.max(190 * u, q.bottom + size, a.bottom + size);
  const card = rect(0, 0, width, height);
  const front = group(q.parts, { name: "front" });
  const wash = rect(4 * u, 4 * u, width - 8 * u, height - 8 * u, { fill: "tint", color: "tint" });
  const back = group([wash, ...a.parts], { name: "back" });
  const node = component("flashcard", props, [back, card, front], { card, front, back }, [back]);
  return Object.assign(node, {
    turn: (seconds?: number) => sequence(front.fadeOut(0.3), back.fadeTo(1, 0.01), back.write(seconds)),
    /** Back to the question. */
    turnBack: (seconds = 0.4) => sequence(back.fadeOut(seconds / 2), front.fadeTo(1, seconds / 2)),
  });
}
