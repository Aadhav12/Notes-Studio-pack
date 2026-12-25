import { focusOn, item, pop } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { group, line, stagger } from "@notes/engine/studio.ts";
import { component, dot, label, need, scale, type Common } from "../component.ts";

export interface DotStackProps extends Common {
  /** Values are whole numbers of dots. */
  data: { label: string; value: number }[];
  axis?: string;
}

export function dotStack(props: DotStackProps) {
  need(props.data, "dotStack()");
  if (props.data.some((d) => !Number.isInteger(d.value) || d.value < 0 || d.value > 40)) throw new Error("dotStack() values are whole numbers from 0 to 40");
  const { size, u } = scale(props);
  const rows = Math.ceil(Math.max(...props.data.map((d) => d.value)) / 2);
  const width = (props.data.length * 88 + 16) * u, b = (rows * 23 + 36) * u;
  const stacks = props.data.map((d, i) => {
    const x = (52 + i * 88) * u;
    const dots = Array.from({ length: d.value }, (_, k) => dot(x + (24 * (k % 2) - 12) * u, b - (16 + 23 * Math.floor(k / 2)) * u, 8 * u));
    const top = b - (16 + 23 * (Math.max(1, Math.ceil(d.value / 2)) - 1) + 18) * u;
    return group([label(d.label, x, b + 26 * u, "middle", { size, color: "ink" }), ...dots, label(String(d.value), x, top, "middle", { size })], { name: d.label });
  });
  const base = line([8 * u, b], [width - 8 * u, b], { color: "ink" });
  const axis = props.axis ? [label(props.axis, width / 2, b + 52 * u, "middle", { size: size * 0.9, color: "ink" })] : [];
  const node = component("dot stack", props, [base, ...stacks, ...axis], { stacks, base });
  return Object.assign(node, {
    /** Bounces a stack's dots, one after another. */
    count: (index: number, seconds = 0.35) => {
      const dots = stacks[item(index, stacks.length, "stack")]!.children.slice(1, -1);
      return stagger(0.15, ...dots.map((d) => pop(d, seconds)));
    },
    focus: focusOn(stacks, "stack"),
  });
}
