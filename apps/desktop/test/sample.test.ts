import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import ts from "typescript";
import { sceneBounds, stateAt } from "../../../packages/engine/src/index.ts";
import { penIds } from "../../../packages/tokens/src/index.ts";
import * as studio from "../../../packages/engine/src/studio.ts";
import * as components from "../../../packages/components/src/index.ts";
import { video } from "../../../packages/engine/test/helpers.ts";
import { sample } from "../src/editor/sample.ts";
import { demo } from "../src/pen/demo.ts";
import { componentDemo } from "../src/pen/componentDemo.ts";

const types = readFileSync(new URL("../src/editor/notes-studio.d.ts", import.meta.url), "utf8");

function check(source: string) {
    const files: Record<string, string> = { "/scene.ts": source, "/studio.d.ts": types };
    const options: ts.CompilerOptions = { strict: true, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, types: [] };
    const host = ts.createCompilerHost(options);
    const read = host.getSourceFile.bind(host);
    host.getSourceFile = (name, version) => (files[name] ? ts.createSourceFile(name, files[name], version) : read(name, version));
    host.fileExists = (name) => !!files[name] || ts.sys.fileExists(name);
    const program = ts.createProgram(Object.keys(files), options, host);
    return ts.getPreEmitDiagnostics(program).map((d) => ts.flattenDiagnosticMessageText(d.messageText, " "));
}

describe("the script types and the sample", () => {
  it("declare every function a script can import", () => {
    const [studioTypes, componentTypes] = types.split('declare module "@notes/components"') as [string, string];
    const declaredIn = (part: string) => [...part.matchAll(/export function (\w+)/g)].map((m) => m[1]).sort();
    const declared = declaredIn(studioTypes);
    expect(declaredIn(componentTypes)).toEqual(Object.keys(components).filter((k) => k !== "library").sort());
    const real = Object.keys(studio).filter((k) => k !== "stage").sort();
    expect(declared.filter((n) => !["eq", "graph", "molecule", "lewis", "curly", "lanes", "diagram", "map", "circuit"].includes(n))).toEqual(real);
  });

  it("type-check the sample script", () => {
    expect(check(sample)).toEqual([]);
  });

  it("type-check and run the pen test scene", () => {
    expect(check(demo)).toEqual([]);
    expect(video(demo).warnings).toEqual([]);
  });

  it("type-check and run the component scene", () => {
    expect(check(componentDemo)).toEqual([]);
    const movie = video(componentDemo);
    expect(movie.warnings).toEqual([]);
    const frame = stateAt(movie, movie.duration);
    for (const id of movie.roots) {
      const b = sceneBounds(movie, frame, movie.nodes[id]!);
      expect(b.x + b.w, movie.nodes[id]!.name).toBeLessThan(1920);
      expect(b.y + b.h, movie.nodes[id]!.name).toBeLessThan(1080);
    }
  });

  it("run without warnings", () => {
    const movie = video(sample);
    expect(movie.warnings).toEqual([]);
    expect(movie.duration).toBeGreaterThan(8);
  });
});

it("lists the same pen names as the tokens", () => {
  const listed = [.../export type Pen = (.*);/.exec(types)![1]!.matchAll(/"(\w+)"/g)].map((m) => m[1]);
  expect(listed).toEqual([...penIds]);
});
