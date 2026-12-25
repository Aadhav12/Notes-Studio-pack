import { extra, swap } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { circle, group, line, all, sequence } from "@notes/engine/studio.ts";
import { centred, component, dashes, dot, need, scale, tick, type Common } from "../component.ts";

export interface StepTrackerProps extends Common {
  steps: string[];
  /** Index of the step being done now. */
  current?: number;
  width?: number;
}

export function stepTracker(props: StepTrackerProps) {
  need(props.steps, "stepTracker()");
  const { size, u } = scale(props);
  const now = props.current ?? 0;
  const column = (props.width ?? 640 * u) / props.steps.length, y = 20 * u;
  const links: NodeHandle[] = [];
  const drawn: NodeHandle[] = [];
  const states: NodeHandle[] = [];
  const steps = props.steps.map((value, i) => {
    const x = (i + 0.5) * column;
    if (i) {
      const from: [number, number] = [x - column + 21 * u, y], to: [number, number] = [x - 21 * u, y];
      const link = i <= now ? line(from, to, { color: "ink" }) : dashes(from, to, 14 * u, "rule");
      links.push(link);
      drawn.push(link);
    }
    const done = i < now, here = i === now;
    const marker = circle([x, y], 15 * u, { color: i <= now ? "ink" : "rule", ...(done && { fill: "tint" }) });
    const name = centred(value, x, y + 34 * u, column - 8 * u, { size, color: here ? "ink" : i > now ? "quiet" : "text" });
    name.data.y = y + 22 * u;
    const state = centred(done ? "done" : here ? "now" : "next", x, 0, column, { size: size * 0.85, color: "quiet" });
    state.data.y = name.data.y + name.height;
    states.push(state);
    const node = group([marker, ...(done ? [tick(x - u, y + u, 0.9 * u)] : here ? [dot(x, y, 6 * u)] : []), name, state], { name: value });
    drawn.push(node);
    return node;
  });
  const node = component("step tracker", props, drawn, { steps, links });
  let current = Math.max(0, Math.min(now, props.steps.length));
  const word = (value: string, i: number) => {
    const next = centred(value, (i + 0.5) * column, 0, column, { size: size * 0.85, color: "quiet" });
    next.data.y = states[i]!.data.y;
    const old = states[i]!;
    states[i] = next;
    return swap(old, extra(node, next));
  };
  return Object.assign(node, {
    /** Finishes the step being done and moves on to the next. */
    advance: (seconds?: number) => {
      if (current >= props.steps.length) throw new Error("Every step is already done");
      const i = current++, x = (i + 0.5) * column;
      const done = extra(node, group([circle([x, y], 15 * u, { color: "ink", fill: "tint" }), tick(x - u, y + u, 0.9 * u)]));
      const finish = sequence(done.write(seconds), word("done", i));
      if (current >= props.steps.length) return finish;
      const to = x + column;
      const link = extra(node, line([x + 21 * u, y], [to - 21 * u, y], { color: "ink" }));
      const here = extra(node, group([circle([to, y], 15 * u, { color: "ink" }), dot(to, y, 6 * u)]));
      return sequence(finish, link.write(), all(here.write(), word("now", current)));
    },
  });
}
