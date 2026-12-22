import { describe, expect, it } from "vitest";
import { revealAt, stateAt, type AssetData, type Point } from "../../engine/src/index.ts";
import { video } from "../../engine/test/helpers.ts";
import { assetId, classify, flatArt, lineArt, mergeStrokes, moveStroke, removeStrokes, type Pixels } from "../src/index.ts";

function picture(width: number, height: number, colour: (x: number, y: number) => [number, number, number]): Pixels {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set([...colour(x, y), 255], (y * width + x) * 4);
  return { width, height, data };
}
const white: [number, number, number] = [255, 255, 255], black: [number, number, number] = [0, 0, 0];
// A thick square outline with a small bar inside.
const drawing = picture(200, 200, (x, y) => {
  const frame = x >= 30 && x < 170 && y >= 30 && y < 170 && !(x >= 36 && x < 164 && y >= 36 && y < 164);
  return frame || (x >= 80 && x < 120 && y >= 98 && y < 103) ? black : white;
});
const icon = picture(200, 200, (x, y) => ((x - 100) ** 2 + (y - 100) ** 2 < 2500 ? ((x - 100) ** 2 + (y - 100) ** 2 < 400 ? [240, 200, 40] : [40, 90, 200]) : white));
const photo = picture(200, 200, (x, y) => [(x * 1.27) | 0, (y * 1.27) | 0, (((x * 7 + y * 13) % 97) * 2.6) | 0]);

describe("import", () => {
  it("tells line art, flat art and photos apart", () => {
    expect(classify(drawing)).toBe("line");
    expect(classify(icon)).toBe("flat");
    expect(classify(photo)).toBe("photo");
  });

  it("follows the centre of lines, outline before detail", () => {
    const strokes = lineArt(drawing);
    expect(strokes.length).toBeGreaterThanOrEqual(2);
    expect(strokes.length).toBeLessThanOrEqual(6);
    for (const [x, y] of strokes[0]!) expect(Math.min(Math.abs(x - 33), Math.abs(x - 167), Math.abs(y - 33), Math.abs(y - 167))).toBeLessThan(5);
    const last = strokes.at(-1)!;
    expect(last.every(([, y]) => Math.abs(y - 100) < 4)).toBe(true);
  });

  it("finds areas of colour, biggest first, without the paper", () => {
    const { regions, strokes } = flatArt(icon);
    expect(regions.length).toBe(2);
    expect(regions[0]!.rings.length).toBe(2);
    expect(regions[1]!.rings.length).toBe(1);
    expect(strokes.length).toBe(2);
  });

  it("makes ids that do not clash", () => {
    expect(assetId("My Photo (1).JPG", [])).toBe("my-photo-1");
    expect(assetId("heart.svg", ["heart"])).toBe("heart-2");
  });
});

describe("cleanup", () => {
  const art = { strokes: [[[0, 0], [10, 0]], [[20, 0], [11, 0]], [[50, 50], [60, 50]]] as Point[][] };
  it("deletes, reorders and merges", () => {
    expect(removeStrokes(art, [1]).strokes!.length).toBe(2);
    expect(moveStroke(art, 2, -1).art.strokes![1]).toBe(art.strokes[2]);
    const merged = mergeStrokes(art, [0, 1]).strokes!;
    expect(merged.length).toBe(2);
    expect(merged[0]!.map((p) => p[0])).toEqual([0, 10, 11, 20]);
  });
});

describe("diagonal reveal", () => {
  // The winding number, as the canvas fills all the strokes together as one shape.
  const winding = ([px, py]: Point, poly: Point[]) => poly.reduce((sum, [x, y], i) => {
    const [ax, ay] = poly[(i + poly.length - 1) % poly.length]!;
    if ((y > py) === (ay > py) || px >= ((ax - x) * (py - y)) / (ay - y) + x) return sum;
    return sum + (y > py ? 1 : -1);
  }, 0);
  const covered = (p: Point, progress: number, from: "top-left" | "bottom-right" | "top-right" = "top-left") => revealAt(600, 400, { from }, "a", progress).reduce((sum, b) => sum + winding(p, b.polygon), 0) !== 0;

  it("leaves no gaps when finished, from any corner", () => {
    for (const from of ["top-left", "bottom-right", "top-right"] as const)
      for (let x = 1; x < 600; x += 23) for (let y = 1; y < 400; y += 19) expect(covered([x, y], 1, from), `${from} ${x},${y}`).toBe(true);
  });

  it("starts at its corner and ends at the opposite one", () => {
    expect(covered([4, 4], 0.1)).toBe(true);
    expect(covered([596, 396], 0.9)).toBe(false);
    expect(covered([596, 396], 0.1, "bottom-right")).toBe(true);
  });
});

describe("assets in scripts", () => {
  const assets: Record<string, AssetData> = {
    heart: { id: "heart", name: "Heart", kind: "line", tags: [], width: 200, height: 100, strokes: [[[0, 0], [200, 100]]], original: "original.png" },
    pasteur: { id: "pasteur", name: "Pasteur", kind: "photo", tags: [], width: 800, height: 600, original: "original.jpg" },
  };
  const script = (body: string) => `import { scene, asset } from "@notes/studio";
export default scene("a", function* (s) {
${body}
});`;

  it("draw line art and reveal photos", () => {
    const m = video(script(`const h = s.add(asset("heart", { at: [100, 100], width: 400 }));
yield* h.draw(1);
const p = s.add(asset("pasteur").place([900, 300], { width: 400 }));
yield* p.reveal("diagonal", 1.5, { from: "top-right" });`), assets);
    const [h, p] = m.roots.map((id) => m.nodes[id]!);
    expect(m.duration).toBeCloseTo(2.5);
    expect(h!.scale).toBe(2);
    expect(h!.x + h!.anchor[0] * (1 - h!.scale)).toBeCloseTo(100);
    expect(p!.image!.reveal.from).toBe("top-right");
    expect(stateAt(m, 1.75)[p!.id]!.progress).toBeCloseTo(0.5);
    expect(stateAt(m, 0.9)[p!.id]!.progress).toBe(0);
  });

  it("name a missing one", () => {
    expect(() => video(script(`s.add(asset("nothing"));`), assets)).toThrow(/no asset called "nothing"/);
  });
});
