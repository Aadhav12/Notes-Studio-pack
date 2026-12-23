import { describe, expect, it } from "vitest";
import { colors, swatchColor, swatchOf, swatches } from "../../tokens/src/index.ts";
import { removeStrokes, moveStroke, mergeStrokes } from "../../assets/src/edit.ts";

describe("a picture's colours", () => {
  it("become the pen's shades by how light they are, and greys stay grey", () => {
    const expected: Record<string, string> = {
      "#ff0000": "primary", "#0000ff": "primary", "#800080": "primary", "#22b14c": "rule", "#ffe100": "tint", "#ffcccc": "tint",
      "#000000": "text", "#222222": "text", "#001040": "text", "#ffffff": "paper", "#fafaf5": "paper", "#808080": "quiet", "#dddddd": "rule",
    };
    for (const [color, swatch] of Object.entries(expected)) expect(swatchOf(color), color).toBe(swatch);
  });

  it("use only the selected pen, in each paper's shades", () => {
    for (const swatch of swatches) {
      const theme = colors.black, pen = theme.pens.magenta;
      expect([theme.text, theme.quiet, theme.paper, pen.ink, pen.rule, pen.tint]).toContain(swatchColor(swatch, "black", "magenta"));
    }
    expect(swatchColor("primary", "white", "cyan")).toBe(colors.white.pens.cyan.ink);
  });

  it("stay with their strokes through cleaning up", () => {
    const art = { strokes: [[[0, 0], [1, 0]], [[1, 0], [2, 0]], [[5, 5], [6, 5]]] as [number, number][][], inks: ["#ff0000", null, "#0000ff"] };
    expect(removeStrokes(art, [0]).inks).toEqual([null, "#0000ff"]);
    expect(moveStroke(art, 2, -1).art.inks).toEqual(["#ff0000", "#0000ff", null]);
    expect(mergeStrokes(art, [2, 1]).inks).toEqual(["#ff0000", "#0000ff"]);
  });
});
