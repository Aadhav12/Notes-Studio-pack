import type { Narration } from "./narration.ts";
// Runs a compiled script and turns what it described into a Movie.
import type { FontLibrary } from "@notes/strokefont/font.ts";
import type { AssetData } from "./model.ts";
import { Build, at, checkSpeed, run, setBuild } from "./build.ts";
import { CLEAR } from "./model.ts";
import type { Entry, Loc, Movie } from "./model.ts";
import * as studio from "./studio.ts";

export type ScriptModule = (require: (name: string) => unknown, exports: Record<string, unknown>, math: Math, date: DateConstructor, __at: typeof at) => void;

export class ScriptError extends Error {
  constructor(message: string, readonly line: number | null) {
    super(message);
  }
}

const blocked = (what: string, instead: string) => () => {
  throw new Error(`${what} would change the video on every run. ${instead}`);
};

const math: Math = Object.create(Math);
math.random = blocked("Math.random()", 'Use random("a key").next() from @notes/studio.');
const date = new Proxy(Date, {
  apply: blocked("Date()", "Use s.time for the time in the video."),
  construct: (target, args) => (args.length ? Reflect.construct(target, args) : blocked("new Date()", "Use s.time for the time in the video.")()),
  get: (target, key) => (key === "now" ? blocked("Date.now()", "Use s.time for the time in the video.") : Reflect.get(target, key)),
});

/**
 * `libraries` are further modules a script may import, such as the components. `saved` are the
 * components kept next to the script, by name, imported as "./components/name".
 */
export function execute(
  module: ScriptModule, locs: Loc[], fonts: FontLibrary,
  libraries: Record<string, unknown> = {}, saved: Record<string, ScriptModule> = {}, assets: Record<string, AssetData> = {},
  narration: Narration | null = null,
): Movie {
  const b = new Build(fonts, locs, assets);
  setBuild(b);
  try {
    // Saved files are keyed "folder/name"; a bare name is a component.
    const files = new Map(Object.entries(saved).map(([key, module]) => [key.includes("/") ? key : `components/${key}`, module]));
    const loaded = new Map<string, Record<string, unknown>>();
    /** Runs a saved file the first time something asks for it, under the same rules as the script. */
    const open = (key: string, home: string) => {
      let found = loaded.get(key);
      if (!found) {
        loaded.set(key, (found = {}));
        files.get(key)!(requireFrom(home), found, math, date, at);
      }
      return found;
    };
    b.drawingAsset = (id) => {
      const key = `assets/${id}`;
      const made = files.has(key) ? (open(key, "drawings").default as Partial<studio.Drawing> | undefined) : undefined;
      if (!made?.isDrawing) throw new Error(`The drawing "${id}" in your assets cannot be read. Open its file, correct it and add it again`);
      return made;
    };
    /** `require` for a file in `home`, which is searched first for "./name". */
    const requireFrom = (home: string) => (name: string): unknown => {
      // Builders are part of the studio module; the caller supplies them, as they sit above the engine.
      if (name === "@notes/studio") return { ...studio, ...(libraries[name] as object | undefined) };
      if (Object.hasOwn(libraries, name)) return libraries[name];
      const local = /^(?:\.\.?\/)+(?:(components|drawings|scenes)\/)?(\w+)(?:\.ts)?$/.exec(name);
      if (local) {
        const folders = local[1] ? [local[1]] : [home, ...FOLDERS];
        const key = folders.map((folder) => `${folder}/${local[2]}`).find((k) => files.has(k));
        if (key) return open(key, key.split("/")[0]!);
      }
      const allowed = ["@notes/studio", ...Object.keys(libraries), ...[...files.keys()].filter((k) => !k.startsWith("assets/")).map((k) => `./${k}`)];
      throw new Error(`Scripts can only import ${allowed.map((n) => `"${n}"`).join(" and ")}, not "${name}"`);
    };
    const exports: Record<string, unknown> = {};
    module(requireFrom("components"), exports, math, date, at);
    const definition = exports.default as Partial<studio.SceneDefinition & studio.VideoDefinition & studio.Drawing> | undefined;
    b.words = narration?.words ?? [];
    let name = definition?.name ?? "";
    let end = 0;
    let scenes: Movie["scenes"];
    if (definition?.isDrawing) {
      // A drawing's own file shows it exactly as written, its [0, 0] at the page's top left.
      studio.stage().add((definition as studio.Drawing)());
      name = "drawing";
    } else if (definition?.scenes) {
      ({ end, scenes } = playAll(b, definition as studio.VideoDefinition));
    } else if (definition?.body) {
      b.beats = definition.options?.beats ?? {};
      end = run(definition.body(studio.stage()), 0, [], checkSpeed(definition.options?.speed ?? 1));
    } else {
      throw new Error('A script needs "export default scene(name, function* (s) { ... })", or video(name, [scenes])');
    }
    // The video lasts at least as long as what is said over it.
    return { ...finish(b, name, Math.max(end, narration?.duration ?? 0), scenes), ...(definition?.isDrawing && { drawing: { size: (definition as studio.Drawing).size } }) };
  } catch (error) {
    const line = b.lastLoc === null ? null : (locs[b.lastLoc]?.line ?? null);
    throw new ScriptError(error instanceof Error ? error.message : String(error), line);
  } finally {
    setBuild(null);
  }
}

const FOLDERS = ["components", "drawings", "scenes"];

/** Plays each scene from where the last one ended, clearing the page in between. */
function playAll(b: Build, { scenes, options }: studio.VideoDefinition) {
  const between = options.between ?? 0.5;
  const spans: NonNullable<Movie["scenes"]> = [];
  let time = 0;
  scenes.forEach((scene, i) => {
    const own = Object.entries(scene.options.beats ?? {}).map(([word, t]) => [word, t + time]);
    b.beats = { ...options.beats, ...Object.fromEntries(own) };
    b.scene = {};
    const start = time;
    time = run(scene.body(studio.stage()), time, [], checkSpeed((options.speed ?? 1) * (scene.options.speed ?? 1)));
    if (i < scenes.length - 1 && !scene.options.keep) {
      for (const node of b.added) {
        if (node.data.died !== undefined) continue;
        if (between) b.push({ start: time, duration: between, node: node.data.id, effect: CLEAR, prop: "opacity", from: null, to: 0, easing: "smooth", locs: [] });
        node.data.died = time + between;
      }
      time += between;
    }
    spans.push({ name: scene.name, start, end: time });
  });
  return { end: time, scenes: spans };
}

function finish(b: Build, name: string, end: number, scenes?: Movie["scenes"]): Movie {
  const nodes: Movie["nodes"] = {};
  const collect = (id: string) => {
    const node = b.nodes.get(id)!;
    nodes[id] = node.data;
    node.data.children.forEach(collect);
  };
  b.added.forEach((n) => collect(n.data.id));
  for (const note of b.notes)
    if (!nodes[note.data.id]) b.warnings.push(`"${note.data.name}" marks "${note.target!.data.name}", which was never added with s.add()`);

  // A tween that does not say where it starts carries on from where the property was left.
  const last = new Map<string, number>();
  const entries: Entry[] = b.entries
    .filter((e) => nodes[e.node])
    .sort((x, y) => x.start - y.start)
    .map((e) => {
      const key = `${e.node} ${e.prop}`;
      const from = e.from ?? last.get(key) ?? baseValue(nodes[e.node]!, e.prop);
      last.set(key, e.to);
      return { ...e, from };
    });

  return {
    name, nodes, entries, locs: b.locs, marks: b.marks, scenes,
    roots: b.added.map((n) => n.data.id),
    duration: Math.max(end, 0),
    warnings: [...new Set(b.warnings)],
  };
}

export function baseValue(node: Movie["nodes"][string], prop: Entry["prop"]): number {
  return prop === "progress" ? (node.hidden ? 0 : 1) : prop === "morph" ? 0 : node[prop];
}
