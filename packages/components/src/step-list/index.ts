import type { NodeHandle } from "@notes/engine/build.ts";
import { group, text, title } from "@notes/engine/studio.ts";
import { component, scale, stacked, type Common, type Component } from "../component.ts";

export interface StepListProps extends Common {
  steps: (string | { text: string; detail?: string })[];
  width?: number;
}

export function stepList(props: StepListProps): Component<{ steps: NodeHandle[] }> {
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
  return component("step list", props, steps, { steps });
}
