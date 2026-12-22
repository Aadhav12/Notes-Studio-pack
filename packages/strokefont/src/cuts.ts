// SPEC 9.1: matching weight to size keeps every stroke at the same pen width.
export type FontFamily = "hand" | "caps";

export const cuts: Record<FontFamily, readonly { weight: number; ratio: number }[]> = {
  hand: [{ weight: 300, ratio: 1.25 }, { weight: 400, ratio: 1 }, { weight: 600, ratio: 0.85 }, { weight: 700, ratio: 0.67 }],
  caps: [
    { weight: 100, ratio: 2.9 }, { weight: 200, ratio: 2.2 }, { weight: 300, ratio: 1.7 },
    { weight: 400, ratio: 1.35 }, { weight: 500, ratio: 1.1 }, { weight: 600, ratio: 0.96 },
  ],
};

export const familyNames: Record<FontFamily, string> = { hand: "Notes Hand", caps: "Notes Caps" };

/** The cut whose intended size is closest (by ratio) to `size`. */
export function pickCut(family: FontFamily, size: number, bodySize: number): number {
  const r = Math.log(size / bodySize);
  return cuts[family].reduce((best, c) => (Math.abs(Math.log(c.ratio) - r) < Math.abs(Math.log(best.ratio) - r) ? c : best)).weight;
}
