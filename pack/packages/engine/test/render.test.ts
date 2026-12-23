import { describe, expect, it } from "vitest";
import { CanvasRenderer, penWidth, stateAt } from "../src/index.ts";
import { fonts, video } from "./helpers.ts";

/** A stand-in canvas that records how wide each line comes out on screen. */
function recorder() {
  let scale = 1;
  const saved: number[] = [], widths: number[] = [];
  const ctx = {
    canvas: { width: 1920, height: 1080 }, lineWidth: 1, globalAlpha: 1,
    save: () => saved.push(scale),
    restore: () => (scale = saved.pop()!),
    setTransform: (a: number) => (scale = a),
    scale: (x: number) => (scale *= Math.abs(x)),
    stroke() { widths.push(this.lineWidth * scale); },
    translate() {}, rotate() {}, clearRect() {}, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, fill() {}, closePath() {}, rect() {}, clip() {},
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, widths };
}

describe("one pen (SPEC 1.5)", () => {
  it("keeps the same width when objects are scaled, in groups too", () => {
    const movie = video(`import { scene, rect, group } from "@notes/studio";
export default scene("x", function* (s) {
  s.add(group([rect(0, 0, 100, 100, { scale: 2 })], { scale: 3 }));
  s.add(rect(300, 0, 100, 100, { scale: 0.5 }));
});`);
    const { ctx, widths } = recorder();
    new CanvasRenderer(ctx, fonts).render(movie, stateAt(movie, 0), { paper: "white", pen: "cyan" });
    expect(widths.length).toBe(2);
    for (const w of widths) expect(w).toBeCloseTo(penWidth(38));
  });
});
