// Narration: the words of a recording and when each is spoken (SPEC 8).

export interface Word { text: string; start: number; end: number }
export interface Narration { words: Word[]; duration: number }

const plain = (value: string) => value.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");

/** When a word or phrase is next spoken, from `after` seconds on; "gone" if only earlier. */
export function findPhrase(words: Word[], phrase: string, after: number): number | "gone" | "missing" {
  const want = phrase.split(/\s+/).map(plain).filter(Boolean);
  const said = words.map((w) => plain(w.text));
  let earlier = false;
  for (let i = 0; want.length && i + want.length <= said.length; i++) {
    if (!want.every((w, k) => said[i + k] === w)) continue;
    if (words[i]!.start >= after - 0.05) return words[i]!.start;
    earlier = true;
  }
  return earlier ? "gone" : "missing";
}

const stamp = (value: string) => value.trim().split(":").reduce((total, part) => total * 60 + Number(part.replace(",", ".")), 0);

/** Shares a subtitle's time among its words by their length. */
function spread(line: string, start: number, end: number): Word[] {
  const list = line.replace(/<[^>]*>/g, " ").split(/\s+/).filter(Boolean);
  const total = list.reduce((sum, w) => sum + w.length + 1, 0);
  let at = start;
  return list.map((text) => {
    const from = at;
    at += ((end - start) * (text.length + 1)) / total;
    return { text, start: from, end: at };
  });
}

/** Reads word timings from SRT or VTT subtitles, a list of {word, start, end}, or whisper.cpp's JSON. */
export function parseTranscript(source: string): Word[] {
  let words: Word[] = [];
  if (/^\s*[[{]/.test(source)) {
    const data = JSON.parse(source) as unknown;
    const whisper = (data as { transcription?: { text: string; offsets: { from: number; to: number } }[] }).transcription;
    if (whisper) words = whisper.flatMap((s) => spread(s.text, s.offsets.from / 1000, s.offsets.to / 1000));
    else {
      const list = (Array.isArray(data) ? data : (data as { words?: unknown }).words) as { word?: string; text?: string; start: number; end?: number }[];
      if (!Array.isArray(list)) throw new Error("That file has no list of words");
      words = list.map((w) => ({ text: String(w.word ?? w.text ?? "").trim(), start: Number(w.start), end: Number(w.end ?? w.start) }));
    }
  } else {
    for (const block of source.replace(/\r/g, "").split(/\n\n+/)) {
      const lines = block.split("\n");
      const i = lines.findIndex((l) => l.includes("-->"));
      if (i < 0) continue;
      const [from, to] = lines[i]!.split("-->");
      words.push(...spread(lines.slice(i + 1).join(" "), stamp(from!), stamp(to!.trim().split(" ")[0]!)));
    }
  }
  words = words.filter((w) => w.text && Number.isFinite(w.start) && Number.isFinite(w.end)).sort((a, b) => a.start - b.start);
  if (!words.length) throw new Error("No timed words were found in that file");
  return words;
}

/** Words marked by ear: each tap is the moment the next word began. */
export function tapped(text: string, taps: number[], duration: number): Word[] {
  return text.split(/\s+/).filter(Boolean).slice(0, taps.length).map((word, i) => ({ text: word, start: taps[i]!, end: taps[i + 1] ?? Math.min(duration, taps[i]! + 0.6) }));
}
