// lanes(): a timeline with a row for each thing followed (SPEC 5, later diagrams).
import type { NodeHandle, NodeOptions } from "@notes/engine/build.ts";
import { rect, strokes, circle } from "@notes/engine/studio.ts";
import { BODY_SIZE } from "@notes/engine/model.ts";
import { assemble, label, type Assembled } from "./assemble.ts";

export interface LaneEvent { at: number; to?: number; text?: string }
export interface LanesOptions extends NodeOptions {
  from: number;
  to: number;
  lanes: { name: string; events: LaneEvent[] }[];
  width?: number;
  /** The gap between marked values. Chosen for you otherwise. */
  step?: number;
}
export type Lanes = Assembled & { readonly parts: { axis: NodeHandle; lanes: NodeHandle[][] } };

const ROW = 110, SMALL = BODY_SIZE * 0.8;

export function lanes(options: LanesOptions): Lanes {
  const { from, to, width = 1300 } = options;
  if (!(to > from)) throw new Error("lanes() needs `to` to be later than `from`");
  const rough = (to - from) / 6, unit = 10 ** Math.floor(Math.log10(rough));
  const step = options.step ?? [1, 2, 5, 10].map((k) => k * unit).find((v) => v >= rough)!;
  const x = (v: number) => ((v - from) / (to - from)) * width;
  const bottom = options.lanes.length * ROW;

  const ticks: [number, number][][] = [[[0, bottom], [width, bottom]]];
  const marks: NodeHandle[] = [];
  for (let v = Math.ceil(from / step) * step; v <= to + step * 1e-6; v += step) {
    ticks.push([[x(v), bottom], [x(v), bottom + 12]]);
    marks.push(label(String(Math.round(v * 1000) / 1000), [x(v), bottom + 18], 0.5, 0, { size: SMALL }));
  }
  const axis = strokes(ticks, { name: "axis" });

  const rows = options.lanes.map((lane, i) => {
    const y = i * ROW + ROW * 0.6;
    const parts: NodeHandle[] = [label(lane.name, [-28, y], 1, 0.5, { color: "ink" })];
    for (const event of lane.events) {
      if (event.at < from || (event.to ?? event.at) > to) throw new Error(`"${event.text ?? event.at}" is outside ${from} to ${to}`);
      if (event.to === undefined) parts.push(circle([x(event.at), y], 9, { fill: "text", name: "event" }));
      else parts.push(rect(x(event.at), y - 18, x(event.to) - x(event.at), 36, { fill: "tint", name: "span" }));
      const middle = x(event.to === undefined ? event.at : (event.at + event.to) / 2);
      if (event.text) parts.push(label(event.text, [middle, y - 22], 0.5, 1, { size: SMALL }));
    }
    return parts;
  });

  const { node } = assemble([axis, ...marks, ...rows.flat()], options, "lanes");
  return Object.assign(node, { parts: { axis, lanes: rows } }) as Lanes;
}
