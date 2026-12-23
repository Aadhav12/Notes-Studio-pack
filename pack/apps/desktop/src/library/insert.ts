// Writing a library component into a script, where the cursor is.
import { fill } from "./builders.ts";

export interface Insertion {
  name: string;
  from: string;
  example: string;
  then?: string;
  /** Other names the lines use from the same module. */
  also?: string[];
  /** The statements to add, for things that are not a component with settings. */
  lines?: string[];
  /** How much room it takes, when known. */
  size?: { w: number; h: number };
  /** Where its top left is from the point `at` sets, when they differ. */
  offset?: [number, number];
  /** Where to put it; the top left of the page otherwise. */
  at?: [number, number];
}

interface Box { x: number; y: number; w: number; h: number }

/**
 * The first place, reading down then across, where something this big covers nothing.
 * On a full page, the place where it covers least.
 */
export function freeSpot(taken: Box[], size: { w: number; h: number }): [number, number] {
  const gap = 30;
  const covered = (x: number, y: number) => taken.reduce((sum, b) => sum
    + Math.max(0, Math.min(x + size.w + gap, b.x + b.w) - Math.max(x - gap, b.x))
    * Math.max(0, Math.min(y + size.h + gap, b.y + b.h) - Math.max(y - gap, b.y)), 0);
  let best: [number, number] = [160, 100], least = Infinity;
  for (let x = 160; x === 160 || x + size.w <= 1840; x += 40) {
    for (let y = 100; y === 100 || y + size.h <= 1020; y += 20) {
      const over = covered(x, y);
      if (over === 0) return [x, y];
      if (over < least) [best, least] = [[x, y], over];
    }
  }
  return best;
}

const code = (line: string) => line.replace(/(["'`])(?:\\.|(?!\1).)*\1|\/\/.*$/g, "");
const change = (line: string) => [...code(line)].reduce((d, c) => d + ("([{".includes(c) ? 1 : ")]}".includes(c) ? -1 : 0), 0);

/** The script with the component added after the statement on `line` (from 1), and the new cursor line. */
export function insertComponent(source: string, line: number, item: Insertion): { source: string; line: number } {
  const lines = source.split("\n");

  const start = lines.findIndex((l) => /export\s+default\s+scene\s*\(/.test(l));
  if (start < 0) throw new Error('The script has no "export default scene(...)" to add to');
  const stage = /function\s*\*\s*\w*\s*\(\s*(\w+)/.exec(lines.slice(start).join("\n"))?.[1] ?? "s";
  let depth = 0, body = 0, end = lines.length;
  const after: number[] = [];
  for (let i = start; i < lines.length; i++) {
    depth += change(lines[i]!);
    after[i] = depth;
    if (!body && /function\s*\*/.test(lines[i]!)) body = depth;
    if (body && depth < body) {
      end = i;
      break;
    }
  }
  // Inside the scene: after the statement the cursor is in. Anywhere else: at the end of the scene.
  let at = end;
  if (line - 1 >= start && line - 1 < end) {
    let i = line - 1;
    while (i < end - 1 && after[i]! > body) i++;
    at = i + 1;
  }

  let n = 1;
  while (new RegExp(`\\b${item.name}${n}\\b`).test(source)) n++;
  const id = `${item.name}${n}`;
  const spot = `at: [${(item.at ?? [160, 160]).join(", ")}]`;
  const props = item.example === "{}" ? `{ ${spot} }` : item.example.replace(/\s*\}$/, `, ${spot} }`);
  const added = item.lines
    ? fill(item.lines, id, stage, item.at ?? [160, 160]).map((l) => `  ${l}`)
    : [`  const ${id} = ${stage}.add(${item.name}(${props}));`, `  yield* ${id}.enter();`, ...(item.then ? [`  yield* ${id}.${item.then}();`] : [])];
  lines.splice(at, 0, ...added);
  let cursor = at + added.length;

  const needed = [item.name, ...(item.also ?? [])];
  const names = new RegExp(`^(import\\s*\\{)([^}]*)(\\}\\s*from\\s*["']${item.from.replace(/[./]/g, "\\$&")}["'].*)$`);
  const existing = lines.findIndex((l) => names.test(l));
  if (existing >= 0) {
    const [, open, list, close] = names.exec(lines[existing]!)!;
    const imported = list!.split(",").map((s) => s.trim()).filter(Boolean);
    const missing = needed.filter((n) => !imported.includes(n));
    if (missing.length) lines[existing] = `${open} ${[...imported, ...missing].join(", ")} ${close}`;
  } else {
    const last = lines.reduce((found, l, i) => (/^import\b/.test(l) ? i : found), -1);
    lines.splice(last + 1, 0, `import { ${needed.join(", ")} } from "${item.from}";`);
    cursor++;
  }
  return { source: lines.join("\n"), line: cursor };
}
