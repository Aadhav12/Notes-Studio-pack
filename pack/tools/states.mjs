// Shrinks Natural Earth's 1:50m states file (public domain) to what map() needs.
// Usage: node tools/states.mjs <ne_50m_admin_1_states_provinces.geojson>
import { readFileSync, writeFileSync } from "node:fs";
import { geoArea } from "d3-geo";

const source = JSON.parse(readFileSync(process.argv[2], "utf8"));
const round = (ring) => ring.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100])
  .filter((p, i, all) => !i || p[0] !== all[i - 1][0] || p[1] !== all[i - 1][1]);

const states = source.features.flatMap(({ properties: p, geometry: g }) => {
  const name = p.name_en || p.name;
  if (!name || !g) return [];
  const polygons = (g.type === "Polygon" ? [g.coordinates] : g.coordinates)
    .map((polygon) => polygon.map(round).filter((ring) => ring.length > 3))
    .filter((polygon) => polygon.length)
    // d3 reads a ring the other way round as everything outside it.
    .map((polygon) => (geoArea({ type: "Polygon", coordinates: polygon }) > 2 * Math.PI ? polygon.map((r) => [...r].reverse()) : polygon));
  return polygons.length ? [{ country: p.admin, name, also: p.name !== name ? p.name : undefined, polygons }] : [];
});
writeFileSync(new URL("../packages/builders/data/states.json", import.meta.url), JSON.stringify(states));
console.log(states.length, "states");
