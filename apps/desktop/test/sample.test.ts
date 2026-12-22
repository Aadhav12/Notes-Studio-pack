import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import ts from "typescript";
import * as studio from "../../../packages/engine/src/studio.ts";
import { video } from "../../../packages/engine/test/helpers.ts";
import { sample } from "../src/editor/sample.ts";

const types = readFileSync(new URL("../src/editor/notes-studio.d.ts", import.meta.url), "utf8");

describe("the script types and the sample", () => {
  it("declare every function a script can import", () => {
    const declared = [...types.matchAll(/export function (\w+)/g)].map((m) => m[1]).sort();
    const real = Object.keys(studio).filter((k) => k !== "stage").sort();
    expect(declared).toEqual(real);
  });

  it("type-check the sample script", () => {
    const files: Record<string, string> = { "/scene.ts": sample, "/studio.d.ts": types };
    const options: ts.CompilerOptions = { strict: true, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, types: [] };
    const host = ts.createCompilerHost(options);
    const read = host.getSourceFile.bind(host);
    host.getSourceFile = (name, version) => (files[name] ? ts.createSourceFile(name, files[name], version) : read(name, version));
    host.fileExists = (name) => !!files[name] || ts.sys.fileExists(name);
    const program = ts.createProgram(Object.keys(files), options, host);
    expect(ts.getPreEmitDiagnostics(program).map((d) => ts.flattenDiagnosticMessageText(d.messageText, " "))).toEqual([]);
  });

  it("run without warnings", () => {
    const movie = video(sample);
    expect(movie.warnings).toEqual([]);
    expect(movie.duration).toBeGreaterThan(8);
  });
});
