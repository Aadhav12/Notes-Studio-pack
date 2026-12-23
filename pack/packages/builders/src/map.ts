// map(): countries from Natural Earth, projected with d3-geo and drawn with the pen (SPEC 3).
import { geoArea, geoCentroid, geoDistance, geoEqualEarth, geoGraticule10, geoInterpolate, geoMercator, geoOrthographic, geoPath, type GeoProjection } from "d3-geo";
import type { NodeHandle, NodeOptions } from "@notes/engine/build.ts";
import { arrow, circle, rect, strokes } from "@notes/engine/studio.ts";
import { BODY_SIZE } from "@notes/engine/model.ts";
import type { Point, Stroke } from "@notes/engine/pen.ts";
import { assemble, label, type Assembled } from "./assemble.ts";

type Ring = [number, number][];
interface Country { name: string; polygons: Ring[][] }
/** The shape of the world-atlas files. */
export interface Atlas {
  transform: { scale: number[]; translate: number[] };
  arcs: number[][][];
  objects: { countries: { geometries: { type: string; arcs?: unknown; properties: { name: string } }[] } };
}

export interface State { country: string; name: string; also?: string; polygons: Ring[][] }
let states: State[] = [];
export const setStateData = (data: State[]) => (states = data);

let atlas: Atlas | null = null;
let countries: Country[] | null = null;
export const setMapData = (data: Atlas) => {
  atlas = data;
  countries = null;
};

function read(): Country[] {
  if (countries) return countries;
  if (!atlas) throw new Error("The map data is not loaded");
  const { scale: [sx, sy], translate: [tx, ty] } = atlas.transform;
  const arcs = atlas.arcs.map((arc) => {
    let x = 0, y = 0;
    return arc.map(([dx, dy]): [number, number] => [(x += dx!) * sx! + tx!, (y += dy!) * sy! + ty!]);
  });
  const ring = (parts: number[]): Ring => parts.flatMap((i, n) => (i < 0 ? [...arcs[~i]!].reverse() : arcs[i]!).slice(n ? 1 : 0));
  return (countries = atlas.objects.countries.geometries.flatMap((g) => {
    const list = g.type === "Polygon" ? [g.arcs as number[][]] : g.type === "MultiPolygon" ? (g.arcs as number[][][]) : [];
    return list.length ? [{ name: g.properties.name, polygons: list.map((p) => p.map(ring)) }] : [];
  }));
}

export type Place = [longitude: number, latitude: number];
export interface MapOptions extends NodeOptions {
  width?: number;
  height?: number;
  /** Countries or states to zoom to. The whole world otherwise. */
  focus?: string[];
  /** Countries or states to shade. */
  highlight?: string[];
  /** Countries to draw the states of. */
  states?: string | string[];
  /** Write the names of what is shaded, or of every state drawn. */
  names?: boolean | "all";
  /** Lines of longitude and latitude. */
  graticule?: boolean;
  /** How thick the map's lines are: 1 is the pen's width. */
  lineWidth?: number;
  /** A patch of the paper's colour behind each name and marker label, so that lines do not cross it. */
  labelBackground?: boolean;
  markers?: { at: Place; text?: string }[];
  /** Arrows along the shortest way between places. */
  routes?: { from: Place; to: Place }[];
  projection?: "equal" | "mercator" | "globe";
}
export type WorldMap = Assembled & {
  readonly parts: { land: NodeHandle; states: NodeHandle | null; shaded: NodeHandle[]; markers: NodeHandle[]; routes: NodeHandle[] };
  /** Where a place is on the drawing, before the map is moved. */
  place(at: Place): Point;
};

const collection = (list: Country[]) => ({
  type: "FeatureCollection" as const,
  features: list.map((c) => ({ type: "Feature" as const, properties: {}, geometry: { type: "MultiPolygon" as const, coordinates: c.polygons } })),
});

/** A country without its far-off parts, such as Alaska, which would otherwise shrink the view of the rest. */
function mainland(c: Country): Country {
  const piece = (coordinates: Ring[]) => ({ type: "Polygon" as const, coordinates });
  const largest = c.polygons.reduce((a, b) => (geoArea(piece(b)) > geoArea(piece(a)) ? b : a));
  const middle = geoCentroid(piece(largest));
  return { name: c.name, polygons: c.polygons.filter((p) => geoDistance(middle, geoCentroid(piece(p))) < (35 * Math.PI) / 180) };
}

/** The outlines as pen strokes, leaving out points too close together to see. */
function outlines(projection: GeoProjection, shape: object, frame?: [number, number]): Stroke[] {
  const out: Stroke[] = [];
  let line: Stroke = [];
  const end = () => {
    const xs = line.map((p) => p[0]), ys = line.map((p) => p[1]);
    // Islands smaller than a dot are left out.
    if (line.length > 2 && Math.max(...xs) - Math.min(...xs) + Math.max(...ys) - Math.min(...ys) > 6) out.push(line);
    line = [];
  };
  const context = {
    beginPath: () => {},
    moveTo: (x: number, y: number) => { end(); line = [[x, y]]; },
    lineTo: (x: number, y: number) => {
      const last = line.at(-1)!;
      // Points on the edge the map was cut at are all kept, so that uncut() can tell.
      const edge = frame && [x, frame[0] - x, y, frame[1] - y].some((d) => Math.abs(d) < 0.5);
      if (edge || Math.hypot(x - last[0], y - last[1]) >= 2.5) line.push([x, y]);
    },
    closePath: () => { if (line.length) line.push(line[0]!); },
    arc: () => {},
  };
  geoPath(projection, context)(shape as Parameters<ReturnType<typeof geoPath>>[0]);
  end();
  return frame ? out.flatMap((l) => uncut(l, frame)) : out;
}

/** Breaks a line where it only follows the edge the map was cut at. */
function uncut(line: Stroke, [width, height]: [number, number]): Stroke[] {
  const near = (a: number, b: number) => Math.abs(a - b) < 0.5;
  const along = (a: Point, b: Point) =>
    [0, width].some((x) => near(a[0], x) && near(b[0], x)) || [0, height].some((y) => near(a[1], y) && near(b[1], y));
  const out: Stroke[] = [[line[0]!]];
  for (let i = 1; i < line.length; i++) {
    if (along(line[i - 1]!, line[i]!)) out.push([line[i]!]);
    else out.at(-1)!.push(line[i]!);
  }
  return out.filter((l) => l.length > 1);
}

export function map(options: MapOptions = {}): WorldMap {
  const { width = 1200, height = width * 0.52, focus = [], highlight = [], projection: kind = "equal", names = false, lineWidth = 0.5 } = options;
  if (!(lineWidth > 0 && lineWidth <= 3)) throw new Error("A map's lineWidth is above 0 and at most 3");
  /** A label, with its patch of paper in front of the lines and behind the letters. */
  const backed = (node: NodeHandle): NodeHandle[] => {
    if (!options.labelBackground) return [node];
    const { x, y } = node.data, pad = 5;
    const patch = rect(x - pad, y, node.width + pad * 2, node.height, { fill: "paper", color: "paper", name: "label background" });
    return [patch, node];
  };
  const all = read();
  const same = (a: string, b: string | undefined) => a.toLowerCase() === b?.toLowerCase();
  const country = (name: string) => all.find((c) => same(name, c.name));
  const known = [...new Set(states.map((x) => x.country))];
  const divided = [options.states ?? []].flat().map((name) => {
    const found = known.find((k) => same(name, k));
    if (!found) throw new Error(`The map has no states for "${name}". It has them for ${known.join(", ")}.`);
    return found;
  });
  /** A country, or a state. A state of a country being divided wins: Georgia is both. */
  const find = (name: string): Country & { of?: string } => {
    const state = (x: State) => same(name, x.name) || same(name, x.also);
    const own = states.find((x) => state(x) && divided.includes(x.country));
    const found = own ?? country(name) ?? states.find(state);
    if (!found) throw new Error(`The map has no country or state "${name}". Names are in English, such as "India", "Kerala" or "United States of America".`);
    const part = found as Partial<State> & Country;
    return { name: part.name, polygons: part.polygons, of: part.country };
  };
  const shaded = highlight.map(find);
  const focused = focus.length ? focus.map(find) : divided.map(find);
  // Shading or zooming to a state shows its neighbours' borders too.
  for (const c of [...shaded, ...focused]) if (c.of && !divided.includes(c.of)) divided.push(c.of);
  const shown = states.filter((x) => divided.includes(x.country));

  const view = collection(focused.length ? focused.map(mainland) : all);
  let projection: GeoProjection = kind === "mercator" ? geoMercator() : kind === "globe" ? geoOrthographic() : geoEqualEarth();
  if (kind === "globe") {
    const [lon, lat] = geoCentroid(focused.length ? view : collection(shaded.length ? shaded : all));
    projection = projection.rotate([-lon, -lat]);
    projection.fitSize([height, height], { type: "Sphere" });
  } else {
    const pad = focused.length ? Math.min(width, height) * 0.08 : 0;
    // Turned to face what is shown, so that nothing is split across the two edges.
    if (focused.length) projection.rotate([-geoCentroid(view)[0], 0]);
    // Antarctica takes a fifth of the page and is rarely wanted.
    projection.fitExtent([[pad, pad], [width - pad, height - pad]], focused.length ? view : collection(all.filter((c) => c.name !== "Antarctica")));
    projection.clipExtent([[0, 0], [width, height]]);
  }

  const frame: [number, number] | undefined = kind === "globe" ? undefined : [width, height];
  const land = strokes(outlines(projection, collection(focused.length || kind === "globe" ? all : all.filter((c) => c.name !== "Antarctica")), frame), { name: "land" });
  const inner = outlines(projection, collection(shown), frame);
  const borders = inner.length ? strokes(inner, { name: "state borders", color: "quiet" }) : null;
  const grid = options.graticule ? [strokes(outlines(projection, geoGraticule10(), frame), { name: "graticule", color: "rule" })] : [];
  const sea = kind === "globe" ? [circle([height / 2, height / 2], projection.scale(), { name: "globe" })] : [];
  const fills = shaded.map((c) => strokes(outlines(projection, collection([c])), { fill: "tint", name: c.name }));

  const at = (place: Place): Point => {
    const p = projection(place);
    if (!p) throw new Error(`${place} cannot be seen in this view. Places are [longitude, latitude].`);
    return p;
  };

  // Each name sits in the middle of the largest piece; in "all", only where there is room.
  const measure = geoPath(projection);
  const named = names === "all" ? [...shown.map((x) => ({ name: x.name, polygons: x.polygons })), ...shaded.filter((c) => !c.of)] : names ? shaded : [];
  const captions = named.flatMap((c) => {
    const pieces = c.polygons.map((coordinates) => ({ type: "Polygon" as const, coordinates }));
    const largest = pieces.reduce((a, b) => (measure.area(b) > measure.area(a) ? b : a));
    const p = projection(geoCentroid(largest));
    if (!p || p[0] < 0 || p[1] < 0 || p[0] > width || p[1] > height) return [];
    const node = label(c.name, p, 0.5, 0.5, { size: BODY_SIZE * 0.55, color: "ink" });
    const [[x0, y0], [x1, y1]] = measure.bounds(largest);
    const fits = node.width < (x1 - x0) * 0.9 && node.height < (y1 - y0) * 0.9;
    return names === "all" && !fits && !highlight.some((h) => same(h, c.name)) ? [] : backed(node);
  });

  const routes = (options.routes ?? []).map(({ from, to }) => {
    const along = geoInterpolate(from, to);
    return arrow(Array.from({ length: 25 }, (_, i) => at(along(i / 24) as Place)), { name: "route" });
  });
  const markers = (options.markers ?? []).map((m) => {
    const p = at(m.at);
    const dot = circle(p, 7, { fill: "text", name: m.text ?? "marker" });
    return m.text ? [dot, ...backed(label(m.text, [p[0] + 14, p[1]], 0, 0.5, { size: BODY_SIZE * 0.8, color: "ink" }))] : [dot];
  });

  for (const line of [...fills, ...grid, ...sea, ...(borders ? [borders] : []), land, ...routes]) line.data.lineWidth = lineWidth;
  // Every label goes on top, so that no dot or route crosses its patch.
  const dots = markers.map((m) => m[0]!), words = markers.flatMap((m) => m.slice(1));
  const parts = [...fills, ...grid, ...sea, ...(borders ? [borders] : []), land, ...routes, ...dots, ...captions, ...words];
  const { node, dx, dy } = assemble(parts, options, "map", 3);
  return Object.assign(node, {
    parts: { land, states: borders, shaded: fills, markers: dots, routes },
    place: (place: Place): Point => {
      const p = at(place);
      return [p[0] + dx, p[1] + dy];
    },
  }) as WorldMap;
}
