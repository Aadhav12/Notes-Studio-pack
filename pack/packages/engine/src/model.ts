// A built video as plain data: it is made in a worker and read by the renderer.
import type { ColorRole, PenId } from "@notes/tokens";
import type { FontFamily } from "@notes/strokefont/cuts.ts";
import type { Point, Stroke } from "./pen.ts";
import type { RevealSettings } from "./reveal.ts";

export const SCENE_WIDTH = 1920;
export const SCENE_HEIGHT = 1080;
/** Body text size in scene units; the pen width follows from it. */
export const BODY_SIZE = 38;
/** The effect that takes a scene off the page. */
export const CLEAR = "scene change";

export type NodeKind = "group" | "path" | "text" | "mask" | "image";

export interface Bounds { x: number; y: number; w: number; h: number }

/** A shaped letter: `x`, `y` is its origin on the baseline. */
export interface Glyph {
  id: number;
  x: number;
  y: number;
  advance: number;
  word: number;
  line: number;
  /** Index of its character in the line's text. */
  at: number;
  /** Set for subscripts and superscripts, which use a smaller size and its own cut. */
  size?: number;
  weight?: number;
  /** Written in the pen colour. */
  ink?: boolean;
  /** Maths in place of a letter: for each of its symbols, the filled outlines, from this glyph's x and y. */
  math?: [number, number][][][];
}

/** A highlighter swipe behind glyphs `from` to `to`, drawn as they are written. */
export interface TextMark extends Bounds { from: number; to: number }

export interface TextLine { text: string; x: number; baseline: number }

export interface TextData {
  family: FontFamily;
  weight: number;
  size: number;
  value: string;
  glyphs: Glyph[];
  lines: TextLine[];
  marks: TextMark[];
  /** As asked for, so the same text can be laid out again. */
  lineHeight: number;
  width?: number;
  align?: "left" | "center" | "right";
}

/** A flat area of colour in imported art. Rings are closed; holes are rings inside rings. `color` is the
 *  picture's own "#rrggbb", or the name of one of the accepted colours chosen for it. */
export interface Region { color: string; rings: Stroke[] }

/** An imported picture, as the asset library keeps it. Sizes and points are in its own pixels. */
export interface AssetData {
  id: string;
  name: string;
  /** A "drawing" is one made in code, kept as its source. */
  kind: "line" | "flat" | "photo" | "audio" | "drawing";
  tags: string[];
  width: number;
  height: number;
  strokes?: Stroke[];
  /** The colour of each stroke, where the file gave it one. */
  inks?: (string | null)[];
  regions?: Region[];
  /** A drawing's code, and where its top left is from its [0, 0]. */
  source?: string;
  origin?: Point;
  /** The file it came from, as kept beside this record. */
  original: string;
}

export interface NodeData {
  id: string;
  kind: NodeKind;
  name: string;
  parent: string | null;
  children: string[];
  x: number;
  y: number;
  rotation: number;
  scale: number;
  /** Centre of rotation and scale, in the node's own coordinates. */
  anchor: Point;
  opacity: number;
  color: ColorRole;
  /** How thick its lines are, as a share of the pen's width. */
  lineWidth?: number;
  seed: string;
  /** Extent of the node's own content, in its own coordinates. */
  bounds: Bounds;
  strokes?: Stroke[];
  fill?: ColorRole;
  text?: TextData;
  born: number;
  /** Gone from this moment: taken off when its scene ended. */
  died?: number;
  /** A picture shown through the diagonal reveal; `id` is the asset's. */
  image?: { id: string; width: number; height: number; reveal: RevealSettings };
  /** Colour areas brushed in after the outlines are drawn. */
  regions?: Region[];
  inks?: (string | null)[];
  /** Closed outlines that are filled, not stroked: typeset maths. Writing wipes them on from the left. */
  solid?: boolean;
  /** Later shapes of a pen object, which the "morph" property blends between: 1 is the first of these. */
  keys?: [number, number][][][];
  /** Not yet drawn until something writes it: the back of a card, say. */
  hidden?: boolean;
  /** A highlighter swipe: filled left to right, and drawn behind what it marks. */
  swipe?: boolean;
  /** Overrides the video's pen colour. */
  pen?: PenId;
  /** Source locations (indexes into Movie.locs) that created this node. */
  locs: number[];
}

export type Prop = "x" | "y" | "rotation" | "scale" | "opacity" | "progress" | "morph";
export type Easing = "linear" | "smooth" | "out";

export interface Entry {
  start: number;
  duration: number;
  node: string;
  prop: Prop;
  from: number;
  to: number;
  easing: Easing;
  effect: string;
  /** Innermost call first. */
  locs: number[];
}

export interface Loc { line: number; endLine: number; column: number }

export interface Movie {
  name: string;
  nodes: Record<string, NodeData>;
  roots: string[];
  entries: Entry[];
  locs: Loc[];
  /** The time on the clock when a call that made a node or animation ran. */
  marks: { loc: number; time: number }[];
  duration: number;
  /** Set when this is a drawing shown on its own, with its size if it has one. */
  drawing?: { size?: [number, number] };
  /** The scenes in order, when there is more than one. */
  scenes?: { name: string; start: number; end: number }[];
  warnings: string[];
}
