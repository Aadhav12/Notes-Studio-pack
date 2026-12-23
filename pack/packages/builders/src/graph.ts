// graph(): axes, curves, points and shading whose parameters can be animated (SPEC 6).
import { adopt, type Animation, type NodeHandle, type NodeOptions } from "@notes/engine/build.ts";
import { all, circle, group, sequence, strokes, text } from "@notes/engine/studio.ts";
import { BODY_SIZE } from "@notes/engine/model.ts";
import { smooth, type Point, type Stroke } from "@notes/engine/pen.ts";
import { random } from "@notes/engine/random.ts";
import type { ColorRole } from "@notes/tokens";

export type Curve1 = (x: number) => number;

export interface GraphOptions extends NodeOptions {
  x: [number, number];
  y: [number, number];
  width?: number;
  height?: number;
  xLabel?: string;
  yLabel?: string;
  /** Values to mark, or the step between marks. */
  xTicks?: number | number[];
  yTicks?: number | number[];
  size?: number;
}
export interface PlotOptions { label?: string; color?: ColorRole; dashed?: boolean }
export interface PointOptions { label?: string; guides?: boolean }

export type Curve = NodeHandle & {
  /** Slides and bends into another function, taking its label and any points on it with it. */
  to(f: Curve1, seconds?: number): Animation;
};
export type GraphPoint = NodeHandle & { readonly value: [number, number] };

export type Graph = NodeHandle & {
  readonly parts: { axes: NodeHandle };
  enter(seconds?: number): Animation;
  exit(seconds?: number): Animation;
  plot(f: Curve1, options?: PlotOptions): Curve;
  point(x: number, y: number, options?: PointOptions): GraphPoint;
  /** Where two curves cross. */
  intersect(a: Curve, b: Curve, options?: PointOptions): GraphPoint;
  /** Where a curve crosses an axis. */
  intercept(curve: Curve, axis: "x" | "y", options?: PointOptions): GraphPoint;
  /** Shading under a curve, or between two, from one x to another. */
  area(f: Curve1, options?: { from?: number; to?: number; below?: Curve1 }): NodeHandle;
};

const SAMPLES = 64, STEPS = 16;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Points evenly spaced along a line, so that two shapes of it can be blended. */
function resample(line: Point[], count: number): Point[] {
  const at = [0];
  for (let i = 1; i < line.length; i++) at.push(at[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
  const total = at.at(-1)!;
  let j = 1;
  return Array.from({ length: count }, (_, k) => {
    const want = (total * k) / (count - 1);
    while (j < line.length - 1 && at[j]! < want) j++;
    const a = line[j - 1]!, b = line[j]!, t = (want - at[j - 1]!) / (at[j]! - at[j - 1]! || 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });
}

/** The first x in the range where f changes sign. */
function zero(f: Curve1, from: number, to: number): number | null {
  let a = from, fa = f(a);
  for (let i = 1; i <= 400; i++) {
    const b = from + ((to - from) * i) / 400, fb = f(b);
    if (Number.isFinite(fa) && Number.isFinite(fb) && (fa === 0 || fa * fb <= 0)) {
      let lo = a, hi = b;
      for (let n = 0; n < 40; n++) {
        const mid = (lo + hi) / 2;
        if (f(lo) * f(mid) <= 0) hi = mid;
        else lo = mid;
      }
      return (lo + hi) / 2;
    }
    a = b;
    fa = fb;
  }
  return null;
}

export function graph(options: GraphOptions): Graph {
  const [x0, x1] = options.x, [y0, y1] = options.y;
  if (!(x1 > x0) || !(y1 > y0)) throw new Error("graph() needs x: [low, high] and y: [low, high]");
  const size = options.size ?? BODY_SIZE;
  const width = options.width ?? 800, height = options.height ?? 560;
  const left = size * 2.4, top = size * 1.8;
  const X = (x: number) => left + ((x - x0) / (x1 - x0)) * width;
  const Y = (y: number) => top + height - ((y - y0) / (y1 - y0)) * height;
  // Axes cross at zero where zero is in range.
  const axisY = Math.min(y1, Math.max(y0, 0)), axisX = Math.min(x1, Math.max(x0, 0));

  const words = (value: string, x: number, y: number, anchor: "start" | "middle" | "end", color: ColorRole = "text", scale = 1) => {
    const node = text(value, { size: size * scale, color });
    node.data.x = x - (anchor === "middle" ? node.width / 2 : anchor === "end" ? node.width : 0);
    node.data.y = y - node.height / 2;
    return node;
  };
  const ticks = (given: number | number[] | undefined, low: number, high: number): number[] => {
    if (Array.isArray(given)) return given;
    if (given === undefined) return [];
    if (!(given > 0) || (high - low) / given > 40) throw new Error("graph() ticks need a step above 0 giving at most 40 marks");
    const out: number[] = [];
    for (let v = Math.ceil(low / given) * given; v <= high + given * 1e-9; v += given) out.push(+v.toFixed(6));
    return out;
  };

  const head = 14;
  const marks: NodeHandle[] = [
    strokes([[[X(x0), Y(axisY)], [X(x1) + 24, Y(axisY)]], [[X(x1) + 24 - head, Y(axisY) - head * 0.6], [X(x1) + 24, Y(axisY)], [X(x1) + 24 - head, Y(axisY) + head * 0.6]]], { name: "x axis" }),
    strokes([[[X(axisX), Y(y0)], [X(axisX), Y(y1) - 24]], [[X(axisX) - head * 0.6, Y(y1) - 24 + head], [X(axisX), Y(y1) - 24], [X(axisX) + head * 0.6, Y(y1) - 24 + head]]], { name: "y axis" }),
  ];
  for (const v of ticks(options.xTicks, x0, x1)) {
    if (v === axisX) continue;
    marks.push(strokes([[[X(v), Y(axisY) - 7], [X(v), Y(axisY) + 7]]]), words(String(v), X(v), Y(axisY) + size * 0.9, "middle", "text", 0.85));
  }
  for (const v of ticks(options.yTicks, y0, y1)) {
    if (v === axisY) continue;
    marks.push(strokes([[[X(axisX) - 7, Y(v)], [X(axisX) + 7, Y(v)]]]), words(String(v), X(axisX) - 14, Y(v), "end", "text", 0.85));
  }
  if (options.xLabel) marks.push(words(options.xLabel, X(x1) + 34, Y(axisY), "start", "ink"));
  if (options.yLabel) marks.push(words(options.yLabel, X(axisX), Y(y1) - 24 - size * 0.8, "middle", "ink"));
  const axes = group(marks, { name: "axes" });
  const node = group([axes], { at: options.at, pen: options.pen, opacity: options.opacity, name: options.name ?? "graph" }) as Graph;

  /** The visible part of a curve, as a fixed number of points. */
  const trace = (f: Curve1): Point[] => {
    let best: Point[] = [], run: Point[] = [];
    let before: Point | null = null;
    const inside = (p: Point) => p[1] >= y0 && p[1] <= y1;
    const cut = (a: Point, b: Point): Point => {
      const edge = b[1] > y1 || a[1] > y1 ? y1 : y0;
      const t = (edge - a[1]) / (b[1] - a[1] || 1);
      return [a[0] + (b[0] - a[0]) * t, edge];
    };
    for (let i = 0; i <= 200; i++) {
      const x = x0 + ((x1 - x0) * i) / 200, p: Point = [x, f(x)];
      if (!Number.isFinite(p[1])) {
        run = [];
        before = null;
        continue;
      }
      if (inside(p)) {
        if (before && !inside(before)) run = [cut(before, p)];
        run.push(p);
        if (run.length > best.length) best = run;
      } else if (before && inside(before)) {
        run.push(cut(before, p));
        if (run.length > best.length) best = run;
        run = [];
      }
      before = p;
    }
    if (best.length < 2) throw new Error("That function does not show inside the graph's ranges");
    return resample(best.map(([x, y]) => [X(x), Y(y)]), SAMPLES);
  };

  const curveLines = (f: Curve1, dashed: boolean): Stroke[] => {
    const r = random("curve wobble");
    const line = trace(f).map(([x, y]): Point => [x + r.noise(0.7), y + r.noise(0.7)]);
    return dashed ? Array.from({ length: SAMPLES / 4 }, (_, i) => line.slice(i * 4, i * 4 + 3)) : [line];
  };

  interface Tracked { node: Curve; f: Curve1; options: PlotOptions; label: NodeHandle | null }
  interface Follower {
    on: Tracked[];
    find(f: (c: Tracked) => Curve1): [number, number];
    dot: NodeHandle;
    guides: NodeHandle | null;
    label: NodeHandle | null;
    point: { value: [number, number] };
  }
  const curves: Tracked[] = [];
  const followers: Follower[] = [];

  const labelSpot = (f: Curve1): Point => {
    const end = trace(f).at(-1)!;
    return [end[0] + 12, end[1]];
  };

  const dotLines = ([x, y]: [number, number]): Stroke[] =>
    [smooth(Array.from({ length: 13 }, (_, i): Point => [X(x) + 7 * Math.cos(i / 1.9), Y(y) + 7 * Math.sin(i / 1.9)]))];
  const guideLines = ([x, y]: [number, number]): Stroke[] => {
    const dash = (a: Point, b: Point) => Array.from({ length: 10 }, (_, i): Stroke => {
      const at = (t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      return [at(i / 10), at((i + 0.55) / 10)];
    });
    return [...dash([X(x), Y(y)], [X(x), Y(axisY)]), ...dash([X(x), Y(y)], [X(axisX), Y(y)])];
  };

  /** A later shape for a pen object, and the animation to it. */
  const reshape = (target: NodeHandle, shapes: Stroke[][], seconds: number): Animation => {
    const keys = (target.data.keys ??= []);
    const from = keys.length;
    keys.push(...shapes);
    return target.morphTo(from, keys.length, seconds);
  };
  const glide = (target: NodeHandle, spots: Point[], seconds: number): Animation => {
    const h = target.data.bounds.h;
    return sequence(...spots.map(([x, y]) => target.moveTo([x, y - h / 2], seconds / spots.length, "linear")));
  };

  const add = (child: NodeHandle) => adopt(node, child);

  const follow = (on: Tracked[], find: Follower["find"], opts: PointOptions): GraphPoint => {
    const value = find((c) => c.f);
    const dot = strokes(dotLines(value), { fill: "ink", color: "ink", name: "point" });
    const guides = opts.guides ? strokes(guideLines(value), { color: "quiet", name: "guides" }) : null;
    const label = opts.label ? words(opts.label, X(value[0]) + 14, Y(value[1]) - size * 0.7, "start", "ink") : null;
    const made = group([...(guides ? [guides] : []), dot, ...(label ? [label] : [])], { name: opts.label ?? "point" });
    add(made);
    const point = Object.defineProperty(made, "value", { get: () => follower.point.value }) as GraphPoint;
    const follower: Follower = { on, find, dot, guides, label, point: { value } };
    followers.push(follower);
    return point;
  };

  const tracked = (curve: Curve) => {
    const found = curves.find((c) => c.node === curve);
    if (!found) throw new Error("That curve belongs to another graph");
    return found;
  };

  return Object.assign(node, {
    parts: { axes },
    enter: (seconds?: number) => node.write(seconds),
    exit: (seconds = 0.5) => node.fadeOut(seconds),
    plot(f: Curve1, opts: PlotOptions = {}): Curve {
      const line = strokes(curveLines(f, !!opts.dashed), { color: opts.color ?? "ink", name: opts.label ?? "curve" });
      const spot = opts.label ? labelSpot(f) : null;
      const label = opts.label ? words(opts.label, spot![0], spot![1], "start", opts.color ?? "ink") : null;
      const curve = group(label ? [line, label] : [line], { name: opts.label ?? "curve" }) as Curve;
      add(curve);
      const entry: Tracked = { node: curve, f, options: opts, label };
      curves.push(entry);
      return Object.assign(curve, {
        to: (next: Curve1, seconds = 1) => {
          const from = entry.f;
          const between = Array.from({ length: STEPS }, (_, i) => {
            const t = ease((i + 1) / STEPS);
            return (x: number) => from(x) * (1 - t) + next(x) * t;
          });
          const moves = [reshape(line, between.map((g) => curveLines(g, !!opts.dashed)), seconds)];
          if (label) moves.push(glide(label, between.map(labelSpot), seconds));
          for (const p of followers.filter((p) => p.on.includes(entry))) {
            const values = between.map((g) => p.find((c) => (c === entry ? g : c.f)));
            moves.push(reshape(p.dot, values.map(dotLines), seconds));
            if (p.guides) moves.push(reshape(p.guides, values.map(guideLines), seconds));
            if (p.label) moves.push(glide(p.label, values.map(([x, y]): Point => [X(x) + 14, Y(y) - size * 0.7]), seconds));
            p.point.value = values.at(-1)!;
          }
          entry.f = next;
          return all(...moves);
        },
      });
    },
    point: (x: number, y: number, opts: PointOptions = {}) => follow([], () => [x, y], opts),
    intersect(a: Curve, b: Curve, opts: PointOptions = {}): GraphPoint {
      const first = tracked(a), second = tracked(b);
      return follow([first, second], (f) => {
        const g = f(first), h = f(second);
        const x = zero((v) => g(v) - h(v), x0, x1);
        if (x === null) throw new Error("Those curves do not cross inside the graph");
        return [x, g(x)];
      }, opts);
    },
    intercept(curve: Curve, axis: "x" | "y", opts: PointOptions = {}): GraphPoint {
      const entry = tracked(curve);
      return follow([entry], (f) => {
        const g = f(entry);
        if (axis === "y") return [axisX, g(axisX)];
        const x = zero(g, x0, x1);
        if (x === null) throw new Error("That curve does not cross the x axis inside the graph");
        return [x, 0];
      }, opts);
    },
    area(f: Curve1, opts: { from?: number; to?: number; below?: Curve1 } = {}): NodeHandle {
      const from = opts.from ?? x0, to = opts.to ?? x1, floor = opts.below ?? (() => axisY);
      const clamp = (y: number) => Math.min(y1, Math.max(y0, y));
      const xs = Array.from({ length: 49 }, (_, i) => from + ((to - from) * i) / 48);
      const outline: Point[] = [...xs.map((x): Point => [X(x), Y(clamp(f(x)))]), ...xs.reverse().map((x): Point => [X(x), Y(clamp(floor(x)))])];
      // Slanting lines clipped to the outline.
      const sums = outline.map(([x, y]) => x + y);
      const lines: Stroke[] = [];
      for (let k = Math.min(...sums) + 8; k < Math.max(...sums); k += 18) {
        const cross: Point[] = [];
        outline.forEach((a, i) => {
          const b = outline[(i + 1) % outline.length]!, da = a[0] + a[1] - k, db = b[0] + b[1] - k;
          if (da < 0 === db < 0) return;
          const t = da / (da - db);
          cross.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        });
        cross.sort((p, q) => p[0] - q[0]);
        for (let i = 0; i + 1 < cross.length; i += 2) lines.push([cross[i]!, cross[i + 1]!]);
      }
      if (!lines.length) throw new Error("area() has nothing between those limits");
      const made = strokes(lines, { color: "ink", name: "area" });
      add(made);
      return made;
    },
  });
}
