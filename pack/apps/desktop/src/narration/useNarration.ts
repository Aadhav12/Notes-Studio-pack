// The narration of the open script: its recording, loaded for playing and drawing, and its word timings.
import { invoke } from "@tauri-apps/api/core";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Narration, Word } from "@notes/engine";
import { appStore } from "../appStore.ts";
import { PART } from "../parts.ts";

export interface Recording extends Narration {
  /** Where the sound is on disk. None in the browser preview. */
  path: string | null;
  name: string;
  /** The sound itself, where there is no path to read it from. */
  sound?: Blob;
  /** For playing it. None if the file has gone. */
  url: string | null;
  /** The loudest point in each of many short slices, 0 to 1. */
  peaks: number[];
}

const SLICES = 1200;
/** Where the narration of a script not yet saved is kept. */
const DRAFT = "draft";
const stored = (script: string) => `narration/${script}`;
type Kept = Pick<Recording, "path" | "name" | "words" | "duration" | "sound">;

async function decode(bytes: ArrayBuffer): Promise<{ url: string; duration: number; peaks: number[] }> {
  const url = URL.createObjectURL(new Blob([bytes.slice(0)]));
  const context = new AudioContext();
  try {
    const sound = await context.decodeAudioData(bytes);
    const data = sound.getChannelData(0);
    const size = Math.max(1, Math.floor(data.length / SLICES));
    const peaks = Array.from({ length: Math.min(SLICES, data.length) }, (_, i) => {
      let most = 0;
      for (let k = i * size; k < (i + 1) * size && k < data.length; k++) most = Math.max(most, Math.abs(data[k]!));
      return most;
    });
    const loudest = Math.max(...peaks) || 1;
    return { url, duration: sound.duration, peaks: peaks.map((p) => p / loudest) };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("That sound file could not be read");
  } finally {
    void context.close();
  }
}

export function useNarration(fail: (error: unknown) => void) {
  const [recording, setRecording] = useState<Recording | null>(null);
  const script = useRef<string | null>(null);
  const current = useRef<Recording | null>(null);

  const show = useCallback((next: Recording | null) => {
    if (current.current?.url && current.current.url !== next?.url) URL.revokeObjectURL(current.current.url);
    current.current = next;
    setRecording(next);
  }, []);

  const fileAway = useCallback((next: Recording | null) => {
    if (!script.current) return;
    const key = stored(script.current);
    const record: Kept | null = next && { path: next.path, name: next.name, words: next.words, duration: next.duration, sound: next.sound };
    void (record ? appStore.put(key, record) : appStore.remove(key)).catch(fail);
  }, [fail]);

  const keep = useCallback((next: Recording | null) => {
    show(next);
    fileAway(next);
  }, [show, fileAway]);

  /** Shows what is kept for a script. A script saved for the first time takes what is already here. */
  const open = useCallback(async (path: string | null) => {
    const before = script.current;
    const next = path ?? DRAFT;
    if (next === before) return;
    script.current = next;
    const found = await appStore.get<Kept>(stored(next));
    if (script.current !== next) return; // Another script was opened meanwhile.
    if (!found) {
      if (before !== DRAFT || next.startsWith(PART) || !current.current) return show(null);
      void appStore.remove(stored(DRAFT)).catch(fail);
      return fileAway(current.current);
    }
    try {
      const bytes = found.path ? await invoke<ArrayBuffer>("read_audio", { path: found.path }) : await found.sound!.arrayBuffer();
      show({ ...found, ...(await decode(bytes)) });
    } catch (error) {
      // The words still time the video without the sound.
      show({ ...found, url: null, peaks: [] });
      fail(error);
    }
  }, [fileAway, show, fail]);

  /** Takes a new recording, from a path in the desktop app or a file in the browser. */
  const load = useCallback(async (source: string | File) => {
    const path = typeof source === "string" ? source : null;
    const bytes = typeof source === "string" ? await invoke<ArrayBuffer>("read_audio", { path: source }) : await source.arrayBuffer();
    const name = typeof source === "string" ? source.split(/[\\/]/).pop()! : source.name;
    const sound = typeof source === "string" ? undefined : source;
    keep({ path, name, sound, words: [], ...(await decode(bytes)) });
  }, [keep]);

  /** Starts a new script with no narration. */
  const reset = useCallback(() => {
    script.current = DRAFT;
    keep(null);
  }, [keep]);

  const setWords = useCallback((words: Word[]) => current.current && keep({ ...current.current, words }), [keep]);
  const remove = useCallback(() => keep(null), [keep]);
  useEffect(() => () => show(null), [show]);

  return { recording, open, load, setWords, remove, reset };
}
