import type { NodeHandle } from "@notes/engine/build.ts";
import { group } from "@notes/engine/studio.ts";
import { component, dashes, label, scale, type Common } from "../component.ts";
import { tetrahedron, type TetraGroups } from "../tetra-centre/index.ts";

export interface MirrorPairProps extends Common, TetraGroups {
  leftLabel?: string;
  rightLabel?: string;
}

export function mirrorPair(props: MirrorPairProps) {
  const { size, u } = scale(props);
  const half = (cx: number, mirrored: boolean, caption: string | undefined, name: string) => {
    const t = tetrahedron(cx, 92 * u, props, mirrored, size);
    const under = caption ? [label(caption, cx, 232 * u, "middle", { size, color: "ink" })] : [];
    return group([t.carbon, ...t.bonds, ...t.labels, ...under], { name });
  };
  const left = half(120 * u, false, props.leftLabel, "molecule");
  const mirror = group([dashes([250 * u, 8 * u], [250 * u, 190 * u], 15 * u), label("mirror", 250 * u, 218 * u, "middle", { size: size * 0.9, color: "ink" })], { name: "mirror" });
  const right = half(380 * u, true, props.rightLabel, "mirror image");
  const node = component("mirror pair", props, [left, mirror, right], { left, mirror, right }, [right]);
  return Object.assign(node, {
    /** Draws the reflection. */
    reflect: (seconds?: number) => right.write(seconds),
  });
}
