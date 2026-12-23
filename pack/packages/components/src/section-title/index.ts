import type { NodeHandle } from "@notes/engine/build.ts";
import { line, text, title } from "@notes/engine/studio.ts";
import { component, scale, stacked, type Common, type Component } from "../component.ts";

export interface SectionTitleProps extends Common {
  text: string;
  note?: string;
  underline?: boolean;
}

export function sectionTitle(props: SectionTitleProps): Component<{ heading: NodeHandle; underline: NodeHandle[]; note: NodeHandle | null }> {
  const { size, u } = scale(props);
  const heading = title(props.text, { size: size * 2.9 });
  const w = heading.width, h = heading.height;
  const underline = props.underline === false ? [] : [line([0, h + 3 * u], [w, h + 3 * u]), line([0.03 * w, h + 9 * u], [0.98 * w, h + 9 * u])];
  for (const stroke of underline) stroke.data.color = "ink";
  const note = props.note ? text(props.note, { size: size * 0.85, color: "quiet", at: [0, stacked([heading, ...underline]) + 8 * u] }) : null;
  return component("section title", props, [heading, ...underline, ...(note ? [note] : [])], { heading, underline, note });
}
