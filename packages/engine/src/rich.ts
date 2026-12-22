// The Notes Kit's text marks: [[colour]], ==highlight==, ~subscript~ and ^superscript^.
// A backslash writes the next character as it is. A mark without its partner is ordinary text.

export interface Style { ink?: boolean; mark?: boolean; script?: "sub" | "sup" }

const marks: [string, string, Style][] = [
  ["[[", "]]", { ink: true }],
  ["==", "==", { mark: true }],
  ["~", "~", { script: "sub" }],
  ["^", "^", { script: "sup" }],
];

/** Where `close` next appears unescaped, or -1. */
function closing(source: string, close: string, from: number): number {
  for (let i = from; i < source.length; i++) {
    if (source[i] === "\\") i++;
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
