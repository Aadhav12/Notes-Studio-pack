import { findPhrase } from "./narration.ts";
// The module a script sees as "@notes/studio". Keep studio.d.ts in step with it.
import type { RevealSettings } from "./reveal.ts";
import { Animation, NodeHandle, build, checkedGap, role, textNode, union, waitFor, type Colour, type NodeOptions, type Playable, type TextOptions } from "./build.ts";
import { arrow as penArrow, box, hatch as penHatch, line as penLine, ring, smooth, type Point, type Stroke } from "./pen.ts";
import { around, highlight } from "./annotate.ts";
import { random } from "./random.ts";
import { BODY_SIZE, type Bounds } from "./model.ts";

export { align, distribute, stack, grid, nextTo, row, column, spacer, type Spacer, type RowOptions, type ColumnOptions, type LayoutItem } from "./layout.ts";
export { random, around, highlight };

export interface Stage {
  /** Puts a node on screen from this moment. */
  add<T extends NodeHandle>(node: T): T;
  wait(seconds: number): Animation;
  readonly time: number;
}

export interface SceneOptions {
  /** Times for beat(), counted from the start of this scene. */
  beats?: Record<string, number>;
  /** How fast the whole scene plays, waits included: 2 is twice as fast. */
  speed?: number;
  /** Leave what this scene drew on screen for the next one. */
  keep?: boolean;
}

export interface SceneDefinition {
  name: string;
  options: SceneOptions;
  body: (s: Stage) => Generator<Animation, unknown, unknown>;
}

export interface VideoOptions {
  /** How long each scene takes to clear before the next. 0 cuts straight over. */
  between?: number;
  /** How fast every scene plays. It multiplies a scene's own speed. */
  speed?: number;
  /** Times for beat(), counted from the start of the video. */
  beats?: Record<string, number>;
}

export interface VideoDefinition {
  name: string;
  scenes: SceneDefinition[];
  options: VideoOptions;
}

/** Plays scenes one after another as one video. */
export function video(name: string, scenes: SceneDefinition[], options: VideoOptions = {}): VideoDefinition {
  if (!Array.isArray(scenes) || !scenes.length) throw new Error('video() needs a list of scenes, such as video("Lesson", [intro, outro])');
  scenes.forEach((s, i) => {
    if (typeof s?.body !== "function") throw new Error(`Scene ${i + 1} of video() is not a scene(). Was it imported, and exported with "export default"?`);
  });
  const between = options.between ?? 0.5;
  if (!(between >= 0 && between <= 10)) throw new Error("between is a number of seconds from 0 to 10");
  return { name, scenes, options };
}

export function scene(name: string, body: SceneDefinition["body"], options: SceneOptions = {}): SceneDefinition {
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
  fill?: Colour;
}

/** Makes a pen node from points given in scene coordinates; `at`, if given, moves it. */
function shape(name: string, content: string, options: ShapeOptions, make: (seed: string) => Stroke[]): NodeHandle {
  // The seed depends on content only, so the same shape wobbles the same way.
  const strokes = make(`${name} ${content}`);
  const xs = strokes.flatMap((s) => s.map((p) => p[0])), ys = strokes.flatMap((s) => s.map((p) => p[1]));
  const bounds: Bounds = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  return new NodeHandle({ kind: "path", content: `${name} ${content}`, name, bounds, strokes, fill: role(options.fill), color: "text" }, options);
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

/** Plays something, such as your own generator of steps, faster or slower: speed(2, steps()). */
export const speed = (factor: number, ...children: Playable[]) => new Animation({ type: "sequence", children }).speed(factor);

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
  enter(seconds?: number): Animation;
  exit(seconds?: number): Animation;
  /** An object inside a drawing, by name. */
  part(name: string): NodeHandle;
};

/** A picture from the asset library, by its id. */
export function asset(id: string, options: AssetOptions = {}): Asset {
  const found = build().assets[id];
  if (!found) throw new Error(`There is no asset called "${id}". The Assets tab lists the ids.`);
  if (found.kind === "audio") throw new Error(`"${id}" is a sound, which scripts cannot place yet`);
  if (found.kind === "drawing") return drawingAsset(id, found.name, options);
  const bounds: Bounds = { x: 0, y: 0, w: found.width, h: found.height };
  const photo = found.kind === "photo";
  const node = new NodeHandle({
    kind: photo ? "image" : "path", content: `asset ${id}`, name: options.name ?? found.name, bounds, color: "text",
    strokes: photo ? undefined : (found.strokes ?? []),
  }, { ...options, at: undefined }) as Asset;
  if (photo) node.data.image = { id, width: found.width, height: found.height, reveal: {} };
  else {
    if (found.regions?.length) node.data.regions = found.regions;
    if (found.inks) node.data.inks = found.inks;
  }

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
    enter: (seconds?: number) => node.write(seconds),
    exit: (seconds = 0.5) => node.fadeOut(seconds),
    part: (name: string): NodeHandle => {
      throw new Error(`"${id}" is a picture, so it has no part called "${name}"`);
    },
    draw: (seconds?: number) => node.write(seconds),
    reveal: (_kind: "diagonal" = "diagonal", seconds?: number, settings: RevealSettings = {}) => {
      if (node.data.image) node.data.image.reveal = settings;
      return node.write(seconds);
    },
  });
}

/** A drawing from the asset library: run its code and place it as its own file would be. */
function drawingAsset(id: string, name: string, options: AssetOptions): Asset {
  const make = build().drawingAsset!(id) as Drawing;
  const node = make({ ...options, name: options.name ?? name }) as unknown as Asset;
  return Object.assign(node, {
    draw: (seconds?: number) => node.write(seconds),
    reveal: (_kind: "diagonal" = "diagonal", seconds?: number) => node.write(seconds),
    place: (at: Point, { width }: { width?: number } = {}): Asset => {
      if (width !== undefined && !(width > 0)) throw new Error("An asset's width must be above 0");
      position(node, at, width === undefined ? node.data.scale : width / (make.size?.[0] ?? (node.data.bounds.w || 1)), node.data.rotation);
      return node;
    },
  });
}

/** Sizes and turns a drawing so that its own [0, 0] lands at `at`. */
function position(node: NodeHandle, [x, y]: Point, scale: number, rotation: number): void {
  // Scaling and turning happen about the middle, so put back what that does to [0, 0].
  const [ax, ay] = node.data.anchor;
  const turn = (rotation * Math.PI) / 180, cos = Math.cos(turn) * scale, sin = Math.sin(turn) * scale;
  Object.assign(node.data, { scale, x: x - ax + ax * cos - ay * sin, y: y - ay + ax * sin + ay * cos });
}

export interface DrawingOptions extends NodeOptions {
  /** How wide on the page; the height follows. */
  width?: number;
}

export type Drawn = NodeHandle & {
  enter(seconds?: number): Animation;
  exit(seconds?: number): Animation;
  /** An object inside it, by the name it was given. */
  part(name: string): NodeHandle;
};

export interface DrawingSettings {
  /** The drawing's own page, [width, height], from [0, 0] at its top left. */
  size?: [number, number];
}

export type Drawing<P extends object = object> = ((options?: P & DrawingOptions) => Drawn) & { readonly isDrawing: true } & Readonly<DrawingSettings>;

/**
 * A picture made of other objects, to be placed as one, any number of times. `make` returns them in
 * the order they are drawn. Their coordinates are the drawing's own, and `at` says where its [0, 0]
 * (the top left of its size) goes, so adding or moving one object never shifts the others.
 */
export function drawing<P extends object = object>(make: (options: P) => NodeHandle[] | NodeHandle, { size }: DrawingSettings = {}): Drawing<P> {
  if (size && !(size.length === 2 && size.every((n) => n > 0))) throw new Error("A drawing's size is [width, height], both above 0");
  const place = (options = {} as P & DrawingOptions): Drawn => {
    const children = [make(options)].flat();
    if (!children.length || children.some((c) => !(c instanceof NodeHandle))) throw new Error("A drawing returns a list of objects, such as [circle(...), text(...)]");
    if (children.some((c) => c.target)) throw new Error("Add highlight() and around() in the scene, on a part of the drawing: s.add(highlight(d.part(\"name\")))");
    if (options.width !== undefined && !(options.width > 0)) throw new Error("A drawing's width must be above 0");
    const box = union(children.map((c) => c.box()));
    const node = group(children, { name: options.name ?? "drawing", opacity: options.opacity, rotation: options.rotation, pen: options.pen, lineWidth: options.lineWidth });
    const scale = options.width !== undefined ? options.width / (size?.[0] ?? (box.w || 1)) : (options.scale ?? 1);
    position(node, options.at ?? [0, 0], scale, options.rotation ?? 0);

    const names: string[] = [];
    const find = (list: readonly NodeHandle[], name: string): NodeHandle | null => {
      for (const child of list) {
        names.push(child.data.name);
        const found = child.data.name === name ? child : find(child.children, name);
        if (found) return found;
      }
      return null;
    };
    return Object.assign(node, {
      enter: (seconds?: number) => node.write(seconds),
      exit: (seconds = 0.5) => node.fadeOut(seconds),
      part: (name: string) => {
        names.length = 0;
        const found = find(node.children, name);
        if (!found) throw new Error(`This drawing has no part called "${name}". It has ${[...new Set(names)].map((n) => `"${n}"`).join(", ")}`);
        return found;
      },
    });
  };
  return Object.assign(place, { isDrawing: true as const, size });
}
