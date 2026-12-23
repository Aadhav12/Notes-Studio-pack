// The colours an imported picture may use: the video's pen in its shades, and the paper's own
// text, quiet grey and white. Nothing from any other pen.
import { colors, type penIds } from "./generated.ts";

type PaperId = keyof typeof colors;
type PenId = (typeof penIds)[number];

/** "primary" is the pen itself, "rule" its middle shade and "tint" its palest. */
export type Swatch = "text" | "quiet" | "primary" | "rule" | "tint" | "paper";
export const swatches: Swatch[] = ["text", "quiet", "primary", "rule", "tint", "paper"];

/** Lightness and colourfulness in OKLab, which spaces colours much as the eye does. */
function seen(hex: string): { light: number; chroma: number } {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    light: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    chroma: Math.hypot(1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s),
  };
}

/**
 * The accepted colour standing for a picture's own "#rrggbb": colours become the pen's shades and
 * greys stay grey, both by how light they are. A swatch's name is returned as it is.
 */
export function swatchOf(color: string): Swatch {
  if (!color.startsWith("#")) return swatches.includes(color as Swatch) ? (color as Swatch) : "primary";
  const { light, chroma } = seen(color);
  const grey = chroma < 0.018;
  if (light > (grey ? 0.93 : 0.97)) return "paper";
  if (light < (grey ? 0.45 : 0.3)) return "text";
  if (grey) return light < 0.75 ? "quiet" : "rule";
  return light > 0.82 ? "tint" : light > 0.65 ? "rule" : "primary";
}

export function swatchColor(swatch: Swatch, paper: PaperId, pen: PenId): string {
  const theme = colors[paper];
  if (swatch === "text" || swatch === "quiet" || swatch === "paper") return theme[swatch];
  return theme.pens[pen][swatch === "primary" ? "ink" : swatch];
}

export const swatchName = (swatch: Swatch) => ({ text: "Text", quiet: "Quiet grey", primary: "Pen", rule: "Pen, lighter", tint: "Pen tint", paper: "Paper" })[swatch];
