// What a script talks to while it runs: nodes, animations and the clock. Nothing is drawn here.
import type { ColorRole, PenId } from "@notes/tokens";
import type { Word } from "./narration.ts";
import type { AssetData } from "./model.ts";
import { pickCut, type FontFamily } from "@notes/strokefont/cuts.ts";
import type { FontLibrary } from "@notes/strokefont/font.ts";
import { hash } from "./random.ts";
import { MATH, parseRich, type Style } from "./rich.ts";
import type { Point } from "./pen.ts";
import { shapePath, textPath, timed } from "./write.ts";
import { BODY_SIZE, type Bounds, type Easing, type Entry, type Loc, type Movie, type NodeData, type NodeKind, type Prop, type TextLine, type TextMark, type Glyph } from "./model.ts";

const MAX_ENTRIES = 20000;
const MAX_NODES = 5000;

export class Build {
  nodes = new Map<string, NodeHandle>();
  added: NodeHandle[] = [];
  entries: (Omit<Entry, "from"> & { from: number | null })[] = [];
  marks: Movie["marks"] = [];
  /** Highlights and rings that have been added. */
  notes: NodeHandle[] = [];
  warnings: string[] = [];
  beats: Record<string, number> = {};
  /** The words of the narration, if there is one. */
  words: Word[] = [];
  clock = 0;
  /** Replaced for each scene, for what builders remember about the page. */
  scene: object = {};
  lastLoc: number | null = null;
  private counts = new Map<string, number>();

  /** The code of a drawing kept in the asset library, run. */
  drawingAsset?: (id: string) => unknown;

  constructor(readonly fonts: FontLibrary, readonly locs: Loc[], readonly assets: Record<string, AssetData> = {}) {}

  /** Ids come from content, not line numbers, so editing elsewhere does not change any wobble. */
  id(kind: NodeKind, content: string): string {
    if (this.nodes.size >= MAX_NODES) throw new Error(`A video can have at most ${MAX_NODES} objects`);
    const key = `${kind}-${hash(content).toString(36)}`;
    const n = this.counts.get(key) ?? 0;
    this.counts.set(key, n + 1);
    return `${key}-${n}`;
  }

  push(entry: (typeof this.entries)[number]): void {
    if (this.entries.length >= MAX_ENTRIES) throw new Error(`A video can have at most ${MAX_ENTRIES} animations (is a loop running away?)`);
    this.entries.push(entry);
  }
}

let current: Build | null = null;
export function build(): Build {
  if (!current) throw new Error("This can only be called while a scene is running");
  return current;
}
export function setBuild(next: Build | null): void {
  current = next;
}

/** A colour by its job, so that it follows the paper and pen. "primary" is the pen colour, as "ink" is. */
export type Colour = ColorRole | "primary";
export const role = <T extends Colour | undefined>(colour: T) => (colour === "primary" ? "ink" : colour) as Exclude<T, "primary"> | Extract<T, ColorRole>;

export interface NodeOptions {
  /** How thick its lines are: 1 is the pen, 0.5 half as thick. */
  lineWidth?: number;
  /** Position of the node's top left, in scene units. */
  at?: Point;
  color?: Colour;
  opacity?: number;
  rotation?: number;
  scale?: number;
  /** Shown by the layout aids. */
  name?: string;
  /** Use this pen colour instead of the video's. */
  pen?: PenId;
}

export type NodeInit = Pick<NodeData, "kind" | "bounds"> & Partial<Pick<NodeData, "strokes" | "fill" | "text" | "color" | "swipe">> & { content: string; name: string };

export class NodeHandle {
  readonly data: NodeData;
  attached = false;
  readonly locs: number[] = [];
  /** For highlights and rings: the node they are drawn on. */
  target: NodeHandle | null = null;

  constructor(init: NodeInit, options: NodeOptions, readonly children: NodeHandle[] = []) {
    const b = build();
    const id = b.id(init.kind, init.content);
    const bounds = children.length ? union(children.map((c) => c.box())) : init.bounds;
    this.data = {
      id, kind: init.kind, name: options.name ?? init.name, parent: null, children: children.map((c) => c.data.id),
      x: options.at?.[0] ?? 0, y: options.at?.[1] ?? 0,
      rotation: options.rotation ?? 0, scale: options.scale ?? 1,
      anchor: [bounds.x + bounds.w / 2, bounds.y + bounds.h / 2],
      opacity: options.opacity ?? 1, color: role(options.color) ?? init.color ?? "text", lineWidth: options.lineWidth,
      seed: id, bounds, strokes: init.strokes, fill: role(init.fill as Colour | undefined), text: init.text,
      born: 0, locs: this.locs, swipe: init.swipe, pen: options.pen,
    };
    for (const child of children) child.data.parent = id;
    b.nodes.set(id, this);
  }

  /** Extent in the parent's coordinates, ignoring rotation. */
  box(): Bounds {
    const { x, y, scale, anchor: [ax, ay], bounds: r } = this.data;
    return { x: x + ax + (r.x - ax) * scale, y: y + ay + (r.y - ay) * scale, w: r.w * scale, h: r.h * scale };
  }

  get width(): number { return this.box().w; }
  get height(): number { return this.box().h; }

  private tween(effect: string, seconds: number, parts: Part[]): Animation {
    return new Animation({ type: "tween", node: this, effect, seconds: checkSeconds(seconds), parts });
  }

  /** How long the hand takes to draw this. */
  naturalSeconds(): number {
    const { swipe, strokes, text, seed } = this.data;
    if (this.children.length) return this.children.reduce((sum, c) => sum + c.naturalSeconds(), 0);
    if (this.data.image) return 2.5;
    if (this.data.regions) return Math.min(9, Math.max(1.5, strokes!.length ? timed(shapePath(strokes!)).total : 0) + 1.5);
    if (this.data.solid) return Math.max(0.12, this.data.bounds.w / 500);
    if (swipe) return Math.max(0.25, strokes!.reduce((sum, s) => sum + Math.max(...s.map((p) => p[0])) - Math.min(...s.map((p) => p[0])), 0) / 1800);
    if (text) return timed(textPath(text, (weight) => build().fonts.get(text.family, weight), seed)).total;
    return strokes ? timed(shapePath(strokes)).total : 0;
  }

  /** Draw on with the pen. Without a duration it takes as long as a hand would. A group is drawn part by part. */
  write(seconds?: number, easing: Easing = "linear"): Animation {
    return this.stroke("write", 0, 1, seconds, easing);
  }
  /** Takes the writing back off, last stroke first. */
  erase(seconds?: number, easing: Easing = "linear"): Animation {
    return this.stroke("erase", 1, 0, seconds, easing);
  }
  private stroke(effect: "write" | "erase", from: number, to: number, seconds: number | undefined, easing: Easing): Animation {
    const speed = effect === "erase" ? 0.5 : 1;
    if (!this.children.length) return this.tween(effect, seconds ?? this.naturalSeconds() * speed, [{ prop: "progress", from, to, easing }]);
    const natural = this.children.map((c) => c.naturalSeconds() * speed);
    const total = natural.reduce((a, b) => a + b, 0) || 1;
    const parts = this.children.map((c, i) => c.stroke(effect, from, to, seconds === undefined ? natural[i]! : (seconds * natural[i]!) / total, easing));
    return new Animation({ type: "sequence", children: effect === "erase" ? parts.reverse() : parts });
  }
  fadeIn(seconds = 0.5, easing: Easing = "smooth") {
    return this.tween("fade in", seconds, [{ prop: "opacity", from: 0, to: this.data.opacity, easing }]);
  }
  fadeOut(seconds = 0.5, easing: Easing = "smooth") {
    return this.tween("fade out", seconds, [{ prop: "opacity", from: null, to: 0, easing }]);
  }
  /** Blends a pen object from one of its stored shapes to another. */
  morphTo(from: number, to: number, seconds = 1): Animation {
    return this.tween("morph", seconds, [{ prop: "morph", from, to, easing: "linear" }]);
  }
  fadeTo(opacity: number, seconds = 0.5, easing: Easing = "smooth") {
    return this.tween("fade", seconds, [{ prop: "opacity", from: null, to: opacity, easing }]);
  }
  moveTo(to: Point, seconds = 1, easing: Easing = "smooth") {
    return this.tween("move", seconds, [{ prop: "x", from: null, to: to[0], easing }, { prop: "y", from: null, to: to[1], easing }]);
  }
  scaleTo(to: number, seconds = 1, easing: Easing = "smooth") {
    return this.tween("scale", seconds, [{ prop: "scale", from: null, to, easing }]);
  }
  rotateTo(degrees: number, seconds = 1, easing: Easing = "smooth") {
    return this.tween("rotate", seconds, [{ prop: "rotation", from: null, to: degrees, easing }]);
  }
}

export function union(boxes: Bounds[]): Bounds {
  if (!boxes.length) return { x: 0, y: 0, w: 0, h: 0 };
  const x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
}

function checkSeconds(s: number): number {
  if (!Number.isFinite(s) || s < 0) throw new Error(`A duration must be a number of seconds, 0 or more (got ${s})`);
  return s;
}

interface Part { prop: Prop; from: number | null; to: number; easing: Easing }

type Spec =
  | { type: "tween"; node: NodeHandle; effect: string; seconds: number; parts: Part[] }
  | { type: "wait"; seconds: number }
  | { type: "until"; time: number | ((now: number) => number) }
  | { type: "all"; children: Playable[] }
  | { type: "stagger"; gap: number; children: Playable[] }
  | { type: "sequence"; children: Playable[] }
  | { type: "speed"; factor: number; child: Playable };

export type Playable = Animation | Generator<Animation, unknown, unknown>;

/** A description of something that takes time. `yield*` it to put it on the timeline. */
export class Animation {
  readonly locs: number[] = [];
  constructor(readonly spec: Spec) {}
  /** The same, played faster: 2 takes half as long, 0.5 twice as long. */
  speed(factor: number): Animation {
    return new Animation({ type: "speed", factor: checkSpeed(factor), child: this });
  }
  *[Symbol.iterator](): Generator<Animation, void, unknown> {
    yield this;
  }
}

export function checkSpeed(factor: number): number {
  if (!(factor >= 0.01 && factor <= 100)) throw new Error(`A speed is a number from 0.01 to 100, where 2 is twice as fast (got ${factor})`);
  return factor;
}

export function checkedGap(gap: number): number {
  return checkSeconds(gap);
}
export const waitFor = (seconds: number) => new Animation({ type: "wait", seconds: checkSeconds(seconds) });

/** Plays `item` from time `start` and returns when it ends. */
export function run(item: Playable, start: number, outer: number[] = [], rate = 1): number {
  const b = build();
  if (item instanceof Animation) {
    const locs = [...new Set([...item.locs, ...outer])];
    const spec = item.spec;
    switch (spec.type) {
      case "tween": {
        if (!spec.node.attached) b.warnings.push(`"${spec.node.data.name}" is animated but was never added with s.add()`);
        const duration = spec.seconds / rate;
        for (const part of spec.parts) b.push({ start, duration, node: spec.node.data.id, effect: spec.effect, locs, ...part });
        return start + duration;
      }
      case "wait":
        return start + spec.seconds / rate;
      case "speed":
        return run(spec.child, start, locs, rate * spec.factor);
      case "until":
        return Math.max(start, typeof spec.time === "number" ? spec.time : spec.time(start));
      case "all":
        return Math.max(start, ...spec.children.map((c) => run(c, start, locs, rate)));
      case "stagger":
        return Math.max(start, ...spec.children.map((c, i) => run(c, start + (i * spec.gap) / rate, locs, rate)));
      case "sequence":
        return spec.children.reduce((t, c) => run(c, t, locs, rate), start);
    }
  }
  if (typeof item?.next !== "function") throw new Error("Only animations and generators can be played (did a function return nothing?)");
  let time = start;
  for (let steps = 0; ; steps++) {
    if (steps > MAX_ENTRIES) throw new Error("A scene yielded too many steps (is a loop running away?)");
    b.clock = time;
    const next = item.next();
    if (next.done) return time;
    time = run(next.value, time, outer, rate);
  }
}

/** Called by compiled scripts around every call, to remember where nodes and animations came from. */
export function at<T>(loc: number, value: T): T {
  const b = current;
  if (!b) return value;
  b.lastLoc = loc;
  if (value instanceof NodeHandle || value instanceof Animation) {
    if (!value.locs.includes(loc)) value.locs.push(loc);
    b.marks.push({ loc, time: b.clock });
  } else if (isGenerator(value)) {
    return tagged(loc, value) as T;
  }
  return value;
}

/** Runs before the call itself, so an error thrown inside it is reported on the right line. */
at.enter = (loc: number): number => {
  if (current) current.lastLoc = loc;
  return loc;
};

const isGenerator = (v: unknown): v is Generator<unknown, unknown, unknown> =>
  !!v && typeof (v as Generator).next === "function" && typeof (v as Generator)[Symbol.iterator] === "function";

/** Passes a helper's animations through, marking each with the line that called the helper. */
function* tagged(loc: number, inner: Generator<unknown, unknown, unknown>): Generator<unknown, unknown, unknown> {
  let sent: unknown;
  for (;;) {
    const step = inner.next(sent);
    if (step.done) return step.value;
    if (step.value instanceof Animation && !step.value.locs.includes(loc)) step.value.locs.push(loc);
    sent = yield step.value;
  }
}

export interface TextOptions extends NodeOptions {
  size?: number;
  family?: FontFamily;
  /** Wrap to this width. */
  width?: number;
  align?: "left" | "center" | "right";
  lineHeight?: number;
}

/**
 * Maths set in a line of text, with `em` scene units to the LaTeX em: outlines for each symbol, with x from
 * its start and y from the baseline, downwards.
 */
export type InlineMath = (tex: string, em: number) => { width: number; symbols: Point[][][] };
let inlineMath: InlineMath | null = null;
/** The builders provide this, since they are what can typeset LaTeX. */
export function setInlineMath(next: InlineMath): void {
  inlineMath = next;
}

/** The LaTeX em for text of size 1, chosen so that its letters stand as tall as the handwriting's. */
const MATH_EM: Record<FontFamily, number> = { hand: 0.8, caps: 1.08 };
const SCRIPT_SIZE = 0.67;
const SCRIPT_SHIFT = { sub: 0.18, sup: -0.38 };

/** Lays out text with its top left at the node's origin. */
export function textNode(value: string, options: TextOptions, defaults: { size: number; family: FontFamily; lineHeight: number; name: string }): NodeHandle {
  const b = build();
  const size = options.size ?? defaults.size, family = options.family ?? defaults.family;
  const lineHeight = (options.lineHeight ?? defaults.lineHeight) * size;
  const weight = pickCut(family, size, BODY_SIZE);
  const font = b.fonts.get(family, weight);
  const small = size * SCRIPT_SIZE, smallWeight = pickCut(family, small, BODY_SIZE);
  const smallFont = b.fonts.get(family, smallWeight);

  const rich = parseRich(value);
  let shown = rich.text;
  let styles: Style[] = rich.styles;
  if (family === "caps") {
    // Upper case can be longer than lower (ß), so the styles follow character by character.
    shown = "";
    styles = [];
    for (let i = 0; i < rich.text.length; i++) {
      const upper = rich.text[i]!.toUpperCase();
      shown += upper;
      for (let k = 0; k < upper.length; k++) styles.push(rich.styles[i]!);
    }
  }

  /** Shapes characters `from` to `to`, a run at a time where the size changes. */
  const shape = (from: number, to: number) => {
    const glyphs: (Omit<Glyph, "word" | "line" | "at" | "y"> & { char: number; y: number })[] = [];
    let width = 0;
    for (let start = from; start < to; ) {
      const script = styles[start]!.script;
      const tex = shown[start] === MATH ? styles[start]!.math : undefined;
      if (tex !== undefined) {
        if (!inlineMath) throw new Error("Maths in text cannot be set here");
        const set = inlineMath(tex, (script ? small : size) * MATH_EM[family]);
        glyphs.push({ id: 0, x: width, y: script ? SCRIPT_SHIFT[script] * size : 0, advance: set.width, char: start, math: set.symbols, ...(styles[start]!.ink && { ink: true }) });
        width += set.width;
        start++;
        continue;
      }
      let end = start + 1;
      while (end < to && styles[end]!.script === script && styles[end]!.math === undefined) end++;
      const runFont = script ? smallFont : font, runSize = script ? small : size;
      const scale = runSize / runFont.unitsPerEm;
      const run = runFont.shape(shown.slice(start, end));
      for (const g of run.glyphs) {
        const char = start + g.cluster;
        glyphs.push({
          id: g.id, x: width + g.x * scale, y: (script ? SCRIPT_SHIFT[script] * size : 0) - g.y * scale, advance: g.advance * scale, char,
          ...(script && { size: small, weight: smallWeight }),
          ...(styles[char]!.ink && { ink: true }),
        });
      }
      width += run.advance * scale;
      start = end;
    }
    return { glyphs, width };
  };

  const ranges: [number, number][] = [];
  let offset = 0;
  for (const paragraph of shown.split("\n")) {
    let start = offset, end = offset, at = offset;
    for (const word of paragraph.split(" ")) {
      const wordEnd = at + word.length;
      if (end > start && options.width && shape(start, wordEnd).width > options.width) {
        ranges.push([start, end]);
        start = at;
      }
      end = wordEnd;
      at = wordEnd + 1;
    }
    ranges.push([start, end]);
    offset += paragraph.length + 1;
  }

  const shaped = ranges.map(([from, to]) => shape(from, to));
  const boxWidth = options.width ?? Math.max(0, ...shaped.map((s) => s.width));
  const scale = size / font.unitsPerEm;
  const half = (lineHeight - (font.ascender - font.descender) * scale) / 2;
  const laid: TextLine[] = [];
  const glyphs: Glyph[] = [];
  const marks: TextMark[] = [];
  let word = 0;
  // How far down the next line starts: a line with tall maths takes more room.
  let top = 0;
  shaped.forEach((line, row) => {
    const [from, to] = ranges[row]!;
    const free = boxWidth - line.width;
    const x0 = options.align === "center" ? free / 2 : options.align === "right" ? free : 0;
    const usual = half + font.ascender * scale;
    const heights = line.glyphs.flatMap((g) => g.math?.flat(2).map((p) => p[1] + g.y) ?? []);
    const over = heights.reduce((most, y) => Math.max(most, -y - usual), 0);
    const under = heights.reduce((most, y) => Math.max(most, y - (lineHeight - usual)), 0);
    const baseline = top + over + usual;
    top += over + lineHeight + under;
    laid.push({ text: shown.slice(from, to), x: x0, baseline });
    word++;
    let open: TextMark | null = null;
    for (const { char, x, y, ...g } of line.glyphs) {
      if (shown[char] === " ") word++;
      const index = glyphs.push({ ...g, x: x0 + x, y: baseline + y, word, line: row, at: char - from }) - 1;
      if (!styles[char]!.mark) open = null;
      else if (open) {
        open.w = x0 + x + g.advance - open.x;
        open.to = index;
      } else {
        open = { x: x0 + x, y: baseline - size * 0.74, w: g.advance, h: size * 0.96, from: index, to: index };
        marks.push(open);
      }
    }
  });

  return new NodeHandle(
    {
      kind: "text", content: `${family} ${size} ${value}`, name: defaults.name,
      bounds: { x: 0, y: 0, w: boxWidth, h: top },
      text: { family, weight, size, value, glyphs, lines: laid, marks, lineHeight: lineHeight / size, width: options.width, align: options.align },
    },
    options,
  );
}

/** Puts a node into a group after the group was made: a curve added to a graph, say. */
export function adopt(parent: NodeHandle, child: NodeHandle): void {
  parent.children.push(child);
  parent.data.children.push(child.data.id);
  child.data.parent = parent.data.id;
  if (!parent.attached) return;
  const attach = (n: NodeHandle) => {
    n.attached = true;
    n.data.born = build().clock;
    for (const c of n.children) attach(c);
  };
  attach(child);
}
