import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createFont, cuts, familyNames, FontLibrary, parseStrokeFont, type FontFamily } from "../../strokefont/src/index.ts";
import type { AssetData } from "../src/model.ts";
import { compile } from "../src/compile.ts";
import { execute, type ScriptModule } from "../src/execute.ts";
import { addMathFont, curly, eq, graph, lewis, mathFontNames, molecule, setChemistry, type RdKit } from "../../builders/src/index.ts";
import * as components from "../../components/src/index.ts";

export const fonts = new FontLibrary();
for (const [family, list] of Object.entries(cuts))
  for (const { weight } of list) {
    const name = familyNames[family as FontFamily];
    const base = `${name.replace(" ", "")}-${weight}`;
    const strokes = parseStrokeFont(JSON.parse(readFileSync(new URL(`../../../assets/strokes/${base}.json`, import.meta.url), "utf8")));
    fonts.add(createFont(readFileSync(new URL(`../../../assets/fonts/${base}.ttf`, import.meta.url)), name, weight, strokes));
  }

for (const name of mathFontNames)
  addMathFont(name, createFont(readFileSync(new URL(`../../../node_modules/katex/dist/fonts/KaTeX_${name}.ttf`, import.meta.url)), name, 400));

// The chemistry library is a script that hands its loader to require().
const initRDKit = createRequire(import.meta.url)("@rdkit/rdkit") as () => Promise<RdKit>;
setChemistry(await initRDKit());

export function video(source: string, assets: Record<string, AssetData> = {}) {
  const compiled = compile(source);
  const module = new Function("require", "exports", "Math", "Date", "__at", compiled.code) as ScriptModule;
  return execute(module, compiled.locs, fonts, { "@notes/studio": { eq, graph, molecule, lewis, curly }, "@notes/components": components }, {}, assets);
}
