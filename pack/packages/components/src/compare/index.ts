import type { NodeHandle } from "@notes/engine/build.ts";
import { group, line, text, title } from "@notes/engine/studio.ts";
import { component, scale, stacked, type Common, type Component } from "../component.ts";

export interface CompareSide {
  title: string;
  points?: string[];
  verdict?: string;
  /** Writes the verdict in the pen colour. */
  yes?: boolean;
}
export interface CompareProps extends Common {
  left: CompareSide;
  right: CompareSide;
  /** Width of each side. */
  width?: number;
}

export function compare(props: CompareProps): Component<{ left: NodeHandle; right: NodeHandle; divider: NodeHandle }> {
  const { size, u } = scale(props);
  const width = props.width ?? 300 * u, gap = 62 * u;
  const side = (s: CompareSide, x: number, name: string) => {
    const parts = [title(s.title, { size: size * 1.35, at: [x, 0] })];
    let y = parts[0]!.height + 8 * u;
    for (const point of s.points ?? []) {
      const p = text(point, { size, width, at: [x, y] });
      parts.push(p);
      y += p.height + 0.35 * size;
    }
    if (s.verdict) parts.push(title(s.verdict, { size: size * 1.7, color: s.yes ? "ink" : "text", at: [x, y + 0.4 * size] }));
    return { node: group(parts, { name }), bottom: stacked(parts) };
  };
  const left = side(props.left, 0, "left"), right = side(props.right, width + gap, "right");
  const x = width + gap / 2;
  const divider = line([x, 4 * u], [x, Math.max(left.bottom, right.bottom)], { color: "rule" });
  return component("comparison", props, [left.node, divider, right.node], { left: left.node, right: right.node, divider });
}
