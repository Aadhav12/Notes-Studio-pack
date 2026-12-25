import { extra, item } from "../actions.ts";
import type { Animation, NodeHandle } from "@notes/engine/build.ts";
import { all, group, rect, sequence, text, title } from "@notes/engine/studio.ts";
import { component, need, scale, tick, type Common, type Component } from "../component.ts";

export interface QuizProps extends Common {
  question: string;
  options: string[];
  /** Index of the right option. */
  answer: number;
  why?: string;
  width?: number;
}

export function quiz(props: QuizProps): Component<{ question: NodeHandle; options: NodeHandle[]; mark: NodeHandle; why: NodeHandle | null }> & {
  /** Marks the right answer, then says why. */
  reveal(seconds?: number): Animation;
  choose(option: number, seconds?: number): Animation;
} {
  need(props.options, "quiz()");
  if (props.options.length > 6 || !props.options[props.answer]) throw new Error("quiz() takes up to 6 options, and answer is the index of one");
  const { size, u } = scale(props);
  const width = props.width ?? 440 * u;
  const question = text(props.question, { size, width });
  let y = question.height + 12 * u;
  const boxes: [number, number][] = [];
  const options = props.options.map((value, i) => {
    const letter = title("ABCDEF"[i]!, { size: size * 1.35, at: [14 * u, y + 8 * u] });
    const body = text(value, { size, width: width - 90 * u, at: [44 * u, y + 8 * u] });
    const h = body.height + 16 * u;
    boxes.push([y, h]);
    y += h + 8 * u;
    return group([rect(0, boxes[i]![0], width, h, { color: "rule" }), letter, body], { name: `option ${"ABCDEF"[i]}` });
  });
  const [top, h] = boxes[props.answer]!;
  const mark = group([rect(0, top, width, h, { color: "ink" }), tick(width - 26 * u, top + h / 2, u)], { name: "answer mark" });
  const why = props.why ? text(props.why, { size, width, at: [0, y + 6 * u] }) : null;
  const later = [mark, ...(why ? [why] : [])];
  const node = component("quiz", props, [question, ...options, ...later], { question, options, mark, why }, later);
  return Object.assign(node, {
    /** Rings an option as someone's guess, before the answer is shown. */
    choose: (option: number, seconds?: number) => {
      const [y, h] = boxes[item(option, boxes.length, "option")]!;
      return extra(node, rect(5 * u, y + 5 * u, width - 10 * u, h - 10 * u, { color: "text" })).write(seconds);
    },
    reveal: (seconds?: number) => sequence(
      all(mark.write(seconds), ...options.filter((_, i) => i !== props.answer).map((o) => o.fadeTo(0.45))),
      ...(why ? [why.write()] : []),
    ),
  });
}
