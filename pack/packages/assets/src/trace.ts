// From pixels to pen paths: thinning for line art, boundary following for areas of colour.
import type { Point, Stroke } from "@notes/engine/pen.ts";

/** Ramer-Douglas-Peucker: drops points that are within `slack` of the line through their neighbours. */
export function simplify(line: Point[], slack = 1.2): Stroke {
  if (line.length < 3) return line;
  const keep = new Uint8Array(line.length);
  keep[0] = keep[line.length - 1] = 1;
  const todo: [number, number][] = [[0, line.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop()!;
    const [ax, ay] = line[a]!, dx = line[b]![0] - ax, dy = line[b]![1] - ay, d = Math.hypot(dx, dy);
    let worst = 0, at = 0;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = line[i]!;
      const off = d ? Math.abs((px - ax) * dy - (py - ay) * dx) / d : Math.hypot(px - ax, py - ay);
      if (off > worst) [worst, at] = [off, i];
    }
    if (worst > slack) {
      keep[at] = 1;
      todo.push([a, at], [at, b]);
    }
  }
  return line.filter((_, i) => keep[i]);
}

/** Zhang-Suen thinning, in place: ink becomes lines one pixel wide. The border must be empty. */
function thin(ink: Uint8Array, w: number, h: number): void {
  const around = [-w, -w + 1, 1, w + 1, w, w - 1, -1, -w - 1];
  let todo = [...ink.keys()].filter((i) => ink[i]);
  for (let changed = true; changed; ) {
    changed = false;
    for (const pass of [0, 1]) {
      const gone: number[] = [];
      for (const i of todo) {
        if (!ink[i]) continue;
        const p = around.map((o) => ink[i + o]!);
        const count = p.reduce((a, b) => a + b, 0);
        if (count < 2 || count > 6) continue;
        let turns = 0;
        for (let k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) turns++;
        if (turns !== 1) continue;
        const [n, e, s, west] = [p[0]!, p[2]!, p[4]!, p[6]!];
        if (pass === 0 ? n && e && s || e && s && west : n && e && west || n && s && west) continue;
        gone.push(i);
      }
      for (const i of gone) ink[i] = 0;
      changed ||= gone.length > 0;
    }
    todo = todo.filter((i) => ink[i]);
  }
}

/** The centre lines of the ink, as polylines. */
export function centreLines(mask: Uint8Array, width: number, height: number): Stroke[] {
  // A blank border saves bounds checks.
  const w = width + 2, h = height + 2;
  const ink = new Uint8Array(w * h);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) ink[(y + 1) * w + x + 1] = mask[y * width + x]!;
  thin(ink, w, h);

  const next = (i: number) => {
    const out = [-w, 1, w, -1].map((o) => i + o).filter((j) => ink[j]);
    // A diagonal counts only where no straight step leads there.
    for (const [o, a, b] of [[-w + 1, -w, 1], [w + 1, w, 1], [w - 1, w, -1], [-w - 1, -w, -1]] as const)
      if (ink[i + o] && !ink[i + a] && !ink[i + b]) out.push(i + o);
    return out;
  };
  const used = new Set<string>();
  const key = (a: number, b: number) => (a < b ? `${a} ${b}` : `${b} ${a}`);
  const lines: Stroke[] = [];
  const at = (i: number): Point => [(i % w) - 0.5, Math.floor(i / w) - 0.5];
  const walk = (from: number, to: number) => {
    const line = [at(from)];
    let a = from, b = to;
    while (true) {
      used.add(key(a, b));
      line.push(at(b));
      const links = next(b);
      if (links.length !== 2) break;
      const c = links.find((j) => j !== a && !used.has(key(b, j)));
      if (c === undefined) break;
      [a, b] = [b, c];
    }
    lines.push(line);
  };
  const pixels = [...ink.keys()].filter((i) => ink[i]);
  // Ends and junctions first, then whatever is left is a loop.
  for (const closed of [false, true])
    for (const i of pixels) {
      const links = next(i);
      if (closed || links.length !== 2) for (const j of links) if (!used.has(key(i, j))) walk(i, j);
    }
  return lines;
}

/** Every boundary loop of the pixels marked in `mask`, on pixel corners. Outer loops have positive area. */
export function outlines(pixels: number[], width: number, mask: (x: number, y: number) => boolean): Stroke[] {
  const from = new Map<string, Point[]>();
  const edge = (a: Point, b: Point) => {
    const k = `${a}`;
    from.set(k, [...(from.get(k) ?? []), b]);
  };
  for (const i of pixels) {
    const x = i % width, y = Math.floor(i / width);
    if (!mask(x, y - 1)) edge([x, y], [x + 1, y]);
    if (!mask(x + 1, y)) edge([x + 1, y], [x + 1, y + 1]);
    if (!mask(x, y + 1)) edge([x + 1, y + 1], [x, y + 1]);
    if (!mask(x - 1, y)) edge([x, y + 1], [x, y]);
  }
  const loops: Stroke[] = [];
  for (const [start, ends] of from) {
    while (ends.length) {
      const loop: Point[] = [start.split(",").map(Number) as Point];
      let to = ends.pop();
      while (to) {
        loop.push(to);
        to = from.get(`${to}`)?.pop();
      }
      loops.push(loop);
    }
  }
  return loops;
}

/** Twice the signed area; positive for clockwise on screen. */
export const area = (ring: Stroke) => ring.reduce((sum, [x, y], i) => {
  const [nx, ny] = ring[(i + 1) % ring.length]!;
  return sum + x * ny - nx * y;
}, 0);
