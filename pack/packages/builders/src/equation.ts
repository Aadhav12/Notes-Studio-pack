// eq(latex): each symbol is its own object, typeset as LaTeX and revealed in reading order.
import { adopt, setInlineMath, type Animation, type NodeHandle, type NodeOptions } from "@notes/engine/build.ts";
import { all, group, sequence, strokes } from "@notes/engine/studio.ts";
import { BODY_SIZE } from "@notes/engine/model.ts";
import type { Point, Stroke } from "@notes/engine/pen.ts";
import { layoutTex, type Item } from "./tex.ts";
import { glyph, type MathFontName } from "./mathfonts.ts";

export interface EquationOptions extends NodeOptions {
  /** The size of the lettering, as for text. */
  size?: number;
}

export type Equation = NodeHandle & {
  /** One object for each symbol, bar and root sign, in writing order. */
  readonly parts: { symbols: NodeHandle[] };
  enter(seconds?: number): Animation;
  exit(seconds?: number): Animation;
  /** Turns into another equation: symbols that stay slide to their new places. */
  morph(tex: string, seconds?: number): Animation;
};

const box = (x: number, y: number, w: number, h: number): Stroke => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];

/** The outlines of one laid-out item, in scene units. */
function draw(item: Item, unit: number): { key: string; lines: Stroke[] } {
  if (item.kind === "rule") {
    const thick = Math.max(1.6, unit * 0.04);
    return { key: "bar", lines: [box(item.x * unit, item.y * unit - thick / 2, item.w * unit, thick)] };
  }
  if (item.kind === "radical") {
    // The surd from the maths fonts, stretched to the height of what it covers, with the bar over it.
    const x = item.x * unit, top = item.top * unit, bottom = item.bottom * unit, sign = item.sign * unit;
    const tall = (item.bottom - item.top) / (item.sign / 0.833);
    const font: MathFontName = tall < 1.3 ? "Main-Regular" : tall < 1.9 ? "Size1-Regular" : tall < 2.5 ? "Size2-Regular" : tall < 3.1 ? "Size3-Regular" : "Size4-Regular";
    const surd = glyph("√", font)!;
    const xs = surd.flat().map((p) => p[0]), ys = surd.flat().map((p) => p[1]);
    const low = Math.min(...ys), high = Math.max(...ys), left = Math.min(...xs), wide = Math.max(...xs) - left;
    const thick = Math.max(1.6, unit * 0.04);
    const lines = surd.map((l) => l.map(([px, py]): Point => [x + ((px - left) / wide) * sign, bottom - ((py - low) / (high - low)) * (bottom - top)]));
    return { key: "root", lines: [...lines, box(x + sign - 1, top, item.w * unit - sign + 1, thick)] };
  }
  const size = item.size * unit, x0 = item.x * unit, base = item.y * unit;
  const lines = glyph(item.char, item.font);
  if (!lines) throw new Error(`eq() has no glyph for "${item.char}"`);
  return { key: item.char, lines: lines.map((l) => l.map(([x, y]): Point => [x0 + x * size, base - y * size])) };
}

interface Drawn { key: string; lines: Stroke[] }

/** Symbols as drawn, moved so that the equation's top left is at the origin. */
function symbols(tex: string, size: number): Drawn[] {
  const unit = size * 1.2;
  const all = layoutTex(tex).items.map((i) => draw(i, unit));
  if (!all.length) throw new Error("eq() was given nothing to write");
  const points = all.flatMap((d) => d.lines.flat());
  const left = Math.min(...points.map((p) => p[0])), top = Math.min(...points.map((p) => p[1]));
  return all.map((d) => ({ key: d.key, lines: d.lines.map((l) => l.map(([x, y]): Point => [x - left, y - top])) }));
}

// $...$ inside text() is set the same way as eq(), on the text's baseline.
setInlineMath((tex, size) => {
  const unit = size * 1.2;
  const { items, width } = layoutTex(tex, true);
  return { width: width * unit, symbols: items.map((i) => draw(i, unit).lines) };
});

function make(d: Drawn): NodeHandle {
  const node = strokes(d.lines, { name: d.key });
  node.data.solid = true;
  return node;
}
const start = (d: Drawn): Point => [Math.min(...d.lines.flat().map((p) => p[0])), Math.min(...d.lines.flat().map((p) => p[1]))];

export function eq(tex: string, options: EquationOptions = {}): Equation {
  const size = options.size ?? BODY_SIZE * 1.4;
  const first = symbols(tex, size);
  const nodes = first.map(make);
  const node = group(nodes, { ...options, name: options.name ?? "equation" }) as Equation;
  // What is showing now, and where each symbol currently stands.
  let shown = first.map((d, i) => ({ key: d.key, node: nodes[i]!, at: start(d) }));

  return Object.assign(node, {
    parts: { symbols: nodes },
    enter: (seconds?: number) => node.write(seconds),
    exit: (seconds = 0.5) => node.fadeOut(seconds),
    morph: (next: string, seconds = 1) => {
      const target = symbols(next, size);
      const free = new Set(shown);
      const moves: Animation[] = [], added: NodeHandle[] = [];
      const after = target.map((d) => {
        const to = start(d);
        // The nearest symbol of the same kind slides over.
        let best: (typeof shown)[number] | null = null;
        for (const s of free) if (s.key === d.key && (!best || Math.hypot(s.at[0] - to[0], s.at[1] - to[1]) < Math.hypot(best.at[0] - to[0], best.at[1] - to[1]))) best = s;
        if (best) {
          free.delete(best);
          const shape = start({ key: best.key, lines: (best.node.data.strokes ?? []) });
          moves.push(best.node.moveTo([to[0] - shape[0], to[1] - shape[1]], seconds));
          return { ...best, at: to };
        }
        const made = make(d);
        made.data.hidden = true;
        adopt(node, made);
        added.push(made);
        return { key: d.key, node: made, at: to };
      });
      const gone = [...free].map((s) => s.node.fadeOut(seconds * 0.5));
      shown = after;
      node.parts.symbols.push(...added);
      return sequence(all(...moves, ...gone), ...added.map((a) => a.write()));
    },
  });
}
