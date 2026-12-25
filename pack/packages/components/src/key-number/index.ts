import { extra, pop } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { text, title, line, sequence } from "@notes/engine/studio.ts";
import { component, scale, stacked, type Common } from "../component.ts";

export interface KeyNumberProps extends Common {
  value: string;
  label: string;
  note?: string;
}

export function keyNumber(props: KeyNumberProps) {
  const { size, u } = scale(props);
  const value = title(props.value, { size: size * 2.9 });
  const label = text(props.label, { size, at: [0, value.height] });
  const note = props.note ? text(props.note, { size: size * 0.85, color: "quiet", at: [0, stacked([label]) + size * 0.3] }) : null;
  const node = component("key number", props, [value, label, ...(note ? [note] : [])], { value, label, note });
  const box = value.box();
  return Object.assign(node, {
    /** Makes the figure jump, then underlines it. */
    emphasise: (seconds?: number) => {
      const rule = extra(node, line([box.x, box.y + box.h + u], [box.x + box.w, box.y + box.h - u], { color: "ink" }));
      return sequence(pop(value), rule.write(seconds));
    },
  });
}
