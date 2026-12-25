import { each, extra, focusOn } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { group, text, title, all, sequence } from "@notes/engine/studio.ts";
import { component, scale, stacked, tick, type Common } from "../component.ts";

export interface StepListProps extends Common {
  steps: (string | { text: string; detail?: string })[];
  width?: number;
}

export function stepList(props: StepListProps) {
  const { size, u } = scale(props);
  const indent = size * 1.9, width = (props.width ?? 420 * u) - indent;
  let y = 0;
  const steps = props.steps.map((step, i) => {
    const { text: value, detail } = typeof step === "string" ? { text: step, detail: undefined } : step;
    const number = title(String(i + 1), { size: size * 1.35, at: [0, y] });
    const body = text(value, { size, width, at: [indent, y] });
    const parts = [number, body];
    if (detail) parts.push(text(detail, { size: size * 0.85, width, color: "ink", at: [indent, y + body.height] }));
    y = stacked(parts) + 0.75 * size;
    return group(parts, { name: `step ${i + 1}` });
  });
  const node = component("step list", props, steps, { steps });
  const next = each(steps.length, "step");
  return Object.assign(node, {
    /** Ticks a step off: its number gives way to a tick and its words fade back. */
    complete: (index?: number, seconds?: number) => {
      const step = steps[next(index)]!;
      const [number, ...words] = step.children;
      const b = number!.box();
      // Steps are not moved within the list, so their numbers' places are the list's own.
      const mark = tick(b.x + b.w / 2 + step.data.x, b.y + b.h / 2 + step.data.y, u);
      return all(sequence(number!.fadeTo(0, 0.2), extra(node, mark).write(seconds)), ...words.map((w) => w.fadeTo(0.5)));
    },
    focus: focusOn(steps, "step"),
  });
}
