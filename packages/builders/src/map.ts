// map(): countries from Natural Earth, projected with d3-geo and drawn with the pen (SPEC 3).
import { geoCentroid, geoEqualEarth, geoInterpolate, geoMercator, geoOrthographic, geoPath, type GeoProjection } from "d3-geo";
import type { NodeHandle, NodeOptions } from "@notes/engine/build.ts";
import { arrow, circle, strokes } from "@notes/engine/studio.ts";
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
  /** Countries to zoom to. The whole world otherwise. */
  focus?: string[];
  /** Countries to shade. */
  highlight?: string[];
  markers?: { at: Place; text?: string }[];
  /** Arrows along the shortest way between places. */
  routes?: { from: Place; to: Place }[];
  projection?: "equal" | "mercator" | "globe";
}
export type WorldMap = Assembled & {
  readonly parts: { land: NodeHandle; shaded: NodeHandle[]; markers: NodeHandle[]; routes: NodeHandle[] };
  /** Where a place is on the drawing, before the map is moved. */
  place(at: Place): Point;
};

const collection = (list: Country[]) => ({
  type: "FeatureCollection" as const,
  features: list.map((c) => ({ type: "Feature" as const, properties: {}, geometry: { type: "MultiPolygon" as const, coordinates: c.polygons } })),
});

/** The outlines as pen strokes, leaving out points too close together to see. */
function outlines(projection: GeoProjection, list: Country[], frame?: [number, number]): Stroke[] {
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
      if (Math.hypot(x - last[0], y - last[1]) >= 2.5) line.push([x, y]);
    },
    closePath: () => { if (line.length) line.push(line[0]!); },
    arc: () => {},
  };
  geoPath(projection, context)(collection(list));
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
  const { width = 1200, height = width * 0.52, focus = [], highlight = [], projection: kind = "equal" } = options;
  const all = read();
  const find = (name: string) => {
    const found = all.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (!found) throw new Error(`The map has no country "${name}". Names are in English, such as "India" or "United States of America".`);
    return found;
  };
  const shaded = highlight.map(find), focused = focus.map(find);
  const view = collection(focused.length ? focused : all);
  let projection: GeoProjection = kind === "mercator" ? geoMercator() : kind === "globe" ? geoOrthographic() : geoEqualEarth();
  if (kind === "globe") {
    const [lon, lat] = geoCentroid(focused.length ? view : collection(shaded.length ? shaded : all));
    projection = projection.rotate([-lon, -lat]);
    projection.fitSize([height, height], { type: "Sphere" });
  } else {
    const pad = focused.length ? Math.min(width, height) * 0.08 : 0;
    // Antarctica takes a fifth of the page and is rarely wanted.
    projection.fitExtent([[pad, pad], [width - pad, height - pad]], focused.length ? view : collection(all.filter((c) => c.name !== "Antarctica")));
    projection.clipExtent([[0, 0], [width, height]]);
  }

  const frame: [number, number] | undefined = kind === "globe" ? undefined : [width, height];
  const land = strokes(outlines(projection, focused.length || kind === "globe" ? all : all.filter((c) => c.name !== "Antarctica"), frame), { name: "land" });
  const sea = kind === "globe" ? [circle([height / 2, height / 2], projection.scale(), { name: "globe" })] : [];
  const fills = shaded.map((c) => strokes(outlines(projection, [c]), { fill: "tint", name: c.name }));

  const at = (place: Place): Point => {
    const p = projection(place);
    if (!p) throw new Error(`${place} cannot be seen in this view. Places are [longitude, latitude].`);
    return p;
  };
  const routes = (options.routes ?? []).map(({ from, to }) => {
    const along = geoInterpolate(from, to);
    return arrow(Array.from({ length: 25 }, (_, i) => at(along(i / 24) as Place)), { name: "route" });
  });
  const markers = (options.markers ?? []).map((m) => {
    const p = at(m.at);
    const dot = circle(p, 7, { fill: "text", name: m.text ?? "marker" });
    return m.text ? [dot, label(m.text, [p[0] + 14, p[1]], 0, 0.5, { size: BODY_SIZE * 0.8, color: "ink" })] : [dot];
  });

  const parts = [...fills, ...sea, land, ...routes, ...markers.flat()];
  const { node, dx, dy } = assemble(parts, options, "map", 3);
  return Object.assign(node, {
    parts: { land, shaded: fills, markers: markers.map((m) => m[0]!), routes },
    place: (place: Place): Point => {
      const p = at(place);
      return [p[0] + dx, p[1] + dy];
    },
  }) as WorldMap;
}
