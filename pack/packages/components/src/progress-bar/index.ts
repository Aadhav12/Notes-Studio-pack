import { extra, mapped, reshape, swap } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { hatch, rect, text, all } from "@notes/engine/studio.ts";
import { component, scale, type Common } from "../component.ts";
import { share } from "../progress.ts";

export interface ProgressBarProps extends Common {
  value: number;
  max?: number;
  label?: string;
  /** Shown instead of the percentage. */
  text?: string;
}

export function progressBar(props: ProgressBarProps) {
  const { size, u } = scale(props);
  const { part, reading: shown } = share(props);
  const w = 420 * u;
  const label = text(props.label ?? "", { size });
  let reading = text(shown, { size, color: "ink" });
  reading.data.x = w - reading.width;
  const top = label.height + 4 * u, full = w - 12 * u;
  const outline = rect(3 * u, top + 4 * u, w - 6 * u, 26 * u);
  // The fill is made at full width and squeezed to the value, so that it can grow.
  const fill = [rect(6 * u, top + 7 * u, full, 20 * u, { fill: "tint", color: "tint" }), hatch(6 * u, top + 7 * u, full, 20 * u, { gap: 9 * u })];
  const whole = fill.map((f) => f.data.strokes!);
  const squeezed = (i: number, to: number) => mapped(whole[i]!, ([x, y]) => [6 * u + (x - 6 * u) * Math.max(to, 0.001), y]);
  fill.forEach((f, i) => (f.data.strokes = squeezed(i, part)));
  const node = component("progress bar", props, [label, outline, ...fill, reading], { label, reading, outline, fill });
  const set = (value: number, seconds = 1) => {
    const now = share({ value, max: props.max });
    const next = text(now.reading, { size, color: "ink" });
    next.data.x = w - next.width;
    const old = reading;
    reading = extra(node, next);
    return all(...fill.map((f, i) => reshape(f, squeezed(i, now.part), seconds)), swap(old, reading));
  };
  return Object.assign(node, {
    /** Grows or shrinks the bar to a new value. */
    set,
    complete: (seconds?: number) => set(props.max ?? 100, seconds),
  });
}
