import type { Point } from "@notes/engine/pen.ts";

/** Slanting shading lines clipped to any closed shape. */
export function shade(shape: Point[], gap: number): Point[][] {
  const sums = shape.map(([x, y]) => x + y);
  const out: Point[][] = [];
  for (let k = Math.min(...sums) + gap * 0.6; k < Math.max(...sums); k += gap) {
    // Where the line x + y = k crosses the edges; the pieces inside lie between pairs of crossings.
    const crossings: Point[] = [];
    shape.forEach((a, i) => {
      const b = shape[(i + 1) % shape.length]!;
      const da = a[0] + a[1] - k, db = b[0] + b[1] - k;
      if (da < 0 === db < 0) return;
      const t = da / (da - db);
      crossings.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    });
    crossings.sort((p, q) => p[0] - q[0]);
    for (let i = 0; i + 1 < crossings.length; i += 2) out.push([crossings[i]!, crossings[i + 1]!]);
  }
  return out;
}
