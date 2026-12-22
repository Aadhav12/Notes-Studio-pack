// Marks made on top of another object: the highlighter, and boxes, rings and underlines.
import type { PenId } from "@notes/tokens";
import { NodeHandle, union } from "./build.ts";
import { parseRich } from "./rich.ts";
import { box, line, smooth, swipe, type Point, type Stroke } from "./pen.ts";
import { random } from "./random.ts";
import type { Bounds } from "./model.ts";

export interface MarkOptions {
  /** Mark only these words of a text. */
  words?: string;
  pen?: PenId;
  name?: string;
}

/** The areas to mark, one per line, in the target's own coordinates. */
function regions(target: NodeHandle, words?: string): Bounds[] {
  if (!(target instanceof NodeHandle)) throw new Error("A highlight or ring needs a node to mark");
  const { text, bounds } = target.data;
  if (!text) {
    if (words !== undefined) throw new Error("Only text has words to mark");
    return [bounds];
  }
  const joined = text.lines.map((l) => l.text).join(" ");
  const from = words === undefined ? 0 : joined.toUpperCase().indexOf(parseRich(words).text.toUpperCase());
  if (from < 0 || words === "") throw new Error(`"${words}" is not in this text`);
  const to = words === undefined ? joined.length : from + parseRich(words).text.length;
  const out: Bounds[] = [];
  let start = 0;
  text.lines.forEach((l, row) => {
    const hit = text.glyphs.filter((g) => g.line === row && g.at >= from - start && g.at < to - start);
    if (hit.length) {
      const x = Math.min(...hit.map((g) => g.x));
      out.push({ x, y: l.baseline - text.size * 0.74, w: Math.max(...hit.map((g) => g.x + g.advance)) - x, h: text.size * 0.96 });
    }
    start += l.text.length + 1;
  });
  return out;
}

function mark(target: NodeHandle, name: string, content: string, options: MarkOptions, make: (seed: string) => Stroke[], swiped: boolean): NodeHandle {
  const seed = `${name} ${target.data.id} ${content}`;
  const strokes = make(seed);
  const xs = strokes.flatMap((s) => s.map((p) => p[0])), ys = strokes.flatMap((s) => s.map((p) => p[1]));
  const bounds = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  const node = new NodeHandle({ kind: "path", content: seed, name: options.name ?? name, bounds, strokes, swipe: swiped, color: "ink" }, { pen: options.pen });
  node.target = target;
  return node;
}

export function highlight(target: NodeHandle, options: MarkOptions = {}): NodeHandle {
  const areas = regions(target, options.words);
  return mark(target, "highlight", options.words ?? "", options, (seed) => areas.map((r, i) => swipe(`${seed} ${i}`, r.x - 5, r.y, r.w + 10, r.h)), true);
}

export function around(target: NodeHandle, shape: "box" | "circle" | "underline", options: MarkOptions & { padding?: number } = {}): NodeHandle {
  const areas = regions(target, options.words);
  const pad = options.padding ?? 12;
  const whole = union(areas);
  return mark(target, shape, `${options.words ?? ""} ${pad}`, options, (seed) => {
    const r = random(seed);
    if (shape === "underline") return areas.map((a) => line(r, [a.x - 2, a.y + a.h + pad / 2], [a.x + a.w + 2, a.y + a.h + pad / 2]));
    if (shape === "box") return [box(r, whole.x - pad, whole.y - pad, whole.w + 2 * pad, whole.h + 2 * pad)];
    if (shape !== "circle") throw new Error('around() draws a "box", "circle" or "underline"');
    // An oval drawn in one go, starting at the top left and overshooting a little.
    const cx = whole.x + whole.w / 2, cy = whole.y + whole.h / 2;
    const rx = (whole.w / 2) * 1.18 + pad, ry = (whole.h / 2) * 1.3 + pad;
    const points: Point[] = Array.from({ length: 14 }, (_, i) => {
      const t = -2.4 + (6.8 * i) / 13, q = 1 + r.noise(0.025);
      return [cx + rx * q * Math.cos(t), cy + ry * q * Math.sin(t)];
    });
    return [smooth(points, false, 4)];
  }, false);
}
