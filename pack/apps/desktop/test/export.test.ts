import { describe, expect, it } from "vitest";
import { frameCount, frameTime } from "../src/export/timing.ts";

describe("export timing", () => {
  it("makes one frame for each tick of the video", () => {
    expect(frameCount(120, 30)).toBe(3600);
    expect(frameCount(0.1 + 0.2, 30)).toBe(9);
    expect(frameCount(1.01, 30)).toBe(31);
  });

  it("samples from the start and ends on the finished picture", () => {
    expect(frameTime(0, 60, 2, 30)).toBe(0);
    expect(frameTime(30, 60, 2, 30)).toBe(1);
    expect(frameTime(59, 60, 2, 30)).toBe(2);
  });
});
