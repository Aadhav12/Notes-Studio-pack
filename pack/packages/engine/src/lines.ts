// The link between lines of the script and moments of the video (SPEC 4.4, 8).
import type { Entry, Movie } from "./model.ts";

/** The smallest recorded call that spans `line`, or for other lines the nearest one above. */
function locsFor(movie: Movie, line: number): number[] {
  const used = new Set<number>([...movie.marks.map((m) => m.loc), ...movie.entries.flatMap((e) => e.locs)]);
  const recorded = [...used].map((id) => ({ id, ...movie.locs[id]! }));
  const pick = (list: typeof recorded) => {
    if (!list.length) return [];
    // Prefer calls that start on the line, then the outermost of those.
    const starting = list.filter((l) => l.line === line);
    if (starting.length) return starting.map((l) => l.id);
    const smallest = Math.min(...list.map((l) => l.endLine - l.line));
    return list.filter((l) => l.endLine - l.line === smallest).map((l) => l.id);
  };
  const spanning = recorded.filter((l) => l.line <= line && l.endLine >= line);
  if (spanning.length) return pick(spanning);
  const above = recorded.filter((l) => l.endLine < line);
  const nearest = Math.max(...above.map((l) => l.endLine));
  return above.filter((l) => l.endLine === nearest).map((l) => l.id);
}

/** The time to show for a line: when its animation ends (or starts). */
export function momentForLine(movie: Movie, line: number, edge: "start" | "end"): number {
  const locs = new Set(locsFor(movie, line));
  // Above the first call (the imports, say) there is nothing to point at: show the finished picture.
  if (!locs.size) return movie.duration;
  let entries: Entry[] = movie.entries.filter((e) => e.locs.some((l) => locs.has(l)));
  if (!entries.length) {
    // A line that only makes objects shows the first thing that happens to them.
    const made = Object.values(movie.nodes).filter((n) => n.locs.some((l) => locs.has(l)));
    const first = made.map((n) => movie.entries.find((e) => e.node === n.id)).filter((e): e is Entry => !!e);
    if (!first.length) {
      const marks = movie.marks.filter((m) => locs.has(m.loc)).map((m) => m.time);
      return marks.length ? (edge === "end" ? Math.max(...marks) : Math.min(...marks)) : 0;
    }
    entries = first;
  }
  return edge === "end" ? Math.max(...entries.map((e) => e.start + e.duration)) : Math.min(...entries.map((e) => e.start));
}

/** The line to jump to for an object: where the script made it, or the component it is part of. */
export function lineForNode(movie: Movie, id: string): number | null {
  let node: Movie["nodes"][string] | undefined = movie.nodes[id];
  while (node && !node.locs.length) node = node.parent ? movie.nodes[node.parent] : undefined;
  return node ? movie.locs[node.locs[0]!]!.line : null;
}
