// Turns objects picked in a scene into the source of a new component.
import type { Movie, NodeData } from "./model.ts";
import { sceneBounds, type Frame } from "./evaluate.ts";

const round = (v: number) => Math.round(v * 10) / 10;
const quote = JSON.stringify;

/** The top-level object an object belongs to. */
export function topNode(movie: Movie, id: string): string {
  let node = movie.nodes[id]!;
  while (node.parent) node = movie.nodes[node.parent]!;
  return node.id;
}

/**
 * The picked top-level objects as one component. Their text becomes its settings; loops,
 * variables and animations made in the script are not carried over.
 */
export function componentSource(name: string, movie: Movie, frame: Frame, ids: string[]): string {
  const picked = movie.roots.filter((id) => ids.includes(id));
  if (!picked.length) throw new Error("Pick at least one object first");
  const boxes = picked.map((id) => sceneBounds(movie, frame, movie.nodes[id]!));
  const left = Math.min(...boxes.map((b) => b.x)), top = Math.min(...boxes.map((b) => b.y));
  const texts: string[] = [];
  const used = new Set<string>();

  /** Where and how a node sits, as options. Positions come from the frame on screen. */
  const placing = (node: NodeData, dx: number, dy: number): string[] => {
    const s = frame[node.id]!;
    const x = round(s.x - dx), y = round(s.y - dy);
    return [
      ...(x || y ? [`at: [${x}, ${y}]`] : []),
      ...(s.scale !== 1 ? [`scale: ${round(s.scale * 100) / 100}`] : []),
      ...(s.rotation ? [`rotation: ${round(s.rotation)}`] : []),
      ...(node.opacity !== 1 ? [`opacity: ${node.opacity}`] : []),
      ...(node.pen ? [`pen: ${quote(node.pen)}`] : []),
    ];
  };
  const options = (list: string[]) => (list.length ? `, { ${list.join(", ")} }` : "");

  const emit = (node: NodeData, dx: number, dy: number, placed = true): string | null => {
    if (node.hidden) return null;
    const where = placed ? placing(node, dx, dy) : [];
    const children = node.children.map((id) => movie.nodes[id]!);
    if (node.kind === "group") {
      const parts = children.map((c) => emit(c, 0, 0)).filter((p) => p !== null);
      if (!parts.length) return null;
      used.add("group");
      return `group([\n${parts.join(",\n")},\n]${options(where)})`;
    }
    // Highlights and rings travel with what they mark, so the pair becomes a group.
    if (children.length) {
      const base = emit({ ...node, children: [] }, 0, 0, false)!;
      const behind = children.filter((c) => c.swipe), over = children.filter((c) => !c.swipe);
      const parts = [...behind.map((c) => emit(c, 0, 0)!), base, ...over.map((c) => emit(c, 0, 0)!)];
      used.add("group");
      return `group([\n${parts.join(",\n")},\n]${options(where)})`;
    }
    if (node.text) {
      const t = node.text;
      texts.push(t.value);
      used.add("text");
      return `text(props.text${texts.length} ?? ${quote(t.value)}${options([
        ...where, `size: ${round(t.size)}`, `family: ${quote(t.family)}`, `lineHeight: ${round(t.lineHeight * 100) / 100}`,
        ...(t.width !== undefined ? [`width: ${round(t.width)}`] : []), ...(t.align ? [`align: ${quote(t.align)}`] : []),
        `color: ${quote(node.color)}`,
      ])})`;
    }
    used.add("strokes");
    const lines = node.strokes!.map((stroke) => `[${stroke.map(([x, y]) => `[${round(x)},${round(y)}]`).join(",")}]`);
    return `strokes([${lines.join(",")}]${options([...where, ...(node.fill ? [`fill: ${quote(node.fill)}`] : []), ...(node.lineWidth ? [`lineWidth: ${node.lineWidth}`] : []), `color: ${quote(node.color)}`])})`;
  };

  const parts = picked.map((id) => emit(movie.nodes[id]!, left, top)).filter((p) => p !== null);
  if (!parts.length) throw new Error("There is nothing to save in those objects");
  used.add("group");
  const settings = texts.map((_, i) => `text${i + 1}?: string`);
  return `// Saved from a scene in Notes Studio. Its text can be changed with the settings.
import { ${[...used].sort().join(", ")}, type Point } from "@notes/studio";

export function ${name}(props: { ${["at?: Point", ...settings].join("; ")} } = {}) {
  const node = group([
${parts.join(",\n")},
  ], { at: props.at, name: ${quote(name)} });
  return Object.assign(node, {
    enter: (seconds?: number) => node.write(seconds),
    exit: (seconds = 0.5) => node.fadeOut(seconds),
  });
}
`;
}
