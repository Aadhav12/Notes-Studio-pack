// Approximate pen paths from an outline glyph (SPEC 9.1): rasterise, thin to a skeleton,
// trace the skeleton into strokes, then give them a writing order and direction.

export type P = [number, number];

/** Flattens an SVG path (M, L, Q, C, Z) into closed polygons. */
export function flatten(path: string): P[][] {
  const tokens = path.match(/[MLQCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? [];
  const contours: P[][] = [];
  let current: P[] = [], i = 0, command = "";
  const point = (): P => [Number(tokens[i++]), Number(tokens[i++])];
  while (i < tokens.length) {
    if (/[a-z]/i.test(tokens[i]!)) command = tokens[i++]!.toUpperCase();
    if (command === "Z") {
      if (current.length) contours.push(current);
      current = [];
    } else if (command === "M") {
      if (current.length) contours.push(current);
      current = [point()];
      command = "L";
    } else if (command === "L") current.push(point());
    else if (command === "Q" || command === "C") {
      const from = current[current.length - 1]!;
      const controls = command === "Q" ? [point()] : [point(), point()];
      const to = point();
      for (let k = 1; k <= 8; k++) {
        const t = k / 8, s = 1 - t;
        const weights = command === "Q" ? [s * s, 2 * s * t, t * t] : [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
        const all = [from, ...controls, to];
        current.push([all.reduce((v, p, n) => v + weights[n]! * p[0], 0), all.reduce((v, p, n) => v + weights[n]! * p[1], 0)]);
      }
    } else i++;
  }
  if (current.length) contours.push(current);
  return contours;
}

export interface Raster {
  w: number;
  h: number;
  data: Uint8Array;
  /** Font units to pixels: x = (u - x0) * scale, y = (y1 - v) * scale. */
  scale: number;
  x0: number;
  y1: number;
}

/** Fills the contours with the non-zero rule, sampling pixel centres. */
export function rasterise(contours: P[][], scale: number): Raster {
  const xs = contours.flatMap((c) => c.map((p) => p[0])), ys = contours.flatMap((c) => c.map((p) => p[1]));
  const margin = 3 / scale;
  const x0 = Math.min(...xs) - margin, y1 = Math.max(...ys) + margin;
  const w = Math.ceil((Math.max(...xs) + margin - x0) * scale), h = Math.ceil((y1 - Math.min(...ys) + margin) * scale);
  const data = new Uint8Array(w * h);
  for (let row = 0; row < h; row++) {
    const v = y1 - (row + 0.5) / scale;
    const hits: { x: number; dir: number }[] = [];
    for (const c of contours)
      for (let i = 0; i < c.length; i++) {
        const a = c[i]!, b = c[(i + 1) % c.length]!;
        if (a[1] <= v !== b[1] <= v) hits.push({ x: a[0] + ((v - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), dir: b[1] > a[1] ? 1 : -1 });
      }
    hits.sort((p, q) => p.x - q.x);
    let winding = 0;
    for (let i = 0; i + 1 < hits.length; i++) {
      winding += hits[i]!.dir;
      if (!winding) continue;
      const from = Math.ceil((hits[i]!.x - x0) * scale - 0.5), to = Math.floor((hits[i + 1]!.x - x0) * scale - 0.5);
      for (let col = Math.max(0, from); col <= Math.min(w - 1, to); col++) data[row * w + col] = 1;
    }
  }
  return { w, h, data, scale, x0, y1 };
}

/** Zhang-Suen thinning, in place on a copy. The raster's margin keeps edges empty. */
export function thin({ w, h, data }: Raster): Uint8Array {
  const img = data.slice();
  for (let changed = true; changed; ) {
    changed = false;
    for (const pass of [0, 1]) {
      const remove: number[] = [];
      for (let y = 1; y < h - 1; y++)
        for (let x = 1; x < w - 1; x++) {
          const i = y * w + x;
          if (!img[i]) continue;
          const n = neighbours(img, w, i);
          const count = n.reduce((a, b) => a + b, 0);
          if (count < 2 || count > 6 || crossings(n) !== 1) continue;
          const [p2, , p4, , p6, , p8] = n as [number, number, number, number, number, number, number, number];
          if (pass === 0 ? p2 * p4 * p6 || p4 * p6 * p8 : p2 * p4 * p8 || p2 * p6 * p8) continue;
          remove.push(i);
        }
      for (const i of remove) img[i] = 0;
      changed ||= remove.length > 0;
    }
  }
  return img;
}

// N, NE, E, SE, S, SW, W, NW
const offsets = (w: number) => [-w, -w + 1, 1, w + 1, w, w - 1, -1, -w - 1];
const neighbours = (img: Uint8Array, w: number, i: number) => offsets(w).map((o) => img[i + o]!);
const crossings = (n: number[]) => n.reduce((sum, v, i) => sum + (!v && n[(i + 1) % 8] ? 1 : 0), 0);

interface Edge { a: number; b: number; points: P[] }

const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const pathLength = (points: P[]) => points.reduce((sum, p, i) => (i ? sum + dist(points[i - 1]!, p) : 0), 0);
const mean = (points: P[]): P => [points.reduce((s, p) => s + p[0], 0) / points.length, points.reduce((s, p) => s + p[1], 0) / points.length];

/** Turns a one-pixel skeleton into a graph of ends, junctions and the chains between them. */
function graph(img: Uint8Array, w: number): { nodes: P[]; edges: Edge[] } {
  const at = (i: number): P => [i % w, Math.floor(i / w)];
  const nodeOf = new Map<number, number>();
  const clusters: number[][] = [];
  const isNodePixel = (i: number) => {
    const n = neighbours(img, w, i);
    const c = crossings(n);
    return c !== 2 || n.reduce((a, b) => a + b, 0) > 4;
  };
  for (let i = 0; i < img.length; i++) {
    if (!img[i] || nodeOf.has(i) || !isNodePixel(i)) continue;
    const cluster = [i];
    nodeOf.set(i, clusters.length);
    for (let k = 0; k < cluster.length; k++)
      for (const o of offsets(w)) {
        const j = cluster[k]! + o;
        if (img[j] && !nodeOf.has(j) && isNodePixel(j)) {
          nodeOf.set(j, clusters.length);
          cluster.push(j);
        }
      }
    clusters.push(cluster);
  }

  const used = new Set<number>();
  const edges: Edge[] = [];
  // 4-neighbours first, so that a staircase does not leave stray pixels behind.
  const steps = [-w, 1, w, -1, -w + 1, w + 1, w - 1, -w - 1];
  const walk = (from: number, first: number) => {
    const chain = [first];
    used.add(first);
    let current = first;
    for (;;) {
      const end = steps.map((o) => current + o).find((j) => nodeOf.has(j) && (nodeOf.get(j) !== from || chain.length > 2));
      if (end !== undefined) return { chain, to: nodeOf.get(end)! };
      const next = steps.map((o) => current + o).find((j) => img[j] && !used.has(j) && !nodeOf.has(j));
      if (next === undefined) return { chain, to: -1 };
      used.add(next);
      chain.push((current = next));
    }
  };
  const nodes = clusters.map((c) => mean(c.map(at)));
  clusters.forEach((cluster, a) => {
    for (const i of cluster)
      for (const o of steps) {
        const j = i + o;
        if (!img[j] || used.has(j) || nodeOf.has(j)) continue;
        const { chain, to } = walk(a, j);
        let b = to;
        if (b < 0) b = nodes.push(at(chain[chain.length - 1]!)) - 1;
        edges.push({ a, b, points: chain.map(at) });
      }
  });
  // Whatever is left has no ends or junctions: closed loops.
  for (let i = 0; i < img.length; i++) {
    if (!img[i] || used.has(i) || nodeOf.has(i)) continue;
    used.add(i);
    const chain = [i];
    for (let current = i; ; ) {
      const next = steps.map((o) => current + o).find((j) => img[j] && !used.has(j) && !nodeOf.has(j));
      if (next === undefined) break;
      used.add(next);
      chain.push((current = next));
    }
    const n = nodes.push(at(i)) - 1;
    edges.push({ a: n, b: n, points: chain.map(at) });
  }
  return { nodes, edges };
}

/** Removes thinning artefacts: short spurs, and junctions that are really one crossing. */
function clean(g: { nodes: P[]; edges: Edge[] }, stem: number): void {
  const degree = (n: number) => g.edges.reduce((d, e) => d + (e.a === n ? 1 : 0) + (e.b === n ? 1 : 0), 0);
  for (;;) {
    const spurs = g.edges
      .filter((e) => e.a !== e.b && ((degree(e.a) === 1 && degree(e.b) >= 3) || (degree(e.b) === 1 && degree(e.a) >= 3)))
      .filter((e) => pathLength(e.points) < stem * 0.9)
      .sort((x, y) => x.points.length - y.points.length);
    if (!spurs.length) break;
    g.edges.splice(g.edges.indexOf(spurs[0]!), 1);
  }
  for (;;) {
    const short = g.edges.find((e) => e.a !== e.b && degree(e.a) >= 3 && degree(e.b) >= 3 && pathLength(e.points) < stem * 1.2);
    if (!short) break;
    g.edges.splice(g.edges.indexOf(short), 1);
    g.nodes[short.a] = mean([g.nodes[short.a]!, g.nodes[short.b]!]);
    for (const e of g.edges) {
      if (e.a === short.b) e.a = short.a;
      if (e.b === short.b) e.b = short.a;
    }
  }
  g.edges = g.edges.filter((e) => !(e.a === e.b && degree(e.a) > 2 && pathLength(e.points) < stem * 2));
}

interface End { edge: number; side: "a" | "b" }

/** Joins edges through junctions by the straightest continuation. */
function chains(g: { nodes: P[]; edges: Edge[] }, stem: number): { points: P[]; closed: boolean }[] {
  const oriented = (e: End) => (e.side === "a" ? g.edges[e.edge]!.points : [...g.edges[e.edge]!.points].reverse());
  /** Unit vector leaving the node along an edge, measured clear of the junction's distortion. */
  const heading = (node: P, end: End): P => {
    const points = oriented(end);
    const far = points.find((p) => dist(node, p) >= stem * 1.6) ?? points[points.length - 1] ?? node;
    const d = dist(node, far) || 1;
    return [(far[0] - node[0]) / d, (far[1] - node[1]) / d];
  };
  const key = (e: End) => `${e.edge}${e.side}`;
  const partner = new Map<string, End>();
  g.nodes.forEach((node, n) => {
    const ends: End[] = g.edges.flatMap((e, edge) => [...(e.a === n ? [{ edge, side: "a" as const }] : []), ...(e.b === n ? [{ edge, side: "b" as const }] : [])]);
    const pairs = ends.flatMap((x, i) => ends.slice(i + 1).map((y) => {
      const u = heading(node, x), v = heading(node, y);
      return { x, y, straight: -(u[0] * v[0] + u[1] * v[1]) };
    })).sort((p, q) => q.straight - p.straight);
    for (const { x, y, straight } of pairs) {
      // At a junction only carry on if the turn is under about 70 degrees.
      if (partner.has(key(x)) || partner.has(key(y)) || (ends.length > 2 && straight < 0.34)) continue;
      partner.set(key(x), y);
      partner.set(key(y), x);
    }
  });

  const done = new Set<number>();
  const out: { points: P[]; closed: boolean }[] = [];
  const follow = (start: End) => {
    const points: P[] = [];
    let end: End | undefined = start;
    const node = (e: End) => g.nodes[e.side === "a" ? g.edges[e.edge]!.a : g.edges[e.edge]!.b]!;
    points.push(node(start));
    while (end && !done.has(end.edge)) {
      done.add(end.edge);
      const far: End = { edge: end.edge, side: end.side === "a" ? "b" : "a" };
      const through = node(far);
      // Cut the bent bit next to junctions and go straight across.
      points.push(...oriented(end).filter((p) => dist(p, node(end!)) > stem * 0.45 && dist(p, through) > stem * 0.45), through);
      end = partner.get(key(far));
    }
    out.push({ points, closed: dist(points[0]!, points[points.length - 1]!) < stem * 0.5 && points.length > 6 });
  };
  g.edges.forEach((_, edge) => {
    for (const side of ["a", "b"] as const) if (!done.has(edge) && !partner.has(key({ edge, side }))) follow({ edge, side });
  });
  g.edges.forEach((_, edge) => !done.has(edge) && follow({ edge, side: "a" }));
  return out;
}

function smoothPath(points: P[], closed: boolean): P[] {
  let out = points;
  for (let pass = 0; pass < 3; pass++)
    out = out.map((p, i) => {
      const n = out.length;
      if (!closed && (i === 0 || i === n - 1)) return p;
      const a = out[(i - 1 + n) % n]!, b = out[(i + 1) % n]!;
      return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4];
    });
  return out;
}

/** Douglas-Peucker: drop points that are within `tolerance` of the line around them. */
function simplify(points: P[], tolerance: number): P[] {
  if (points.length < 3) return points;
  const a = points[0]!, b = points[points.length - 1]!;
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
  let worst = 0, index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i]!;
    const d = len < 1e-6 ? dist(a, p) : Math.abs(dx * (a[1] - p[1]) - dy * (a[0] - p[0])) / len;
    if (d > worst) [worst, index] = [d, i];
  }
  if (worst <= tolerance) return [a, b];
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}

/** Connected blobs of the filled raster, as lists of pixel indexes. */
function components({ w, data }: Raster): number[][] {
  const seen = new Set<number>();
  const out: number[][] = [];
  for (let i = 0; i < data.length; i++) {
    if (!data[i] || seen.has(i)) continue;
    const blob = [i];
    seen.add(i);
    for (let k = 0; k < blob.length; k++)
      for (const o of offsets(w)) {
        const j = blob[k]! + o;
        if (data[j] && !seen.has(j)) {
          seen.add(j);
          blob.push(j);
        }
      }
    out.push(blob);
  }
  return out;
}

const box = (points: P[]) => {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};

/** Writing order and direction, in font units (y up). */
export function order(strokes: { points: P[]; closed: boolean }[], stem: number): P[][] {
  const directed = strokes.map(({ points, closed }) => {
    if (closed) {
      // Loops start at the top and go anticlockwise, as an o is written.
      const ring = points.slice(0, -1);
      const area = ring.reduce((s, p, i) => s + p[0] * ring[(i + 1) % ring.length]![1] - ring[(i + 1) % ring.length]![0] * p[1], 0);
      if (area < 0) ring.reverse();
      const top = ring.reduce((best, p, i) => (p[1] > ring[best]![1] ? i : best), 0);
      return [...ring.slice(top), ...ring.slice(0, top), ring[top]!];
    }
    // Start at the end nearer the top left.
    const score = (p: P) => p[0] - 0.9 * p[1];
    return score(points[0]!) <= score(points[points.length - 1]!) ? points : [...points].reverse();
  });
  // The letter itself is its longest stroke; small strokes wholly above it are accents.
  const body = directed.length ? box(directed.reduce((a, b) => (pathLength(b) > pathLength(a) ? b : a))) : null;
  const info = directed.map((points) => {
    const b = box(points);
    const small = pathLength(points) < stem * 1.6 || (b.y0 > body!.y1 && pathLength(points) < 250);
    const dot = small && directed.length > 1;
    const bar = !dot && b.x1 - b.x0 > 2.5 * (b.y1 - b.y0) && b.x1 - b.x0 < 600;
    return { points, b, rank: dot ? 2 : bar && directed.length > 1 ? 1 : 0 };
  });
  return info
    .sort((p, q) => p.rank - q.rank || (p.rank === 1 ? q.b.y1 - p.b.y1 : p.b.x0 - q.b.x0 || q.b.y1 - p.b.y1))
    .map((s) => s.points);
}

/**
 * Pen paths for one outline. `stem` is the width of the font's pen in font units.
 * Returns strokes in font units, in writing order.
 */
export function traceOutline(path: string, stem: number): P[][] {
  const contours = flatten(path);
  if (!contours.length) return [];
  const scale = 12 / stem;
  const raster = rasterise(contours, scale);
  const { w } = raster;
  const toFont = (p: P): P => [Math.round(raster.x0 + (p[0] + 0.5) / scale), Math.round(raster.y1 - (p[1] + 0.5) / scale)];
  const found: { points: P[]; closed: boolean }[] = [];
  for (const blob of components(raster)) {
    const pixels = blob.map((i): P => [i % w, Math.floor(i / w)]);
    const b = box(pixels);
    const only = new Uint8Array(raster.data.length);
    for (const i of blob) only[i] = 1;
    const g = Math.max(b.x1 - b.x0, b.y1 - b.y0) <= 12 * 1.9 ? { nodes: [], edges: [] } : graph(thin({ ...raster, data: only }), w);
    clean(g, 12);
    const traced = chains(g, 12).filter((s) => s.points.length > 1);
    if (!traced.length) {
      const c = toFont(mean(pixels));
      found.push({ points: [[c[0] - 2, c[1]], [c[0] + 2, c[1]]], closed: false });
      continue;
    }
    for (const s of traced) found.push({ points: simplify(smoothPath(s.points, s.closed), 0.9).map(toFont), closed: s.closed });
  }
  return order(found, stem);
}

/** How well pen paths match an outline: the share of the path on ink, and of the ink near the path. */
export function coverage(path: string, strokes: P[][], stem: number): { inside: number; reached: number } {
  const raster = rasterise(flatten(path), 8 / stem);
  const pen = strokes.flatMap((s) =>
    s.slice(1).flatMap((b, i) => {
      const a = s[i]!;
      const n = Math.ceil(dist(a, b) / (stem / 4)) || 1;
      return Array.from({ length: n + 1 }, (_, k): P => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }),
  );
  const inside = pen.filter(([x, y]) => {
    const col = Math.floor((x - raster.x0) * raster.scale), row = Math.floor((raster.y1 - y) * raster.scale);
    // Within two pixels of ink.
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (raster.data[(row + dy) * raster.w + col + dx]) return true;
    return false;
  }).length;
  let ink = 0, reached = 0;
  for (let i = 0; i < raster.data.length; i++) {
    if (!raster.data[i]) continue;
    ink++;
    const u = raster.x0 + ((i % raster.w) + 0.5) / raster.scale, v = raster.y1 - (Math.floor(i / raster.w) + 0.5) / raster.scale;
    if (pen.some(([x, y]) => Math.abs(x - u) <= stem * 1.1 && Math.hypot(x - u, y - v) <= stem * 1.1)) reached++;
  }
  return { inside: inside / (pen.length || 1), reached: reached / (ink || 1) };
}

/** Width of the pen in a cut, in font units: 0.078 of the body size the cut is meant for. */
export const stemOf = (ratio: number) => 78 / ratio;
