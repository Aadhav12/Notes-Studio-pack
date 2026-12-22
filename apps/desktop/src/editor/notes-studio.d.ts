// The types a script sees. Keep in step with packages/engine/src/studio.ts.
declare module "@notes/studio" {
  export type Point = [number, number];
  export type ColorRole = "text" | "ink" | "tint" | "quiet" | "rule";
  export type Easing = "linear" | "smooth" | "out";
  export type Pen = "cyan" | "magenta" | "yellow" | "green" | "red" | "blue" | "purple" | "orange" | "graphite";

  /** Something that takes time. `yield*` it to put it on the timeline. */
  export interface Animation {
    [Symbol.iterator](): Generator<Animation, void, unknown>;
  }
  export type Playable = Animation | Generator<Animation, unknown, unknown>;

  export interface NodeHandle {
    readonly width: number;
    readonly height: number;
    /** Draw on with the pen. Without a duration it takes as long as a hand would. */
    write(seconds?: number, easing?: Easing): Animation;
    /** Takes the writing back off, last stroke first. */
    erase(seconds?: number, easing?: Easing): Animation;
    fadeIn(seconds?: number, easing?: Easing): Animation;
    fadeOut(seconds?: number, easing?: Easing): Animation;
    moveTo(to: Point, seconds?: number, easing?: Easing): Animation;
    scaleTo(to: number, seconds?: number, easing?: Easing): Animation;
    rotateTo(degrees: number, seconds?: number, easing?: Easing): Animation;
  }

  export interface NodeOptions {
    /** Position of the top left, in scene units on the 1920 x 1080 canvas. */
    at?: Point;
    color?: ColorRole;
    opacity?: number;
    rotation?: number;
    scale?: number;
    name?: string;
    /** Use this pen colour instead of the video's. */
    pen?: Pen;
  }
  export interface MarkOptions {
    /** Mark only these words of a text. */
    words?: string;
    pen?: Pen;
    name?: string;
  }
  export interface TextOptions extends NodeOptions {
    size?: number;
    family?: "hand" | "caps";
    /** Wrap to this width. */
    width?: number;
    align?: "left" | "center" | "right";
    lineHeight?: number;
  }
  export interface ShapeOptions extends NodeOptions {
    /** Fill closed shapes with this colour role, usually "tint". */
    fill?: ColorRole;
  }

  export interface Stage {
    /** Puts a node on screen from this moment. */
    add<T extends NodeHandle>(node: T): T;
    wait(seconds: number): Animation;
    readonly time: number;
  }
  export interface SceneDefinition {
    name: string;
  }
  export function scene(name: string, body: (s: Stage) => Generator<Animation, unknown, unknown>, options?: { beats?: Record<string, number> }): SceneDefinition;

  export function text(value: string, options?: TextOptions): NodeHandle;
  export function title(value: string, options?: TextOptions): NodeHandle;
  export function line(from: Point, to: Point, options?: ShapeOptions): NodeHandle;
  export function rect(x: number, y: number, width: number, height: number, options?: ShapeOptions): NodeHandle;
  export function circle(center: Point, radius: number, options?: ShapeOptions): NodeHandle;
  export function arrow(points: Point[], options?: ShapeOptions): NodeHandle;
  export function path(points: Point[], options?: ShapeOptions & { closed?: boolean }): NodeHandle;
  export function group(children: NodeHandle[], options?: NodeOptions): NodeHandle;

  /** A highlighter swipe behind a word, line or block. Add it with s.add(), then write() it. */
  export function highlight(target: NodeHandle, options?: MarkOptions): NodeHandle;
  /** A box, ring or underline that fits around an object or some of its words. */
  export function around(target: NodeHandle, shape: "box" | "circle" | "underline", options?: MarkOptions & { padding?: number }): NodeHandle;
  /** Straight edges from point to point, closed. */
  export function polygon(points: Point[], options?: ShapeOptions): NodeHandle;
  /** Pencil shading across a box. */
  export function hatch(x: number, y: number, width: number, height: number, options?: NodeOptions & { gap?: number }): NodeHandle;
  export function all(...children: Playable[]): Animation;
  export function sequence(...children: Playable[]): Animation;
  export function stagger(gap: number, ...children: Playable[]): Animation;
  export function wait(seconds: number): Animation;
  export function loop(times: number, body: (i: number) => Playable): Animation;
  /** Waits until a narration word is spoken. */
  export function beat(word: string): Animation;

  export function align(nodes: NodeHandle[], edge: "left" | "right" | "top" | "bottom" | "centerX" | "centerY"): void;
  export function distribute(nodes: NodeHandle[], axis: "x" | "y"): void;
  export function stack(nodes: NodeHandle[], options?: { at?: Point; gap?: number; direction?: "down" | "right" }): void;
  export function grid(nodes: NodeHandle[], options: { at: Point; columns: number; gap?: number }): void;
  export function nextTo(node: NodeHandle, target: NodeHandle, side: "left" | "right" | "above" | "below", gap?: number): void;
  /** Seeded randomness: the same key always gives the same numbers. */
  export function random(key: string | number): { next(): number; noise(spread: number): number };
}

// Keep in step with packages/components.
declare module "@notes/components" {
  import type { Animation, NodeHandle, Pen, Point } from "@notes/studio";

  export interface Common {
    /** Top left, in scene units. */
    at?: Point;
    /** Body text size; the rest of the component follows from it. */
    size?: number;
    accent?: Pen;
    opacity?: number;
    name?: string;
  }
  export type Component<P> = NodeHandle & {
    readonly parts: P;
    /** Draws the whole component, part after part. */
    enter(seconds?: number): Animation;
    exit(seconds?: number): Animation;
  };

  export function sectionTitle(props: Common & { text: string; note?: string; underline?: boolean }): Component<{ heading: NodeHandle; underline: NodeHandle[]; note: NodeHandle | null }>;
  export function callout(props: Common & { title: string; text: string; width?: number }): Component<{ title: NodeHandle; text: NodeHandle }>;
  export function stepList(props: Common & { steps: (string | { text: string; detail?: string })[]; width?: number }): Component<{ steps: NodeHandle[] }>;
  export function barChart(
    props: Common & { data: { label: string; value: number }[]; unit?: string; highlight?: number; horizontal?: boolean; title?: string; max?: number },
  ): Component<{ title: NodeHandle | null; axis: NodeHandle; bars: NodeHandle[] }>;
  export function tetraCentre(
    props: Common & { top: string; left: string; back: string; front: string; mirrored?: boolean; tint?: boolean; caption?: string },
  ): Component<{ carbon: NodeHandle; bonds: NodeHandle[]; labels: NodeHandle[]; caption: NodeHandle | null }>;
}
