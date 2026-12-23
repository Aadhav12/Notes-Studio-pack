export * from "./generated.ts";
export * from "./swatch.ts";
import { colors, paperIds, penIds } from "./generated.ts";

export type PaperId = (typeof paperIds)[number];
export type PenId = (typeof penIds)[number];
/** Colour roles a scene node can take. */
export type ColorRole = "text" | "ink" | "tint" | "quiet" | "rule" | "paper";

export function roleColor(role: ColorRole, paper: PaperId, pen: PenId): string {
  const theme = colors[paper];
  return role === "ink" || role === "tint" || role === "rule" ? theme.pens[pen][role] : theme[role];
}

/** WCAG contrast ratio between two #RRGGBB colours. */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
