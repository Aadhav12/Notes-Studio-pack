// Runs a compiled script and turns what it described into a Movie.
import type { FontLibrary } from "@notes/strokefont/font.ts";
import { Build, at, run, setBuild } from "./build.ts";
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

/** `libraries` are further modules a script may import, such as the components. */
export function execute(module: ScriptModule, locs: Loc[], fonts: FontLibrary, libraries: Record<string, unknown> = {}): Movie {
  const b = new Build(fonts, locs);
  setBuild(b);
  try {
    const exports: Record<string, unknown> = {};
    module(
      (name) => {
        if (name === "@notes/studio") return studio;
        if (Object.hasOwn(libraries, name)) return libraries[name];
        const allowed = ["@notes/studio", ...Object.keys(libraries)].map((n) => `"${n}"`).join(" and ");
        throw new Error(`Scripts can only import ${allowed}, not "${name}"`);
      },
      exports, math, date, at,
    );
    const definition = exports.default as studio.SceneDefinition | undefined;
    if (!definition?.body) throw new Error('A script needs "export default scene(name, function* (s) { ... })"');
    b.beats = definition.options.beats ?? {};
    const end = run(definition.body(studio.stage()), 0);
    return finish(b, definition.name, end);
  } catch (error) {
    const line = b.lastLoc === null ? null : (locs[b.lastLoc]?.line ?? null);
    throw new ScriptError(error instanceof Error ? error.message : String(error), line);
  } finally {
    setBuild(null);
  }
}

function finish(b: Build, name: string, end: number): Movie {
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
    name, nodes, entries, locs: b.locs, marks: b.marks,
    roots: b.added.map((n) => n.data.id),
    duration: Math.max(end, 0),
    warnings: [...new Set(b.warnings)],
  };
}

export function baseValue(node: Movie["nodes"][string], prop: Entry["prop"]): number {
  return prop === "progress" ? 1 : node[prop];
}
