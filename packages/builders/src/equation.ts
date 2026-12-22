// eq(latex): each symbol is its own pen object, written in reading order.
import { adopt, build, type Animation, type NodeHandle, type NodeOptions } from "@notes/engine/build.ts";
import { all, group, sequence, strokes } from "@notes/engine/studio.ts";
import { BODY_SIZE } from "@notes/engine/model.ts";
import { pickCut } from "@notes/strokefont/cuts.ts";
import { smooth, type Point, type Stroke } from "@notes/engine/pen.ts";
import { random } from "@notes/engine/random.ts";
import { layoutTex, type Item } from "./tex.ts";
import { signs, tall } from "./symbols.ts";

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

const ALIASES: Record<string, string> = { "-": "−", "∼": "≈", "·": "⋅", "∙": "⋅", "|": "∣", "ϵ": "ε", "∏": "∏", "⁡": "" };

const read = (spec: string, at: (x: number, y: number) => Point): Stroke[] => spec.split(";").map((part) => {
  const curved = part.trim().startsWith("~");
  const points = part.trim().replace("~", "").split(/\s+/).map((pair) => {
    const [x, y] = pair.split(",").map(Number);
    return at(x!, y!);
  });
  return curved ? smooth(points, false, 4) : points;
});

/** The pen lines of one laid-out item, in scene units. */
function draw(item: Item, unit: number): { key: string; lines: Stroke[] } {
  const r = random(`${item.kind} ${item.kind === "symbol" ? item.char : ""} ${item.x}`);
  const wobble = () => r.noise(unit * 0.008);
  if (item.kind === "rule") {
    const y = item.y * unit, x = item.x * unit, w = item.w * unit;
    return { key: "bar", lines: [smooth([[x, y + wobble()], [x + w / 2, y + wobble() * 2], [x + w, y + wobble()]])] };
  }
  if (item.kind === "radical") {
    const x = item.x * unit, top = item.top * unit + unit * 0.04, bottom = item.bottom * unit, sign = item.sign * unit;
    return { key: "root", lines: [[[x + sign * 0.1, bottom - (bottom - top) * 0.4], [x + sign * 0.32, bottom - (bottom - top) * 0.45], [x + sign * 0.55, bottom], [x + sign * 0.9, top + wobble()], [x + item.w * unit, top + wobble()]]] };
  }
  const char = ALIASES[item.char] ?? item.char;
  const size = item.size * unit, x0 = item.x * unit, base = item.y * unit, w = item.w * unit;
  if (item.big && tall[char]) {
    const top = base - item.height * unit, high = (item.height + item.depth) * unit;
    return { key: char, lines: read(tall[char]!, (x, y) => [x0 + x * w + wobble(), top + (1 - y) * high + wobble()]) };
  }
  if (signs[char]) return { key: char, lines: read(signs[char]!, (x, y) => [x0 + x * w + wobble(), base - y * size + wobble()]) };

  const font = build().fonts.get("hand", pickCut("hand", size, BODY_SIZE));
  // Scale the hand's capitals to the height KaTeX set its own.
  const cap = Math.max(...font.strokes(font.shape("H").glyphs[0]!.id)!.flatMap((s) => s.points.map((p) => p[1])));
  const scale = (size * 0.68) / cap;
  const glyph = font.shape(char).glyphs[0];
  const found = glyph && glyph.id ? font.strokes(glyph.id) : null;
  if (found?.length) {
    const advance = glyph!.advance * scale;
    const squeeze = w && advance > w * 1.15 ? (w * 1.15) / advance : 1;
    const left = x0 + (w - advance * squeeze) / 2;
    return { key: char, lines: found.map((s) => s.points.map(([px, py]): Point => [left + px * scale * squeeze, base - py * scale])) };
  }
  if (tall[char]) return { key: char, lines: read(tall[char]!, (x, y) => [x0 + x * w, base + item.depth * unit - y * (item.height + item.depth) * unit]) };
  throw new Error(`eq() cannot write "${item.char}" by hand yet`);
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

const make = (d: Drawn) => strokes(d.lines, { name: d.key });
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
