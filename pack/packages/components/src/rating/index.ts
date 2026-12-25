import { extra, swap } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { circle, text, sequence } from "@notes/engine/studio.ts";
import { component, scale, type Common } from "../component.ts";

export interface RatingProps extends Common {
  value: number;
  max?: number;
  label?: string;
}

export function rating(props: RatingProps) {
  const { size, u } = scale(props);
  const max = Math.max(1, Math.min(12, Math.round(props.max ?? 5)));
  const value = Math.max(0, Math.min(max, props.value || 0));
  const label = text(props.label ?? "", { size });
  const start = label.width ? label.width + 12 * u : 0, y = label.height / 2;
  const marks = Array.from({ length: max }, (_, i) => {
    const on = i < value;
    return circle([start + (17 + i * 32) * u, y], 11 * u, { color: on ? "ink" : "rule", ...(on && { fill: "ink" }) });
  });
  let reading = text(`${value} / ${max}`, { size: size * 0.85, color: "ink" });
  reading.data.x = start + (max * 32 + 16) * u;
  reading.data.y = y - reading.height / 2;
  const node = component("rating", props, [label, ...marks, reading], { label, marks, reading });
  const shown = [...marks], place = { x: reading.data.x, y: reading.data.y };
  let score = value;
  return Object.assign(node, {
    /** Fills or empties circles to give a new score. */
    rate: (to: number, seconds = 0.25) => {
      if (!Number.isInteger(to) || to < 0 || to > max) throw new Error(`rate() takes a whole number from 0 to ${max}`);
      const from = Math.ceil(score);
      const changed = Array.from({ length: Math.abs(to - from) }, (_, k) => (to > from ? from + k : from - 1 - k));
      const moves = changed.map((i) => {
        const on = i < to;
        const next = extra(node, circle([start + (17 + i * 32) * u, y], 11 * u, { color: on ? "ink" : "rule", ...(on && { fill: "ink" }) }));
        const old = shown[i]!;
        shown[i] = next;
        return swap(old, next, seconds);
      });
      score = to;
      const words = text(`${to} / ${max}`, { size: size * 0.85, color: "ink", at: [place.x, place.y] });
      const old = reading;
      reading = extra(node, words);
      return sequence(...moves, swap(old, reading));
    },
  });
}
