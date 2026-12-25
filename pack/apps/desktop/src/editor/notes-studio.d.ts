// The types a script sees. Keep in step with packages/engine/src/studio.ts.
declare module "@notes/studio" {
  export type Point = [number, number];
  export type ColorRole = "text" | "ink" | "tint" | "quiet" | "rule" | "paper";
  /** A colour by its job, so it follows the paper and pen. "primary" is the pen colour. */
  export type Colour = ColorRole | "primary";
  export type Easing = "linear" | "smooth" | "out";
  export type Pen = "cyan" | "magenta" | "yellow" | "green" | "red" | "blue" | "purple" | "orange" | "graphite";

  /** Something that takes time. `yield*` it to put it on the timeline. */
  export interface Animation {
    /** The same, played faster: 2 takes half as long, 0.5 twice as long. */
    speed(factor: number): Animation;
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
    fadeTo(opacity: number, seconds?: number, easing?: Easing): Animation;
    moveTo(to: Point, seconds?: number, easing?: Easing): Animation;
    scaleTo(to: number, seconds?: number, easing?: Easing): Animation;
    rotateTo(degrees: number, seconds?: number, easing?: Easing): Animation;
  }

  export interface NodeOptions {
    /** How thick its lines are: 1 is the pen, 0.5 half as thick. */
    lineWidth?: number;
    /** Position of the top left, in scene units on the 1920 x 1080 canvas. */
    at?: Point;
    color?: Colour;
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
    fill?: Colour;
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
  export function scene(name: string, body: (s: Stage) => Generator<Animation, unknown, unknown>, options?: {
    /** Times for beat(), counted from the start of this scene. */
    beats?: Record<string, number>;
    /** How fast the whole scene plays, waits included: 2 is twice as fast. */
    speed?: number;
    /** Leave what this scene drew on screen for the next one. */
    keep?: boolean;
  }): SceneDefinition;

  export interface VideoDefinition { name: string }
  /** Plays scenes one after another as one video. Export it as the script's default. */
  export function video(name: string, scenes: SceneDefinition[], options?: {
    /** How long each scene takes to clear before the next. 0 cuts straight over. */
    between?: number;
    /** How fast every scene plays. */
    speed?: number;
    beats?: Record<string, number>;
  }): VideoDefinition;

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
  export type Drawing<P extends object = {}> = (options?: P & DrawingOptions) => Drawn;
  /** A picture made of other objects, placed as one. Its own options arrive in `make`. */
  export function drawing<P extends object = {}>(make: (options: P) => NodeHandle[] | NodeHandle, settings?: {
    /** The drawing's own page, [width, height], from [0, 0] at its top left. */
    size?: [number, number];
  }): Drawing<P>;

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
  /** Several separate pen lines drawn as one object. */
  export function strokes(list: Point[][], options?: ShapeOptions): NodeHandle;
  /** Straight edges from point to point, closed. */
  export function polygon(points: Point[], options?: ShapeOptions): NodeHandle;
  /** Pencil shading across a box. */
  export function hatch(x: number, y: number, width: number, height: number, options?: NodeOptions & { gap?: number }): NodeHandle;
  export interface EquationOptions extends NodeOptions { size?: number }
  export type Equation = NodeHandle & {
    readonly parts: { symbols: NodeHandle[] };
    enter(seconds?: number): Animation;
    exit(seconds?: number): Animation;
    /** Turns into another equation: symbols that stay slide to their new places. */
    morph(tex: string, seconds?: number): Animation;
  };
  /** An equation in LaTeX, revealed symbol by symbol in reading order. */
  export function eq(tex: string, options?: EquationOptions): Equation;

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
    to(f: (x: number) => number, seconds?: number): Animation;
  };
  export type GraphPoint = NodeHandle & { readonly value: [number, number] };
  export type Graph = NodeHandle & {
    readonly parts: { axes: NodeHandle };
    enter(seconds?: number): Animation;
    exit(seconds?: number): Animation;
    plot(f: (x: number) => number, options?: PlotOptions): Curve;
    point(x: number, y: number, options?: PointOptions): GraphPoint;
    /** Where two curves cross. */
    intersect(a: Curve, b: Curve, options?: PointOptions): GraphPoint;
    intercept(curve: Curve, axis: "x" | "y", options?: PointOptions): GraphPoint;
    /** Shading under a curve, or between two. */
    area(f: (x: number) => number, options?: { from?: number; to?: number; below?: (x: number) => number }): NodeHandle;
  };
  /** Axes to plot curves and points on. */
  export function graph(options: GraphOptions): Graph;
  export interface AssetOptions extends NodeOptions {
    /** How wide on the page; the height follows. */
    width?: number;
  }
  export interface RevealSettings {
    from?: "top-left" | "top-right" | "bottom-left" | "bottom-right";
    /** How many marker strokes: fewer means broader. */
    strokes?: number;
    oneWay?: boolean;
    /** Only this part: x, y, width and height as shares of the picture. */
    region?: [number, number, number, number];
  }
  export type Asset = NodeHandle & {
    /** Draws it with the pen, then brushes in any colour. */
    draw(seconds?: number): Animation;
    /** Uncovers a photo with broad marker strokes, corner to corner. */
    reveal(kind?: "diagonal", seconds?: number, settings?: RevealSettings): Animation;
    place(at: Point, options?: { width?: number }): Asset;
    enter(seconds?: number): Animation;
    exit(seconds?: number): Animation;
    /** An object inside a drawing, by the name it was given. */
    part(name: string): NodeHandle;
  };
  /** A picture or drawing from the Assets tab, by its id. A drawing's own settings go in with the rest. */
  export function asset(id: string, options?: AssetOptions & { [setting: string]: unknown }): Asset;
  export interface MoleculeOptions extends NodeOptions {
    /** The length of a bond on the page. */
    size?: number;
    /** A name written underneath. */
    label?: string;
    /** Write every carbon and its hydrogens. */
    carbons?: boolean;
    /** Show lone pairs as dots. */
    lonePairs?: boolean;
  }
  export type LewisOptions = Omit<MoleculeOptions, "carbons" | "lonePairs">;
  /** An atom by number (SMILES order), by element ("O"), or the nth of an element ("C:2"). */
  export type AtomRef = number | string;
  export type Molecule = NodeHandle & {
    readonly parts: { atoms: NodeHandle[]; bonds: NodeHandle[] };
    enter(seconds?: number): Animation;
    exit(seconds?: number): Animation;
    atom(ref: AtomRef): NodeHandle;
    bond(a: AtomRef, b: AtomRef): NodeHandle;
    lonePair(atom: AtomRef, which?: number): NodeHandle;
  };
  /** A skeletal formula from SMILES. @ and @@ give wedge and hashed bonds. */
  export function molecule(smiles: string, options?: MoleculeOptions): Molecule;
  /** Every atom, bond and lone pair, from SMILES. */
  export function lewis(smiles: string, options?: LewisOptions): Molecule;
  /** A mechanism arrow between atoms, bonds or lone pairs. */
  export function curly(from: NodeHandle, to: NodeHandle, options?: { half?: boolean; side?: "left" | "right"; color?: ColorRole }): NodeHandle;
  export interface LanesOptions extends NodeOptions {
    from: number;
    to: number;
    lanes: { name: string; events: { at: number; to?: number; text?: string }[] }[];
    width?: number;
    step?: number;
  }
  /** A timeline with a row for each thing followed. */
  export function lanes(options: LanesOptions): NodeHandle & { enter(seconds?: number): Animation; exit(seconds?: number): Animation; readonly parts: { axis: NodeHandle; lanes: NodeHandle[][] } };
  export interface DiagramOptions extends NodeOptions {
    /** [from, to] or [from, to, label]. */
    links: ([string, string] | [string, string, string])[];
    boxes?: Record<string, string>;
    direction?: "right" | "down";
  }
  /** Boxes joined by arrows, laid out for you. */
  export function diagram(options: DiagramOptions): NodeHandle & { enter(seconds?: number): Animation; exit(seconds?: number): Animation; box(name: string): NodeHandle; link(from: string, to: string): NodeHandle };
  export interface MapOptions extends NodeOptions {
    width?: number;
    height?: number;
    /** Countries or states to zoom to. */
    focus?: string[];
    /** Countries or states to shade. */
    highlight?: string[];
    /** Countries to draw the states of: Australia, Brazil, Canada, China, India, Indonesia, Russia, South Africa or the United States of America. */
    states?: string | string[];
    /** Write the names of what is shaded, or of every state drawn. */
    names?: boolean | "all";
    graticule?: boolean;
    /** How thick the map's lines are: 1 is the pen's width. 0.5 unless set. */
    lineWidth?: number;
    /** A patch of the paper's colour behind each name and marker label. */
    labelBackground?: boolean;
    markers?: { at: [number, number]; text?: string }[];
    routes?: { from: [number, number]; to: [number, number] }[];
    projection?: "equal" | "mercator" | "globe";
  }
  /** A map of the world's countries. Places are [longitude, latitude]. */
  export function map(options?: MapOptions): NodeHandle & { enter(seconds?: number): Animation; exit(seconds?: number): Animation; place(at: [number, number]): Point; readonly parts: { land: NodeHandle; states: NodeHandle | null; shaded: NodeHandle[]; markers: NodeHandle[]; routes: NodeHandle[] } };
  export type PartKind = "wire" | "resistor" | "capacitor" | "inductor" | "battery" | "source" | "lamp" | "switch" | "diode" | "ammeter" | "voltmeter" | "ground";
  /** Components between points of a grid. */
  export function circuit(options: NodeOptions & { parts: [PartKind, [number, number], [number, number], string?][]; unit?: number }): NodeHandle & { enter(seconds?: number): Animation; exit(seconds?: number): Animation; part(ref: number | string): NodeHandle };
  export function all(...children: Playable[]): Animation;
  export function sequence(...children: Playable[]): Animation;
  export function stagger(gap: number, ...children: Playable[]): Animation;
  export function wait(seconds: number): Animation;
  /** Plays something, such as your own generator of steps, faster or slower. */
  export function speed(factor: number, ...children: Playable[]): Animation;
  export function loop(times: number, body: (i: number) => Playable): Animation;
  /** Waits until a narration word is spoken. */
  export function beat(word: string): Animation;

  export function align(nodes: NodeHandle[], edge: "left" | "right" | "top" | "bottom" | "centerX" | "centerY"): void;
  export function distribute(nodes: NodeHandle[], axis: "x" | "y"): void;
  export function stack(nodes: NodeHandle[], options?: { at?: Point; gap?: number; direction?: "down" | "right" }): void;
  export function grid(nodes: NodeHandle[], options: { at: Point; columns: number; gap?: number }): void;
  export function nextTo(node: NodeHandle, target: NodeHandle, side: "left" | "right" | "above" | "below", gap?: number): void;
  /** Empty space in a row() or column(). */
  export interface Spacer { readonly size: number | null }
  /** Exactly this much space between its neighbours, instead of the gap. With no size it takes up what is left of the width or height. */
  export function spacer(size?: number): Spacer;
  /** Objects side by side, placed and animated as one. `at` is its top left; gap is 20. */
  export function row(items: (NodeHandle | Spacer)[], options?: NodeOptions & { gap?: number; align?: "top" | "center" | "bottom"; width?: number }): NodeHandle;
  /** Objects one under another, placed and animated as one. `at` is its top left; gap is 20. */
  export function column(items: (NodeHandle | Spacer)[], options?: NodeOptions & { gap?: number; align?: "left" | "center" | "right"; height?: number }): NodeHandle;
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

  export type Species = string | { formula: string; name?: string };
  export type Bond = [number, number] | [number, number, 1 | 2 | "wedge" | "hash"];
  export interface TetraGroups { top: string; left: string; back: string; front: string }
  export interface CompareSide { title: string; points?: string[]; verdict?: string; yes?: boolean }

  export function sectionTitle(props: Common & {  
    text: string;
    note?: string;
    underline?: boolean;
  }): Component<{ heading: NodeHandle; underline: NodeHandle[]; note: NodeHandle | null }> & { highlight(seconds?: number): Animation };
  export function keyNumber(props: Common & {  
    value: string;
    label: string;
    note?: string;
  }): Component<{ value: NodeHandle; label: NodeHandle; note: NodeHandle | null }> & { emphasise(seconds?: number): Animation };
  export function callout(props: Common & {  
    title: string;
    text: string;
    /** Wrap the text to this width. */
    width?: number;
  }): Component<{ title: NodeHandle; text: NodeHandle }> & { highlight(seconds?: number): Animation; frame(seconds?: number): Animation };
  export function highlightText(props: Common & {  
    /** Wrap the words to mark in ==two equals signs==. */
    text: string;
    width?: number;
  }): Component<{ text: NodeHandle }> & { mark(index?: number, seconds?: number): Animation };
  export function divider(props?: Common & {  
    label?: string;
    width?: number;
  }): Component<{ lines: NodeHandle[]; label: NodeHandle | null }> & { accent(seconds?: number): Animation };
  export function labelArrow(props: Common & {  
    text: string;
    /** What is being labelled: the line ends exactly here. `at` is the label's top left. */
    point?: Point;
    /** false leaves a plain line, without the arrow head. */
    head?: boolean;
  }): Component<{ arrow: NodeHandle; text: NodeHandle }> & { point(seconds?: number): Animation };
  export function stepList(props: Common & {  
    steps: (string | { text: string; detail?: string })[];
    width?: number;
  }): Component<{ steps: NodeHandle[] }> & { complete(index?: number, seconds?: number): Animation; focus(index?: number, seconds?: number): Animation };
  export function definitionList(props: Common & {  
    items: { term: string; meaning: string }[];
    width?: number;
  }): Component<{ items: NodeHandle[] }> & { highlight(index?: number, seconds?: number): Animation; focus(index?: number, seconds?: number): Animation };
  export function bulletList(props: Common & {  
    items: string[];
    columns?: number;
    width?: number;
  }): Component<{ items: NodeHandle[] }> & { check(index?: number, seconds?: number): Animation; focus(index?: number, seconds?: number): Animation };
  export function checklist(props: Common & {  
    items: { text: string; done?: boolean }[];
    width?: number;
  }): Component<{ items: NodeHandle[] }> & { check(index?: number, seconds?: number): Animation; uncheck(index: number, seconds?: number): Animation };
  export function compare(props: Common & {  
    left: CompareSide;
    right: CompareSide;
    /** Width of each side. */
    width?: number;
  }): Component<{ left: NodeHandle; right: NodeHandle; divider: NodeHandle }> & { verdict(side?: number, seconds?: number): Animation; choose(side?: number, seconds?: number): Animation };
  export function dataTable(props: Common & {  
    columns: string[];
    rows: (string | number)[][];
    /** Index of a row to tint. */
    highlight?: number;
    caption?: string;
  }): Component<{ grid: NodeHandle[]; rows: NodeHandle[]; caption: NodeHandle | null }> & { highlight(row: number, seconds?: number): Animation; focus(index?: number, seconds?: number): Animation };
  export function progressBar(props: Common & {  
    value: number;
    max?: number;
    label?: string;
    /** Shown instead of the percentage. */
    text?: string;
  }): Component<{ label: NodeHandle; reading: NodeHandle; outline: NodeHandle; fill: NodeHandle[] }> & { set(value: number, seconds?: number): Animation; complete(seconds?: number): Animation };
  export function progressRing(props: Common & {  
    value: number;
    max?: number;
    label?: string;
    text?: string;
  }): Component<{ rings: NodeHandle[]; band: NodeHandle[]; reading: NodeHandle; label: NodeHandle | null }> & { set(value: number, seconds?: number): Animation; complete(seconds?: number): Animation };
  export function stepTracker(props: Common & {  
    steps: string[];
    /** Index of the step being done now. */
    current?: number;
    width?: number;
  }): Component<{ steps: NodeHandle[]; links: NodeHandle[] }> & { advance(seconds?: number): Animation };
  export function rating(props: Common & {  
    value: number;
    max?: number;
    label?: string;
  }): Component<{ label: NodeHandle; marks: NodeHandle[]; reading: NodeHandle }> & { rate(score: number, seconds?: number): Animation };
  export function statusTag(props?: Common & {  
    kind?: "done" | "doing" | "todo";
    text?: string;
  }): Component<{ mark: NodeHandle[]; text: NodeHandle }> & { set(kind: "done" | "doing" | "todo", seconds?: number): Animation; start(seconds?: number): Animation; finish(seconds?: number): Animation };
  export function barChart(props: Common & {  
    data: { label: string; value: number }[];
    unit?: string;
    /** Index of the bar to pick out with shading. */
    highlight?: number;
    horizontal?: boolean;
    title?: string;
    max?: number;
  }): Component<{ title: NodeHandle | null; axis: NodeHandle; bars: NodeHandle[] }> & { highlight(index: number, seconds?: number): Animation; set(index: number, value: number, seconds?: number): Animation; focus(index?: number, seconds?: number): Animation };
  export function dotStack(props: Common & {  
    /** Values are whole numbers of dots. */
    data: { label: string; value: number }[];
    axis?: string;
  }): Component<{ stacks: NodeHandle[]; base: NodeHandle }> & { count(index: number, seconds?: number): Animation; focus(index?: number, seconds?: number): Animation };
  export function lineChart(props: Common & {  
    series: { name?: string; points: [number, number][] }[];
    xTicks?: number[];
    yTicks?: number[];
    xLabel?: string;
    yLabel?: string;
    /** Top of the y axis, which starts at 0. */
    max?: number;
  }): Component<{ axes: NodeHandle; series: NodeHandle[] }> & { trace(index?: number, seconds?: number): Animation; focus(index?: number, seconds?: number): Animation };
  export function pieChart(props: Common & {  
    data: { label: string; value: number }[];
  }): Component<{ outline: NodeHandle; slices: NodeHandle[] }> & { pull(index: number, seconds?: number): Animation; close(seconds?: number): Animation };
  export function splitBar(props: Common & {  
    parts: { label: string; value: number }[];
    width?: number;
  }): Component<{ outline: NodeHandle; segments: NodeHandle[] }> & { focus(index?: number, seconds?: number): Animation };
  export function numberLine(props: Common & {  
    min: number;
    max: number;
    step?: number;
    markers?: { at: number; label: string }[];
    /** A stretch of the line to tint. */
    range?: [number, number];
    width?: number;
  }): Component<{ axis: NodeHandle; markers: NodeHandle[]; range: NodeHandle | null }> & { move(index: number, to: number, seconds?: number): Animation };
  export function timeline(props: Common & {  
    items: { when: string; text: string }[];
    width?: number;
  }): Component<{ line: NodeHandle; items: NodeHandle[] }> & { advance(index?: number, seconds?: number): Animation; focus(index?: number, seconds?: number): Animation };
  export function flowSteps(props: Common & {  
    items: string[];
    /** Boxes move to a new row past this width. */
    width?: number;
  }): Component<{ boxes: NodeHandle[]; arrows: NodeHandle[] }> & { highlight(index?: number, seconds?: number): Animation; focus(index?: number, seconds?: number): Animation };
  export function cycle(props: Common & {  
    items: string[];
    centre?: string;
  }): Component<{ items: NodeHandle[]; arrows: NodeHandle[]; centre: NodeHandle | null }> & { run(times?: number): Animation; focus(index?: number, seconds?: number): Animation };
  export function equation(props: Common & {  
    /** What stands before the equals sign. */
    left?: string;
    top: string;
    bottom: string;
    times?: string;
    result?: string;
  }): Component<{ left: NodeHandle | null; top: NodeHandle; bar: NodeHandle; bottom: NodeHandle; times: NodeHandle | null; result: NodeHandle | null }> & { solve(seconds?: number): Animation };
  export function reaction(props: Common & {  
    from: Species[];
    to: Species[];
    above?: string;
    below?: string;
  }): Component<{ from: NodeHandle[]; arrow: NodeHandle; to: NodeHandle[] }> & { react(seconds?: number): Animation };
  export function tetraCentre(props: Common & TetraGroups & {  
    mirrored?: boolean;
    /** A tinted disc behind the carbon. */
    tint?: boolean;
    caption?: string;
  }): Component<{ carbon: NodeHandle; bonds: NodeHandle[]; labels: NodeHandle[]; caption: NodeHandle | null }> & { point(index: number, seconds?: number): Animation };
  export function mirrorPair(props: Common & TetraGroups & {  
    leftLabel?: string;
    rightLabel?: string;
  }): Component<{ left: NodeHandle; mirror: NodeHandle; right: NodeHandle }> & { reflect(seconds?: number): Animation };
  export function skeletalFormula(props: Common & {  
    /** Atom positions, in bond lengths. */
    atoms: [number, number][];
    bonds: Bond[];
    /** Text at an atom, by its index: { 3: "OH" }. */
    labels?: Record<number, string>;
    /** Indices of atoms to put a tinted disc behind. */
    tint?: number[];
    name?: string;
    /** Length of one bond, in the 20 px design. */
    scale?: number;
  }): Component<{ bonds: NodeHandle[]; labels: NodeHandle[]; name: NodeHandle | null }> & { ring(atom: number, seconds?: number): Animation };
  export function flashcard(props: Common & {  
    front: string;
    back: string;
    width?: number;
  }): Component<{ card: NodeHandle; front: NodeHandle; back: NodeHandle }> & {  
    /** Swaps the question for the answer. */
    turn(seconds?: number): Animation; turnBack(seconds?: number): Animation };
  export function quiz(props: Common & {  
    question: string;
    options: string[];
    /** Index of the right option. */
    answer: number;
    why?: string;
    width?: number;
  }): Component<{ question: NodeHandle; options: NodeHandle[]; mark: NodeHandle; why: NodeHandle | null }> & {  
    /** Marks the right answer, then says why. */
    reveal(seconds?: number): Animation; choose(option: number, seconds?: number): Animation };

  export const library: { name: string; title: string; category: string; about: string; example: string; then?: string }[];
}
