import { findPhrase } from "./narration.ts";
// The module a script sees as "@notes/studio". Keep studio.d.ts in step with it.
import type { ColorRole } from "@notes/tokens";
import type { RevealSettings } from "./reveal.ts";
import { Animation, NodeHandle, build, checkedGap, textNode, waitFor, type NodeOptions, type Playable, type TextOptions } from "./build.ts";
import { arrow as penArrow, box, hatch as penHatch, line as penLine, ring, smooth, type Point, type Stroke } from "./pen.ts";
import { around, highlight } from "./annotate.ts";
import { random } from "./random.ts";
import { BODY_SIZE, type Bounds } from "./model.ts";

export { align, distribute, stack, grid, nextTo } from "./layout.ts";
export { random, around, highlight };

export interface Stage {
  /** Puts a node on screen from this moment. */
  add<T extends NodeHandle>(node: T): T;
  wait(seconds: number): Animation;
  readonly time: number;
}

export interface SceneDefinition {
  name: string;
  options: { beats?: Record<string, number> };
  body: (s: Stage) => Generator<Animation, unknown, unknown>;
}

export function scene(name: string, body: SceneDefinition["body"], options: SceneDefinition["options"] = {}): SceneDefinition {
  return { name, body, options };
}

export function stage(): Stage {
  const add = (node: NodeHandle) => {
    const b = build();
    if (!(node instanceof NodeHandle)) throw new Error("s.add() needs a node, such as text() or rect()");
    if (node.attached) throw new Error(`"${node.data.name}" has already been added`);
    if (node.target) {
      // Highlights and rings become part of what they mark, so they move with it.
      node.data.parent = node.target.data.id;
      node.target.data.children.push(node.data.id);
      node.data.born = b.clock;
      node.attached = true;
      b.notes.push(node);
      return node;
    }
    const attach = (n: NodeHandle) => {
      n.attached = true;
      n.data.born = b.clock;
      for (const child of n.children) attach(child);
    };
    attach(node);
    b.added.push(node);
    return node;
  };
  return { add: add as Stage["add"], wait: waitFor, get time() { return build().clock; } };
}

export const text = (value: string, options: TextOptions = {}) => textNode(String(value), options, { size: BODY_SIZE, family: "hand", lineHeight: 1.25, name: "text" });
export const title = (value: string, options: TextOptions = {}) => textNode(String(value), { color: "ink", ...options }, { size: 100, family: "caps", lineHeight: 1, name: "title" });

export interface ShapeOptions extends NodeOptions {
  /** Fill closed shapes with this colour role, usually "tint". */
  fill?: ColorRole;
}

/** Makes a pen node from points given in scene coordinates; `at`, if given, moves it. */
function shape(name: string, content: string, options: ShapeOptions, make: (seed: string) => Stroke[]): NodeHandle {
  // The seed depends on content only, so the same shape wobbles the same way.
  const strokes = make(`${name} ${content}`);
  const xs = strokes.flatMap((s) => s.map((p) => p[0])), ys = strokes.flatMap((s) => s.map((p) => p[1]));
  const bounds: Bounds = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  return new NodeHandle({ kind: "path", content: `${name} ${content}`, name, bounds, strokes, fill: options.fill, color: "text" }, options);
}

export const line = (from: Point, to: Point, options: ShapeOptions = {}) =>
  shape("line", `${from} ${to}`, options, (seed) => [penLine(random(seed), from, to)]);

export const rect = (x: number, y: number, width: number, height: number, options: ShapeOptions = {}) =>
  shape("rect", `${x} ${y} ${width} ${height}`, options, (seed) => [box(random(seed), x, y, width, height)]);

export const circle = (center: Point, radius: number, options: ShapeOptions = {}) =>
  shape("circle", `${center} ${radius}`, options, (seed) => [ring(random(seed), center[0], center[1], radius)]);

export const arrow = (points: Point[], options: ShapeOptions = {}) => {
  if (points.length < 2) throw new Error("arrow() needs at least two points");
  return shape("arrow", points.join(" "), { color: "ink", ...options }, (seed) => penArrow(random(seed), points, 20));
};

/** A free pen line through the points. */
export const path = (points: Point[], options: ShapeOptions & { closed?: boolean } = {}) => {
  if (points.length < 2) throw new Error("path() needs at least two points");
  return shape("path", `${points.join(" ")} ${!!options.closed}`, options, () => [smooth(points, options.closed)]);
};

/** Several separate pen lines drawn as one object, in order: dashes, ticks, shading. */
export const strokes = (list: Point[][], options: ShapeOptions = {}) => {
  if (!list.length || list.some((s) => s.length < 2)) throw new Error("strokes() needs lines of at least two points");
  return shape("strokes", list.map((s) => s.join(" ")).join(";"), options, () => list);
};

/** Straight edges from point to point, closed: a wedge, say, when filled. */
export const polygon = (points: Point[], options: ShapeOptions = {}) => {
  if (points.length < 3) throw new Error("polygon() needs at least three points");
  return shape("polygon", points.join(" "), options, () => [[...points, points[0]!]]);
};

/** Pencil shading across a box, in the pen colour. */
export const hatch = (x: number, y: number, width: number, height: number, options: NodeOptions & { gap?: number } = {}) =>
  shape("hatch", `${x} ${y} ${width} ${height} ${options.gap ?? 14}`, { color: "ink", ...options }, (seed) => penHatch(random(seed), x, y, width, height, options.gap));

export function group(children: NodeHandle[], options: NodeOptions = {}): NodeHandle {
  for (const child of children) {
    if (child.attached) throw new Error(`Put "${child.data.name}" in its group before adding it`);
  }
  return new NodeHandle({ kind: "group", content: children.map((c) => c.data.id).join(" "), name: "group", bounds: { x: 0, y: 0, w: 0, h: 0 } }, options, children);
}

export const all = (...children: Playable[]) => new Animation({ type: "all", children });
export const sequence = (...children: Playable[]) => new Animation({ type: "sequence", children });
export const stagger = (gap: number, ...children: Playable[]) => new Animation({ type: "stagger", gap: checkedGap(gap), children });
export const wait = waitFor;

/** Plays `body(0)`, `body(1)`, ... one after another. */
export const loop = (times: number, body: (i: number) => Playable) => {
  if (!Number.isInteger(times) || times < 0 || times > 1000) throw new Error("loop() takes a whole number of times, up to 1000");
  return sequence(...Array.from({ length: times }, (_, i) => body(i)));
};

/** Waits until a word or phrase of the narration is spoken. Times in the scene options come first. */
export function beat(word: string): Animation {
  const b = build();
  return new Animation({
    type: "until",
    time: (now) => {
      const set = b.beats[word];
      if (set !== undefined) return set;
      const found = findPhrase(b.words, word, now);
      if (typeof found === "number") return found;
      b.warnings.push(!b.words.length ? `beat("${word}") has no time yet, so it does not wait`
        : found === "gone" ? `beat("${word}"): that was already said by ${now.toFixed(1)} s, so it does not wait`
        : `beat("${word}"): the narration never says that`);
      return now;
    },
  });
}

export interface AssetOptions extends NodeOptions {
  /** How wide on the page; the height follows. */
  width?: number;
}

export type Asset = NodeHandle & {
  /** Draws it with the pen, then brushes in any colour. A photo is revealed instead. */
  draw(seconds?: number): Animation;
  /** Uncovers a photo with broad marker strokes, corner to corner. */
  reveal(kind?: "diagonal", seconds?: number, settings?: RevealSettings): Animation;
  place(at: Point, options?: { width?: number }): Asset;
};

/** A picture from the asset library, by its id. */
export function asset(id: string, options: AssetOptions = {}): Asset {
  const found = build().assets[id];
  if (!found) throw new Error(`There is no asset called "${id}". The Assets tab lists the ids.`);
  if (found.kind === "audio") throw new Error(`"${id}" is a sound, which scripts cannot place yet`);
  const bounds: Bounds = { x: 0, y: 0, w: found.width, h: found.height };
  const photo = found.kind === "photo";
  const node = new NodeHandle({
    kind: photo ? "image" : "path", content: `asset ${id}`, name: options.name ?? found.name, bounds, color: "text",
    strokes: photo ? undefined : (found.strokes ?? []),
  }, { ...options, at: undefined }) as Asset;
  if (photo) node.data.image = { id, width: found.width, height: found.height, reveal: {} };
  else if (found.regions?.length) node.data.regions = found.regions;

  const place = (at: Point, { width }: { width?: number } = {}): Asset => {
    if (width !== undefined && !(width > 0)) throw new Error("An asset's width must be above 0");
    const scale = width === undefined ? node.data.scale : width / found.width;
    const [ax, ay] = node.data.anchor;
    Object.assign(node.data, { scale, x: at[0] - ax * (1 - scale), y: at[1] - ay * (1 - scale) });
    return node;
  };
  // Without a size, fit a third of the page.
  place(options.at ?? [0, 0], { width: options.width ?? Math.min(found.width, 640, (640 * found.width) / found.height) });
  return Object.assign(node, {
    place,
    draw: (seconds?: number) => node.write(seconds),
    reveal: (_kind: "diagonal" = "diagonal", seconds?: number, settings: RevealSettings = {}) => {
      if (node.data.image) node.data.image.reveal = settings;
      return node.write(seconds);
    },
  });
}
