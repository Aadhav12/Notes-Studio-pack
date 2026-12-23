import { describe, expect, it } from "vitest";
import { box, length, line, partial, random } from "../src/index.ts";

describe("pen", () => {
  it("draws the same wobble for the same seed", () => {
    expect(line(random("a"), [0, 0], [300, 0])).toEqual(line(random("a"), [0, 0], [300, 0]));
    expect(line(random("a"), [0, 0], [300, 0])).not.toEqual(line(random("b"), [0, 0], [300, 0]));
  });

  it("cuts strokes by drawn length", () => {
    const strokes = [box(random("x"), 0, 0, 200, 100)];
    const half = partial(strokes, 0.5);
    expect(length(half[0]!)).toBeCloseTo(length(strokes[0]!) / 2, 3);
    expect(partial(strokes, 0)).toEqual([]);
    expect(partial(strokes, 1)).toBe(strokes);
  });
});
