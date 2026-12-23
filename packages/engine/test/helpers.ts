import type { Narration } from "../src/narration.ts";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createFont, cuts, familyNames, FontLibrary, parseStrokeFont, type FontFamily } from "../../strokefont/src/index.ts";
import type { AssetData } from "../src/model.ts";
import { compile, compilePlain } from "../src/compile.ts";
import { execute, type ScriptModule } from "../src/execute.ts";
import { addMathFont, circuit, curly, diagram, eq, graph, lanes, lewis, map, mathFontNames, molecule, setChemistry, setMapData, setStateData, type Atlas, type RdKit } from "../../builders/src/index.ts";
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
setMapData(JSON.parse(readFileSync(createRequire(import.meta.url).resolve("world-atlas/countries-50m.json"), "utf8")) as Atlas);
setStateData(JSON.parse(readFileSync(new URL("../../builders/data/states.json", import.meta.url), "utf8")));

const load = (code: string) => new Function("require", "exports", "Math", "Date", "__at", code) as ScriptModule;

export function video(source: string, assets: Record<string, AssetData> = {}, narration: Narration | null = null, files: Record<string, string> = {}) {
  const saved = Object.fromEntries(Object.entries(files).map(([name, text]) => [name, load(compilePlain(text).code)]));
  for (const asset of Object.values(assets))
    if (asset.kind === "drawing") saved[`assets/${asset.id}`] = load(compilePlain(asset.source!).code);
  const compiled = compile(source);
  const module = load(compiled.code);
  return execute(module, compiled.locs, fonts, { "@notes/studio": { eq, graph, molecule, lewis, curly, lanes, diagram, map, circuit }, "@notes/components": components }, saved, assets, narration);
}
