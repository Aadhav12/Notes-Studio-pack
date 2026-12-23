import { describe, expect, it } from "vitest";
import { colors, contrast, paperIds, penIds } from "../../tokens/src/index.ts";

describe("contrast on every paper (SPEC 10: at least 4.5:1)", () => {
  for (const paper of paperIds) {
    const theme = colors[paper];
    it(paper, () => {
      const failures: string[] = [];
      const check = (name: string, fg: string, bg: string) => {
        if (contrast(fg, bg) < 4.5) failures.push(`${name} ${contrast(fg, bg).toFixed(2)}`);
      };
      check("text", theme.text, theme.paper);
      check("quiet", theme.quiet, theme.paper);
      for (const pen of penIds) {
        check(`${pen} ink`, theme.pens[pen].ink, theme.paper);
        check(`text on ${pen} tint`, theme.text, theme.pens[pen].tint);
      }
      expect(failures).toEqual([]);
    });
  }
});
