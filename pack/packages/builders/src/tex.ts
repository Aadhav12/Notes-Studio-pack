// KaTeX lays the maths out; this reads where it put things (SPEC 3 and 6). Units are ems, y downwards.
import katex from "katex";
import { advance, type MathFontName } from "./mathfonts.ts";

export type Item =
  | { kind: "symbol"; char: string; x: number; y: number; size: number; w: number; font: MathFontName }
  | { kind: "rule"; x: number; y: number; w: number }
  | { kind: "radical"; x: number; top: number; bottom: number; w: number; sign: number };

interface Box {
  text?: string;
  classes?: string[];
  children?: Box[];
  style?: Record<string, string>;
  width?: number;
  italic?: number;
  height?: number;
  depth?: number;
  pathName?: string;
}
interface Set { items: Item[]; w: number }

const FONTS: Record<string, MathFontName> = {
  mathnormal: "Math-Italic", boldsymbol: "Math-BoldItalic", mathbf: "Main-Bold", textbf: "Main-Bold", mathit: "Main-Italic", textit: "Main-Italic",
  amsrm: "AMS-Regular", mathbb: "AMS-Regular", textbb: "AMS-Regular", mathcal: "Caligraphic-Regular", mathfrak: "Fraktur-Regular",
  mathscr: "Script-Regular", mathsf: "SansSerif-Regular", textsf: "SansSerif-Regular", mathtt: "Typewriter-Regular", texttt: "Typewriter-Regular",
  "small-op": "Size1-Regular", "large-op": "Size2-Regular", size1: "Size1-Regular", size2: "Size2-Regular", size3: "Size3-Regular", size4: "Size4-Regular",
};

/** The KaTeX font a symbol is set in, from its own classes or those of the delimiter around it. */
function fontFor(classes: string[], from: string[]): MathFontName {
  const own = classes.find((c) => FONTS[c]);
  if (own) return FONTS[own]!;
  if (from.includes("delimsizing") || from.some((c) => /^delim-size/.test(c))) {
    const at = [...from].reverse().find((c) => /^(delim-)?size[1-4]$/.test(c));
    if (at) return `Size${at.at(-1)}-Regular` as MathFontName;
  }
  return "Main-Regular";
}

const SIZES = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2, 1.44, 1.728, 2.074, 2.488];
const em = (value: string | undefined) => (value ? parseFloat(value) : 0);
const has = (box: Box, name: string) => !!box.classes?.includes(name);

const move = (items: Item[], dx: number, dy: number): Item[] => items.map((i) =>
  i.kind === "radical" ? { ...i, x: i.x + dx, top: i.top + dy, bottom: i.bottom + dy } : { ...i, x: i.x + dx, y: i.y + dy });

const row = (boxes: Box[], size: number, from: string[]): Set => {
  const items: Item[] = [];
  let x = 0;
  for (const child of boxes) {
    const set = place(child, size, from);
    items.push(...move(set.items, x, 0));
    x += set.w;
  }
  return { items, w: x };
};

function place(box: Box, size: number, from: string[]): Set {
  const classes = box.classes ?? [];
  const style = box.style ?? {};
  const left = em(style.marginLeft) * size, right = em(style.marginRight) * size;
  if (box.text !== undefined) {
    // KaTeX joins neighbours such as the digits of 12 into one piece of text, but keeps only the first's width.
    const chars = [...box.text];
    if (chars.length > 1) {
      const font = fontFor(classes, from);
      const items: Item[] = [];
      let x = left;
      for (const char of chars) {
        const w = advance(char, font) * size;
        if (char.trim()) items.push({ kind: "symbol", char, x, y: em(style.top) * size, size, w, font });
        x += w;
      }
      return { items, w: x + (box.italic ?? 0) * size + right };
    }
    const w = ((box.width ?? 0) + (box.italic ?? 0)) * size;
    // The stroke through ≠ is a glyph of no width, laid over what follows.
    const own = box.text === "\uE020" ? 0.778 : (box.width ?? 0);
    const items: Item[] = box.text.trim() && box.text !== "\u200b"
      ? [{ kind: "symbol", char: box.text, x: left, y: em(style.top) * size, size, w: own * size, font: fontFor(classes, from) }]
      : [];
    return { items, w: left + w + right };
  }
  // Arrows over vectors are the one stretchy mark drawn so far.
  if (box.pathName) {
    if (box.pathName !== "vec") throw new Error("eq() cannot draw that stretchy mark yet");
    // A small arrow, raised to sit over the letter as KaTeX's does.
    return { items: [{ kind: "symbol", char: "\u2192", x: 0, y: -0.42 * size, size: 0.47 * size, w: 0.47 * size, font: "Main-Regular" }], w: 0.47 * size };
  }
  if (classes.includes("rlap")) return { items: row(box.children ?? [], size, [...from, ...classes]).items, w: 0 };
  if (classes.includes("strut") || classes.includes("pstrut")) return { items: [], w: 0 };
  if (classes.includes("nulldelimiter")) return { items: [], w: 0.12 * size };

  // \scriptstyle and friends change the size of everything inside.
  const sizing = classes.includes("sizing") || classes.includes("fontsize-ensurer");
  if (sizing) {
    const now = classes.find((c) => /^reset-size\d+$/.test(c)), next = classes.find((c) => /^size\d+$/.test(c));
    if (now && next) size *= SIZES[Number(next.slice(4)) - 1]! / SIZES[Number(now.slice(10)) - 1]!;
  }

  if (classes.includes("vlist-t")) return stack(box, size, from);

  const set = row(box.children ?? [], size, [...from, ...classes]);
  const pad = em(style.paddingLeft) * size;
  return { items: move(set.items, left + pad, em(style.top) * size), w: left + pad + set.w + right };
}

/** Things set one above another: fractions, scripts, limits and roots. */
function stack(box: Box, size: number, from: string[]): Set {
  const list = box.children![0]!.children![0]!.children ?? [];
  const parts = list.map((child) => {
    const inner = (child.children ?? []).filter((c) => !has(c, "pstrut"));
    const pstrut = em(child.children?.[0]?.style?.height) * size;
    const y = em(child.style?.top) * size + pstrut;
    const rule = inner.find((c) => has(c, "frac-line") || has(c, "overline-line") || has(c, "underline-line"));
    const tail = inner.find((c) => has(c, "hide-tail"));
    const set = rule || tail ? { items: [], w: 0 } : row(inner, size, from);
    const left = em(child.style?.marginLeft) * size, right = em(child.style?.marginRight) * size;
    return { y, set, rule, tail, left, w: left + em(child.style?.paddingLeft) * size + set.w + right, pad: em(child.style?.paddingLeft) * size };
  });
  const w = Math.max(0, ...parts.map((p) => p.w));
  const centred = from.some((c) => c === "mfrac" || c === "op-limits" || c === "accent") && !from.includes("msupsub");
  const drawn = parts.map((p) => {
    if (p.rule) return { y: p.y, items: [{ kind: "rule", x: 0, y: p.y, w } as Item] };
    if (p.tail) return { y: -Infinity, items: [{ kind: "radical", x: 0, top: p.y - em(p.tail.style?.height) * size, bottom: p.y, w, sign: 0.833 * size } as Item] };
    return { y: p.y, items: move(p.set.items, p.left + p.pad + (centred ? (w - p.w) / 2 : 0), p.y) };
  });
  // Writing order: numerator, bar, denominator; root sign, then what is under it; an operator, then its limits.
  if (from.includes("mfrac")) drawn.sort((a, b) => a.y - b.y);
  if (from.includes("sqrt")) drawn.sort((a, b) => Number(b.y === -Infinity) - Number(a.y === -Infinity));
  if (from.includes("op-limits")) drawn.sort((a, b) => Math.abs(a.y) - Math.abs(b.y));
  return { items: drawn.flatMap((d) => d.items), w };
}

export function layoutTex(tex: string, inLine = false): { items: Item[]; width: number } {
  const render = (katex as unknown as { __renderToHTMLTree(tex: string, options: object): Box }).__renderToHTMLTree;
  let tree: Box;
  try {
    tree = render(tex, { displayMode: !inLine, throwOnError: true, strict: false });
  } catch (error) {
    throw new Error(`${inLine ? "text()" : "eq()"} could not read that LaTeX: ${error instanceof Error ? error.message.replace("KaTeX parse error: ", "") : error}`);
  }
  const set = place(tree, 1, []);
  return { items: set.items, width: set.w };
}
