import type { NodeHandle } from "@notes/engine/build.ts";
import { text, title } from "@notes/engine/studio.ts";
import { component, scale, stacked, type Common, type Component } from "../component.ts";

export interface KeyNumberProps extends Common {
  value: string;
  label: string;
  note?: string;
}

export function keyNumber(props: KeyNumberProps): Component<{ value: NodeHandle; label: NodeHandle; note: NodeHandle | null }> {
  const { size } = scale(props);
  const value = title(props.value, { size: size * 2.9 });
  const label = text(props.label, { size, at: [0, value.height] });
  const note = props.note ? text(props.note, { size: size * 0.85, color: "quiet", at: [0, stacked([label]) + size * 0.3] }) : null;
  return component("key number", props, [value, label, ...(note ? [note] : [])], { value, label, note });
}
