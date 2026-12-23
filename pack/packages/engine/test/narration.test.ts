import { describe, expect, it } from "vitest";
import { findPhrase, parseTranscript, snapToSound, tapped } from "../src/index.ts";
import { video } from "./helpers.ts";

const words = parseTranscript(JSON.stringify([
  { word: "Some", start: 0.2, end: 0.5 }, { word: "molecules", start: 0.5, end: 1.1 }, { word: "are", start: 1.1, end: 1.3 },
  { word: "mirror", start: 2, end: 2.4 }, { word: "images.", start: 2.4, end: 3 }, { word: "Mirror", start: 4, end: 4.4 }, { word: "twins", start: 4.4, end: 5 },
]));
const script = (body: string) => `import { scene, text, beat } from "@notes/studio";
export default scene("x", function* (s) {
  const t = s.add(text("Hello", { at: [100, 100] }));
${body}
});`;
const narrated = (body: string) => video(script(body), {}, { words, duration: 6 });

describe("narration", () => {
  it("finds phrases whatever their punctuation, from a moment on", () => {
    expect(findPhrase(words, "mirror images", 0)).toBe(2);
    expect(findPhrase(words, "Mirror", 2.5)).toBe(4);
    expect(findPhrase(words, "are", 3)).toBe("gone");
    expect(findPhrase(words, "chiral", 0)).toBe("missing");
  });

  it("makes animations land on the spoken words", () => {
    const m = narrated(`yield* beat("mirror");\nyield* t.fadeOut(0.5);\nyield* beat("mirror");\nyield* t.fadeIn(0.5);`);
    expect(m.warnings).toEqual([]);
    expect(m.entries.map((e) => e.start)).toEqual([2, 4]);
    expect(m.duration).toBe(6);
  });

  it("warns about words that are not said", () => {
    expect(narrated(`yield* beat("chiral");`).warnings[0]).toMatch(/never says/);
  });

  it("reads subtitles", () => {
    const srt = "1\n00:00:01,000 --> 00:00:03,000\nMirror images\n\n2\n00:01:00,500 --> 00:01:01,000\ntwins\n";
    const found = parseTranscript(srt);
    expect(found.map((w) => w.text)).toEqual(["Mirror", "images", "twins"]);
    expect(found[0]!.start).toBe(1);
    expect(found[2]!.start).toBe(60.5);
  });

  it("moves a word timed in a pause to where the sound starts", () => {
    // Sound from 0 to 1 s and from 2 to 3 s, in slices of a tenth.
    const peaks = Array.from({ length: 30 }, (_, i) => (i < 10 || i >= 20 ? 0.5 : 0));
    const moved = snapToSound([{ text: "one", start: 0.2, end: 0.9 }, { text: "two", start: 1.5, end: 1.9 }], peaks, 3);
    expect(moved[0]!.start).toBe(0.2);
    expect(moved[1]!.start).toBeCloseTo(2);
    expect(moved[1]!.end).toBeGreaterThan(2);
  });

  it("builds timings from taps", () => {
    expect(tapped("one two three", [0.5, 1.5], 10)).toEqual([{ text: "one", start: 0.5, end: 1.5 }, { text: "two", start: 1.5, end: 2.1 }]);
  });
});
