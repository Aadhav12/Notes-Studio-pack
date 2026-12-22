import { readFileSync } from "node:fs";
import { createFont, cuts, familyNames, FontLibrary, type FontFamily } from "../../strokefont/src/index.ts";
import { compile } from "../src/compile.ts";
import { execute, type ScriptModule } from "../src/execute.ts";

export const fonts = new FontLibrary();
for (const [family, list] of Object.entries(cuts))
  for (const { weight } of list) {
    const name = familyNames[family as FontFamily];
    fonts.add(createFont(readFileSync(new URL(`../../../assets/fonts/${name.replace(" ", "")}-${weight}.ttf`, import.meta.url)), name, weight));
  }

export function video(source: string) {
  const compiled = compile(source);
  const module = new Function("require", "exports", "Math", "Date", "__at", compiled.code) as ScriptModule;
  return execute(module, compiled.locs, fonts);
}
