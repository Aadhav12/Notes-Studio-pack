// The Notes Kit's text marks: [[colour]], ==highlight==, ~subscript~ and ^superscript^, and $LaTeX$ in a line.
// A backslash writes the next character as it is. A mark without its partner is ordinary text.

export interface Style { ink?: boolean; mark?: boolean; script?: "sub" | "sup"; math?: string }

/** Stands in the shown text for one piece of maths. It has no space in it, so a line never breaks inside. */
export const MATH = "\uFFFC";

const marks: [string, string, Style][] = [
  ["[[", "]]", { ink: true }],
  ["==", "==", { mark: true }],
  ["~", "~", { script: "sub" }],
  ["^", "^", { script: "sup" }],
];

/**
 * Where the maths opened by the $ at `from` closes, or -1. As in Markdown, there is no space just inside
 * either sign and no digit just after, so that "$5 or $10" stays money.
 */
function mathEnd(source: string, from: number): number {
  if (source[from] !== "$" || /[\s$]/.test(source[from + 1] ?? " ")) return -1;
  for (let i = from + 1; i < source.length; i++) {
    if (source[i] === "\\") i++;
    else if (source[i] === "\n") return -1;
    else if (source[i] === "$") return /\s/.test(source[i - 1]!) || /\d/.test(source[i + 1] ?? "") ? -1 : i;
  }
  return -1;
}

/** Where `close` next appears unescaped, or -1. */
function closing(source: string, close: string, from: number): number {
  for (let i = from; i < source.length; i++) {
    const math = mathEnd(source, i);
    if (source[i] === "\\") i++;
    else if (math >= 0) i = math;
    else if (source[i] === "\n") return -1;
    else if (i > from && source.startsWith(close, i)) return i;
  }
  return -1;
}

/** The text to show, and one style for each of its UTF-16 units. */
export function parseRich(source: string): { text: string; styles: Style[] } {
  let text = "";
  const styles: Style[] = [];
  const add = (from: number, to: number, style: Style) => {
    for (let i = from; i < to; i++) {
      if (source[i] === "\\" && i + 1 < to) {
        text += source[++i];
        styles.push(style);
        continue;
      }
      const math = mathEnd(source.slice(0, to), i);
      if (math >= 0) {
        text += MATH;
        styles.push({ ...style, math: source.slice(i + 1, math) });
        i = math;
        continue;
      }
      const found = marks.find(([open]) => source.startsWith(open, i));
      const end = found ? closing(source.slice(0, to), found[1], i + found[0].length) : -1;
      if (found && end >= 0) {
        add(i + found[0].length, end, { ...style, ...found[2] });
        i = end + found[1].length - 1;
      } else {
        text += source[i];
        styles.push(style);
      }
    }
  };
  add(0, source.length, {});
  return { text, styles };
}
