// The only file that knows about ELK. Layout is asynchronous and scripts are not, so a diagram asks for its
// layout, takes a rough one if it is not there yet, and the script is run again once it is.

export interface LayoutNode { id: string; width: number; height: number }
export interface LayoutEdge { from: string; to: string }
export interface Layout { nodes: Record<string, [number, number]>; edges: [number, number][][] }
export type Direction = "right" | "down";

export interface ElkEngine { layout(graph: unknown): Promise<unknown> }

const found = new Map<string, Layout>();
const wanted = new Map<string, [LayoutNode[], LayoutEdge[], Direction]>();

export function layout(nodes: LayoutNode[], edges: LayoutEdge[], direction: Direction): Layout {
  const key = JSON.stringify([nodes, edges, direction]);
  const ready = found.get(key);
  if (ready) return ready;
  wanted.set(key, [nodes, edges, direction]);
  // A row or column, good enough until the real one arrives.
  let at = 0;
  const rough: Record<string, [number, number]> = {};
  for (const n of nodes) {
    rough[n.id] = direction === "right" ? [at, 0] : [0, at];
    at += (direction === "right" ? n.width : n.height) + 80;
  }
  const middle = (id: string): [number, number] => {
    const n = nodes.find((x) => x.id === id)!;
    return [rough[id]![0] + n.width / 2, rough[id]![1] + n.height / 2];
  };
  return { nodes: rough, edges: edges.map((e) => [middle(e.from), middle(e.to)]) };
}

export const layoutsWanted = () => wanted.size > 0;

interface ElkResult {
  children: { id: string; x: number; y: number }[];
  edges: { id: string; sections: { startPoint: { x: number; y: number }; bendPoints?: { x: number; y: number }[]; endPoint: { x: number; y: number } }[] }[];
}

export async function solveLayouts(engine: ElkEngine): Promise<void> {
  for (const [key, [nodes, edges, direction]] of wanted) {
    const result = (await engine.layout({
      id: "root",
      layoutOptions: {
        "elk.algorithm": "layered", "elk.direction": direction.toUpperCase(), "elk.edgeRouting": "ORTHOGONAL",
        "elk.spacing.nodeNode": "70", "elk.layered.spacing.nodeNodeBetweenLayers": "110",
      },
      children: nodes.map((n) => ({ ...n })),
      edges: edges.map((e, i) => ({ id: String(i), sources: [e.from], targets: [e.to] })),
    })) as ElkResult;
    const routes: Layout["edges"] = [];
    for (const e of result.edges) {
      const s = e.sections[0]!;
      routes[Number(e.id)] = [s.startPoint, ...(s.bendPoints ?? []), s.endPoint].map((p) => [p.x, p.y]);
    }
    found.set(key, { nodes: Object.fromEntries(result.children.map((c) => [c.id, [c.x, c.y]])), edges: routes });
  }
  wanted.clear();
}
