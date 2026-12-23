// The cleanup editor's changes. Each returns new lists, so that undo is just keeping the old ones.
import type { AssetData } from "@notes/engine/model.ts";

export type Art = Pick<AssetData, "strokes" | "regions" | "inks">;

const without = <T,>(list: T[] | undefined, picked: number[]) => list?.filter((_, i) => !picked.includes(i));
/** Each stroke's colour stays with it. */
const withStrokes = (art: Art, strokes: Art["strokes"], inks: Art["inks"]): Art => ({ ...art, strokes, ...(art.inks && { inks }) });

export const removeStrokes = (art: Art, picked: number[]): Art => withStrokes(art, without(art.strokes, picked), without(art.inks, picked));

/** Moves a stroke earlier (-1) or later (1) in the drawing order. */
export function moveStroke(art: Art, at: number, by: -1 | 1): { art: Art; at: number } {
  const strokes = [...art.strokes!], to = Math.min(strokes.length - 1, Math.max(0, at + by));
  const inks = art.inks && [...art.inks];
  strokes.splice(to, 0, ...strokes.splice(at, 1));
  inks?.splice(to, 0, ...inks.splice(at, 1));
  return { art: withStrokes(art, strokes, inks), at: to };
}

/** One stroke out of several, in the order picked, each turned so its nearer end comes next. */
export function mergeStrokes(art: Art, picked: number[]): Art {
  if (picked.length < 2) return art;
  const [first, ...rest] = picked.map((i) => art.strokes![i]!);
  const gap = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);
  let line = [...first!];
  rest.forEach((next, n) => {
    // The first stroke may be turned too, to meet the second.
    if (n === 0 && Math.min(gap(line[0]!, next[0]!), gap(line[0]!, next.at(-1)!)) < Math.min(gap(line.at(-1)!, next[0]!), gap(line.at(-1)!, next.at(-1)!))) line.reverse();
    line = [...line, ...(gap(line.at(-1)!, next[0]!) <= gap(line.at(-1)!, next.at(-1)!) ? next : [...next].reverse())];
  });
  const at = Math.min(...picked);
  const strokes = art.strokes!.flatMap((s, i) => (i === at ? [line] : picked.includes(i) ? [] : [s]));
  // The joined line takes the colour of the first one picked.
  const inks = art.inks?.flatMap((ink, i) => (i === at ? [art.inks![picked[0]!]!] : picked.includes(i) ? [] : [ink]));
  return withStrokes(art, strokes, inks);
}

export const reverseStroke = (art: Art, at: number): Art => ({ ...art, strokes: art.strokes!.map((s, i) => (i === at ? [...s].reverse() : s)) });

export const removeRegion = (art: Art, at: number): Art => ({ ...art, regions: art.regions!.filter((_, i) => i !== at) });

export const paintRegion = (art: Art, at: number, color: string): Art => ({ ...art, regions: art.regions!.map((r, i) => (i === at ? { ...r, color } : r)) });
