// Mechanism arrows (SPEC 6): from where the electrons are to where they go, routed round the structure.
import { build, type NodeHandle } from "@notes/engine/build.ts";
import { strokes } from "@notes/engine/studio.ts";
import type { Point, Stroke } from "@notes/engine/pen.ts";
import type { ColorRole } from "@notes/tokens";
import { drawn, sites, type Box, type Site } from "./molecule.ts";

export interface CurlyOptions {
  /** A fish-hook, for one electron. */
  half?: boolean;
  /** Which side to bow to, looking along the arrow. Chosen for you otherwise. */
  side?: "left" | "right";
  color?: ColorRole;
}

/** Where something in a molecule is on the page. */
function onPage(site: Site, p: Point): Point {
  const { x, y, scale, rotation, anchor: [ax, ay] } = site.owner.data;
  const a = (rotation * Math.PI) / 180, dx = (p[0] - ax) * scale, dy = (p[1] - ay) * scale;
  return [x + ax + dx * Math.cos(a) - dy * Math.sin(a), y + ay + dx * Math.sin(a) + dy * Math.cos(a)];
}

const toSegment = (p: Point, a: Point, b: Point) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
};

export function curly(from: NodeHandle, to: NodeHandle, options: CurlyOptions = {}): NodeHandle {
  const start = sites.get(from), end = sites.get(to);
  if (!start || !end) throw new Error("curly() goes between parts of molecules: m.atom(), m.bond() or m.lonePair()");
  const s = onPage(start, start.at), e = onPage(end, end.at);
  const length = Math.hypot(e[0] - s[0], e[1] - s[1]);
  if (length < 8) throw new Error("curly() needs two different places");
  const u: Point = [(e[0] - s[0]) / length, (e[1] - s[1]) / length];
  const n: Point = [u[1], -u[0]]; // To the left of the way the arrow goes.

  const lines: Stroke[] = [], boxes: Box[] = [];
  for (const m of drawn.get(build().scene) ?? []) {
    const site = { owner: m.owner } as Site;
    lines.push(...m.lines.map((l) => l.map((p) => onPage(site, p))));
    for (const b of m.boxes) {
      const [x, y] = onPage(site, [b.x, b.y]);
      boxes.push({ x, y, w: b.w * m.owner.data.scale, h: b.h * m.owner.data.scale });
    }
  }

  const curve = (height: number): Stroke => {
    const c1: Point = [s[0] + u[0] * length * 0.1 + n[0] * height, s[1] + u[1] * length * 0.1 + n[1] * height];
    const c2: Point = [e[0] - u[0] * length * 0.1 + n[0] * height, e[1] - u[1] * length * 0.1 + n[1] * height];
    const all = Array.from({ length: 41 }, (_, i): Point => {
      const t = i / 40, v = 1 - t;
      return [0, 1].map((k) => v * v * v * s[k]! + 3 * v * v * t * c1[k]! + 3 * v * t * t * c2[k]! + t * t * t * e[k]!) as Point;
    });
    // The ends stop short of what they join.
    return all.filter((p) => Math.hypot(p[0] - s[0], p[1] - s[1]) > start.radius && Math.hypot(p[0] - e[0], p[1] - e[1]) > end.radius);
  };
  const cost = (height: number) => {
    const points = curve(height);
    const inside = points.slice(3, -3).filter((p) =>
      lines.some((l) => toSegment(p, l[0]!, l.at(-1)!) < 14) || boxes.some((b) => p[0] > b.x - 6 && p[0] < b.x + b.w + 6 && p[1] > b.y - 6 && p[1] < b.y + b.h + 6)).length;
    // Bows upward when there is nothing else to choose between them.
    return inside * 10 + Math.abs(height) / length + (n[1] * height > 0 ? 0.2 : 0);
  };
  const sign = options.side === "left" ? [1] : options.side === "right" ? [-1] : [1, -1];
  const heights = sign.flatMap((k) => [0.35, 0.55, 0.8, 1.1].map((f) => k * Math.max(48, f * length)));
  const best = heights.reduce((a, h) => (cost(h) < cost(a) ? h : a));
  const line = curve(best);
  if (line.length < 4) throw new Error("Those two places are too close for an arrow");

  const tip = line.at(-1)!, back = line.at(-4)!;
  const heading = Math.atan2(tip[1] - back[1], tip[0] - back[0]);
  const barb = (turn: number): Stroke => [[tip[0] - 20 * Math.cos(heading + turn), tip[1] - 20 * Math.sin(heading + turn)], tip];
  // A fish-hook keeps the barb on the outside of the curve.
  const head = options.half ? [barb(best > 0 ? 0.5 : -0.5)] : [barb(0.5), barb(-0.5)];
  return strokes([line, ...head], { color: options.color ?? "ink", name: options.half ? "fish-hook arrow" : "curly arrow" });
}
