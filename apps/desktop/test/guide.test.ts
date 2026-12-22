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

  it("has a first script that runs", () => {
    expect(video(guide.find((s) => s.code)!.code!).warnings).toEqual([]);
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
