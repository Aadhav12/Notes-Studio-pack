import type { NodeHandle } from "@notes/engine/build.ts";
import { hatch, rect, text } from "@notes/engine/studio.ts";
import { component, scale, type Common, type Component } from "../component.ts";
import { share } from "../progress.ts";

export interface ProgressBarProps extends Common {
  value: number;
  max?: number;
  label?: string;
  /** Shown instead of the percentage. */
  text?: string;
}

export function progressBar(props: ProgressBarProps): Component<{ label: NodeHandle; reading: NodeHandle; outline: NodeHandle; fill: NodeHandle[] }> {
  const { size, u } = scale(props);
  const { part, reading: shown } = share(props);
  const w = 420 * u;
  const label = text(props.label ?? "", { size });
  const reading = text(shown, { size, color: "ink" });
  reading.data.x = w - reading.width;
  const top = label.height + 4 * u, filled = (w - 12 * u) * part;
  const outline = rect(3 * u, top + 4 * u, w - 6 * u, 26 * u);
  const fill = filled > 4 * u ? [rect(6 * u, top + 7 * u, filled, 20 * u, { fill: "tint", color: "tint" }), hatch(6 * u, top + 7 * u, filled, 20 * u, { gap: 9 * u })] : [];
  return component("progress bar", props, [label, outline, ...fill, reading], { label, reading, outline, fill });
}
