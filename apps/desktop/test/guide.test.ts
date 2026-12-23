import { describe, expect, it } from "vitest";
import * as studio from "../../../packages/engine/src/studio.ts";
import { library } from "../../../packages/components/src/index.ts";
import { video } from "../../../packages/engine/test/helpers.ts";
import { guide } from "../src/guide/content.ts";
import { detailsFor } from "../src/library/details.ts";

describe("the guide", () => {
  it("mentions every function a script can import", () => {
    const written = JSON.stringify(guide);
    for (const name of Object.keys(studio).filter((n) => n !== "stage")) expect(written, name).toMatch(new RegExp(`\\b${name}\\b`));
  });

  it("has scripts that run", () => {
    const narration = { words: [{ text: "Mirror", start: 1, end: 1.4 }, { text: "hands.", start: 3, end: 3.5 }], duration: 5 };
    // The ids a reader would have imported.
    const sample = (id: string, kind: "line" | "photo") => ({ id, name: id, kind, tags: [], width: 400, height: 300, original: "original.png", strokes: [[[0, 0], [400, 300]] as [number, number][]] });
    for (const section of guide) if (section.code) expect(video(section.code, { heart: sample("heart", "line"), pasteur: sample("pasteur", "photo") }, section.code.includes("beat(") ? narration : null).warnings, section.title).toEqual([]);
  });

  it("has an example of several files that works", () => {
    const [main, ...others] = guide.find((s) => s.files)!.files!;
    const movie = video(main![1], {}, null, Object.fromEntries(others.map(([name, code]) => [name.replace(/\.ts$/, ""), code])));
    expect(movie.warnings).toEqual([]);
    expect(movie.roots).toHaveLength(1);
  });

  it("explains the builders", () => {
    for (const name of ["eq", "graph", "molecule", "lewis", "curly", "lanes", "diagram", "map", "circuit"]) expect(JSON.stringify(guide)).toContain(name);
  });
});

describe("the library's settings", () => {
  it("are found for every component, with every setting its example uses", () => {
    for (const entry of library) {
      const { settings, common, parts } = detailsFor(entry.name);
      expect(parts.length, entry.name).toBeGreaterThan(0);
      expect(common.map((s) => s.name), entry.name).toEqual(["at", "size", "accent", "opacity", "name"]);
      const known = settings.map((s) => s.name);
      // Settings are the keys at the top level of the example.
      let flat = entry.example.slice(1, -1).replace(/"(?:\\.|[^"])*"/g, '""');
      while (/\{[^{}]*\}|\[[^[\]]*\]/.test(flat)) flat = flat.replace(/\{[^{}]*\}|\[[^[\]]*\]/g, "0");
      for (const [, key] of flat.matchAll(/(\w+):/g)) expect(known, `${entry.name}.${key}`).toContain(key);
    }
  });
});
