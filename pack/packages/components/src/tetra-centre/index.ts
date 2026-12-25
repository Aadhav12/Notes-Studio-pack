import { item, pop } from "../actions.ts";
// A carbon with two flat bonds, one wedge coming forward and one dashed bond going back.
import type { NodeHandle } from "@notes/engine/build.ts";
import { circle, line, polygon } from "@notes/engine/studio.ts";
import type { Point } from "@notes/engine/pen.ts";
import { component, label, scale, type Common } from "../component.ts";

export interface TetraGroups {
  top: string;
  left: string;
  back: string;
  front: string;
}
export interface TetraCentreProps extends Common, TetraGroups {
  mirrored?: boolean;
  /** A tinted disc behind the carbon. */
  tint?: boolean;
  caption?: string;
}

/** The carbon, its four bonds and their groups, centred on (cx, cy). Shared with the mirror pair. */
export function tetrahedron(cx: number, cy: number, groups: TetraGroups, mirrored: boolean, size: number) {
  const u = size / 20, reach = 62, flip = mirrored ? -1 : 1;
  const towards = (angle: number, r: number): Point => [cx + flip * r * u * Math.cos((angle * Math.PI) / 180), cy - r * u * Math.sin((angle * Math.PI) / 180)];
  const carbon = label("C", cx, cy + 8 * u, "middle", { size: 26 * u });
  const bonds: NodeHandle[] = [];
  const labels: NodeHandle[] = [];
  const places = [[groups.top, 90, "flat"], [groups.left, 205, "flat"], [groups.back, -22, "back"], [groups.front, -66, "front"]] as const;
  for (const [name, angle, kind] of places) {
    const a = towards(angle, 17), b = towards(angle, reach), tip = towards(angle, reach + 15);
    const d: Point = [b[0] - a[0], b[1] - a[1]];
    const length = Math.hypot(...d);
    const across: Point = [-d[1] / length, d[0] / length];
    const beside = (p: Point, w: number): Point => [p[0] + across[0] * w * u, p[1] + across[1] * w * u];
    if (kind === "flat") bonds.push(line(a, b));
    else if (kind === "front") bonds.push(polygon([a, beside(b, 5.5), beside(b, -5.5)], { fill: "text" }));
    else
      for (let i = 1; i <= 8; i++) {
        const at: Point = [a[0] + d[0] * (i / 8), a[1] + d[1] * (i / 8)];
        bonds.push(line(beside(at, (5.5 * i) / 8), beside(at, (-5.5 * i) / 8)));
      }
    const offset = (tip[0] - cx) / u;
    const steep = Math.abs(angle) > 60 && angle < 0;
    const anchor = Math.abs(offset) < 4 ? "middle" : steep ? (offset > 0 ? "start" : "end") : offset > 0 ? "start" : "end";
    labels.push(label(name, tip[0], tip[1] + (angle === 90 ? 2 : 8) * u, anchor, { size: 24 * u }));
  }
  return { carbon, bonds, labels };
}

export function tetraCentre(props: TetraCentreProps) {
  const { size, u } = scale(props);
  const cx = 120 * u, cy = 92 * u;
  const blob = props.tint ? circle([cx, cy], 20 * u, { fill: "tint", color: "tint" }) : null;
  const { carbon, bonds, labels } = tetrahedron(cx, cy, props, !!props.mirrored, size);
  const caption = props.caption ? label(props.caption, cx, 212 * u, "middle", { size, color: "ink" }) : null;
  const flat = bonds.map((bond, i) => [bond, i] as const);
  // Carbon first, then each bond followed by its group, as they would be drawn.
  const groupOf = (i: number) => (i < 2 ? i : i < 10 ? 2 : 3);
  const drawn = [0, 1, 2, 3].flatMap((g) => [...flat.filter(([, i]) => groupOf(i) === g).map(([b]) => b), labels[g]!]);
  const node = component("tetrahedral centre", props, [...(blob ? [blob] : []), carbon, ...drawn, ...(caption ? [caption] : [])], { carbon, bonds, labels, caption });
  return Object.assign(node, {
    /** Makes one of the four groups jump. */
    point: (index: number, seconds?: number) => pop(labels[item(index, labels.length, "group")]!, seconds),
  });
}
