import { extra, item } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { group, line, text, title, rect, all, sequence } from "@notes/engine/studio.ts";
import { component, scale, stacked, type Common } from "../component.ts";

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

export function compare(props: CompareProps) {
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
    const verdict = s.verdict ? title(s.verdict, { size: size * 1.7, color: s.yes ? "ink" : "text", at: [x, y + 0.4 * size] }) : null;
    if (verdict) parts.push(verdict);
    const node = group(parts, { name });
    return { node, verdict, x, bottom: stacked(parts) };
  };
  const left = side(props.left, 0, "left"), right = side(props.right, width + gap, "right");
  const x = width + gap / 2;
  const divider = line([x, 4 * u], [x, Math.max(left.bottom, right.bottom)], { color: "rule" });
  const later = [left.verdict, right.verdict].filter((v) => v !== null);
  const node = component("comparison", props, [left.node, divider, right.node], { left: left.node, right: right.node, divider }, later);
  const sides = [left, right];
  const bottom = Math.max(left.bottom, right.bottom);
  return Object.assign(node, {
    /** Writes the verdicts: both, or only that of side 0 or 1. */
    verdict: (side?: number, seconds?: number) => {
      const wanted = side === undefined ? later : [sides[item(side, 2, "side")]!.verdict].filter((v) => v !== null);
      return sequence(...wanted.map((v) => v.write(seconds)));
    },
    /** Rings one side and fades the other. The side marked yes is taken if none is given. */
    choose: (side = props.right.yes ? 1 : 0, seconds?: number) => {
      const chosen = sides[item(side, 2, "side")]!;
      const ring = extra(node, rect(chosen.x - 14 * u, -8 * u, width + 28 * u, bottom + 18 * u, { color: "ink" }));
      return all(ring.write(seconds), sides[1 - side]!.node.fadeTo(0.4));
    },
  });
}
