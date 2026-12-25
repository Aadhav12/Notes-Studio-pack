import { describe, expect, it } from "vitest";
import { video } from "./helpers.ts";

/** The boxes of the squares, rounded: the pen wobbles by a few units. */
function boxes(body: string) {
  const movie = video(`import { scene, rect, row, column, spacer } from "@notes/studio";
export default scene("t", function* (s) { const sq = () => rect(0, 0, 100, 100); ${body} });`);
  return { movie, squares: Object.values(movie.nodes).filter((n) => n.kind === "path") };
}
/** Where a node's own box lands, following its parents. */
function place(movie: ReturnType<typeof boxes>["movie"], id: string): [number, number, number, number] {
  let node = movie.nodes[id]!;
  let x = node.bounds.x, y = node.bounds.y;
  const { w, h } = node.bounds;
  for (;;) {
    x += node.x;
    y += node.y;
    if (!node.parent) return [x, y, w, h];
    node = movie.nodes[node.parent]!;
  }
}

describe("rows and columns", () => {
  it("keeps the gap between neighbours and puts its top left at `at`", () => {
    const { movie, squares } = boxes(`s.add(row([sq(), sq(), sq()], { at: [200, 300], gap: 50 }));`);
    const [a, b, c] = squares.map((n) => place(movie, n.id));
    expect(a![0]).toBeCloseTo(200);
    expect(b![0] - (a![0] + a![2])).toBeCloseTo(50);
    expect(c![0] - (b![0] + b![2])).toBeCloseTo(50);
  });

  it("makes the space at a spacer exactly its size, not the gap as well", () => {
    const { movie, squares } = boxes(`s.add(column([sq(), spacer(200), sq()], { gap: 50 }));`);
    const [a, b] = squares.map((n) => place(movie, n.id));
    expect(b![1] - (a![1] + a![3])).toBeCloseTo(200);
  });

  it("shares what is left between spacers with no size, also when nested", () => {
    const { movie, squares } = boxes(`s.add(column([row([spacer(), sq(), spacer()], { width: 1000 })], { at: [100, 100] }));`);
    const [x, , w] = place(movie, squares[0]!.id);
    expect(x - 100).toBeCloseTo((1000 - w) / 2);
  });

  it("says what is wrong", () => {
    expect(() => boxes(`s.add(row([sq(), spacer()]));`)).toThrow(/needs the row to have a width/);
    expect(() => boxes(`s.add(row([spacer(10)]));`)).toThrow(/takes a list of objects/);
    expect(boxes(`s.add(row([sq(), sq()], { width: 50 }));`).movie.warnings[0]).toMatch(/longer than its width/);
  });
});
