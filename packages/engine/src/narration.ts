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

/**
 * Moves a word that was timed inside a pause to where the sound begins. Recognisers tend to start the word
 * after a pause early. `peaks` is the loudness of evenly spaced slices of the recording, 0 to 1.
 */
export function snapToSound(words: Word[], peaks: number[], duration: number, quiet = 0.06): Word[] {
  const slice = duration / peaks.length;
  let before = -Infinity;
  return words.map((word) => {
    let i = Math.max(0, Math.floor(word.start / slice));
    const last = Math.min(peaks.length - 1, Math.floor((word.start + 0.8) / slice));
    let start = word.start;
    if (peaks[i]! < quiet) {
      // Three loud slices together, so that a click does not count.
      while (i <= last && !(peaks[i]! >= quiet && (peaks[i + 1] ?? 1) >= quiet && (peaks[i + 2] ?? 1) >= quiet)) i++;
      if (i <= last) start = i * slice;
    }
    start = Math.max(start, before + 0.05);
    before = start;
    return { ...word, start, end: Math.max(word.end, start + 0.1) };
  });
}
