// Everything about one moment of a Movie, computed directly from the time (SPEC 4.2).
import type { Bounds, Easing, Movie, NodeData, Prop } from "./model.ts";
import { baseValue } from "./execute.ts";
import type { Point } from "./pen.ts";

export type NodeState = Record<Prop, number> & { visible: boolean };
export type Frame = Record<string, NodeState>;

const ease: Record<Easing, (t: number) => number> = {
  linear: (t) => t,
  smooth: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  out: (t) => 1 - (1 - t) ** 3,
};

const PROPS: Prop[] = ["x", "y", "rotation", "scale", "opacity", "progress", "morph"];
const EPSILON = 1e-9;

export function stateAt(movie: Movie, t: number): Frame {
  const frame: Frame = {};
  for (const node of Object.values(movie.nodes)) {
    const state = { visible: t + EPSILON >= node.born && (node.died === undefined || t + EPSILON < node.died) } as NodeState;
    for (const prop of PROPS) state[prop] = baseValue(node, prop);
    frame[node.id] = state;
  }
  const started = new Set<string>();
  // Entries are sorted by start: the latest one that has begun wins.
  for (const e of movie.entries) {
    const key = `${e.node} ${e.prop}`;
    const state = frame[e.node]!;
    if (e.start <= t + EPSILON) {
      const p = e.duration ? Math.min(1, Math.max(0, (t - e.start) / e.duration)) : 1;
      state[e.prop] = e.from + (e.to - e.from) * ease[e.easing](p);
      started.add(key);
    } else if (!started.has(key)) {
      state[e.prop] = e.from;
      started.add(key);
    }
  }
  return frame;
}

/** Maps a point in a node's own coordinates to scene coordinates. */
export function toScene(movie: Movie, frame: Frame, node: NodeData, [x, y]: Point): Point {
  let n: NodeData | undefined = node;
  while (n) {
    const s = frame[n.id]!;
    const [ax, ay] = n.anchor;
    const angle = (s.rotation * Math.PI) / 180, cos = Math.cos(angle), sin = Math.sin(angle);
    const dx = (x - ax) * s.scale, dy = (y - ay) * s.scale;
    x = s.x + ax + dx * cos - dy * sin;
    y = s.y + ay + dx * sin + dy * cos;
    n = n.parent ? movie.nodes[n.parent] : undefined;
  }
  return [x, y];
}

export function sceneBounds(movie: Movie, frame: Frame, node: NodeData): Bounds {
  const b = node.bounds;
  const corners = ([[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]] as Point[]).map((p) => toScene(movie, frame, node, p));
  const xs = corners.map((c) => c[0]), ys = corners.map((c) => c[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

/** Whether a node can currently be seen, taking its parents into account. */
export function isShown(movie: Movie, frame: Frame, node: NodeData): boolean {
  for (let n: NodeData | undefined = node; n; n = n.parent ? movie.nodes[n.parent] : undefined) {
    const s = frame[n.id]!;
    if (!s.visible || s.opacity <= 0.001 || (n === node && n.kind !== "group" && s.progress <= 0)) return false;
  }
  return true;
}

function distanceToStroke(p: Point, stroke: Point[]): number {
  let best = Infinity;
  for (let i = 1; i < stroke.length; i++) {
    const a = stroke[i - 1]!, b = stroke[i]!;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
  }
  return best;
}

/** The topmost visible object at a point: text by its box, pen paths by their lines. */
export function hitTest(movie: Movie, frame: Frame, point: Point, reach = 12): NodeData | null {
  const order: NodeData[] = [];
  const walk = (id: string) => {
    const node = movie.nodes[id]!;
    order.push(node);
    node.children.forEach(walk);
  };
  movie.roots.forEach(walk);
  for (const node of order.reverse()) {
    if (node.kind === "group" || node.swipe || !isShown(movie, frame, node)) continue;
    const b = sceneBounds(movie, frame, node);
    const inside = point[0] >= b.x - reach && point[0] <= b.x + b.w + reach && point[1] >= b.y - reach && point[1] <= b.y + b.h + reach;
    if (!inside) continue;
    if (!node.strokes || node.fill) return node;
    if (node.strokes.some((s) => distanceToStroke(point, s.map((q) => toScene(movie, frame, node, q))) <= reach)) return node;
  }
  return null;
}
