// Scripts are compiled and run here: no access to the page or to files, and stoppable if stuck.
import { compile, compilePlain } from "@notes/engine/compile.ts";
import { execute, ScriptError, type ScriptModule } from "@notes/engine/execute.ts";
import * as components from "@notes/components";
import { curly, eq, graph, lewis, molecule, setChemistry } from "@notes/builders";
import { loadChemistry } from "../chemistry.ts";
import { loadFonts, loadMathFonts } from "../fonts.ts";
import type { BuildReply, BuildRequest } from "./protocol.ts";

const reply = (message: BuildReply) => self.postMessage(message);
const fonts = Promise.all([loadFonts(), loadMathFonts(), loadChemistry().then(setChemistry)]).then(([library]) => library);
void fonts.then(() => reply({ type: "ready" }));

/** A module from a blob URL, so the page needs no permission to eval. */
async function load(code: string): Promise<ScriptModule> {
  const url = URL.createObjectURL(new Blob([`export default function (require, exports, Math, Date, __at) {\n${code}\n}`], { type: "text/javascript" }));
  try {
    return (await import(/* @vite-ignore */ url)).default as ScriptModule;
  } finally {
    URL.revokeObjectURL(url);
  }
}

self.onmessage = async ({ data: { id, source, modules, assets } }: MessageEvent<BuildRequest>) => {
  try {
    const library = await fonts;
    const started = performance.now();
    const compiled = compile(source);
    const error = compiled.errors[0];
    if (error) return reply({ type: "failed", id, message: error.message, line: error.line });
    const module = await load(compiled.code);
    const saved: Record<string, ScriptModule> = {};
    for (const [name, text] of Object.entries(modules)) {
      const part = compilePlain(text);
      if (part.errors[0]) return reply({ type: "failed", id, message: `components/${name}.ts: ${part.errors[0].message}`, line: null });
      saved[name] = await load(part.code);
    }
    const compiledAt = performance.now();
    const movie = execute(module, compiled.locs, library, { "@notes/studio": { eq, graph, molecule, lewis, curly }, "@notes/components": components }, saved, assets);
    reply({ type: "built", id, movie, compileMs: compiledAt - started, runMs: performance.now() - compiledAt });
  } catch (error) {
    reply({ type: "failed", id, message: error instanceof Error ? error.message : String(error), line: error instanceof ScriptError ? error.line : null });
  }
};
