// The narration of the open script: its recording, loaded for playing and drawing, and its word timings.
import { invoke, isTauri } from "@tauri-apps/api/core";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Narration, Word } from "@notes/engine";

export interface Recording extends Narration {
  /** Where the sound is on disk. None in the browser preview. */
  path: string | null;
  name: string;
  /** For playing it. None if the file has gone. */
  url: string | null;
  /** The loudest point in each of many short slices, 0 to 1. */
  peaks: number[];
}

const SLICES = 1200;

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

  const keep = useCallback((next: Recording | null) => {
    show(next);
    if (!script.current || !isTauri()) return;
    const contents = next && JSON.stringify({ audio: next.path, words: next.words, duration: next.duration });
    void invoke("write_narration", { script: script.current, contents }).catch(fail);
  }, [show, fail]);

  /** Reads what is kept beside a script. A script saved for the first time takes what is already here. */
  const open = useCallback(async (path: string | null) => {
    const before = script.current;
    script.current = path;
    if (!path || !isTauri() || path === before) return;
    const found = await invoke<string | null>("read_narration", { script: path });
    if (!found) return before === null ? keep(current.current) : show(null);
    const data = JSON.parse(found) as { audio: string; words: Word[]; duration: number };
    const name = data.audio.split(/[\\/]/).pop()!;
    try {
      const sound = await decode(await invoke<ArrayBuffer>("read_audio", { path: data.audio }));
      show({ path: data.audio, name, words: data.words, ...sound });
    } catch (error) {
      // The words still time the video without the sound.
      show({ path: data.audio, name, words: data.words, duration: data.duration, url: null, peaks: [] });
      fail(error);
    }
  }, [keep, show, fail]);

  /** Takes a new recording, from a path in the desktop app or a file in the browser. */
  const load = useCallback(async (source: string | File) => {
    const path = typeof source === "string" ? source : null;
    const bytes = typeof source === "string" ? await invoke<ArrayBuffer>("read_audio", { path: source }) : await source.arrayBuffer();
    const name = typeof source === "string" ? source.split(/[\\/]/).pop()! : source.name;
    keep({ path, name, words: [], ...(await decode(bytes)) });
  }, [keep]);

  /** Lets go of the narration without touching the file beside the script. */
  const reset = useCallback(() => {
    script.current = null;
    show(null);
  }, [show]);

  const setWords = useCallback((words: Word[]) => current.current && keep({ ...current.current, words }), [keep]);
  const remove = useCallback(() => keep(null), [keep]);
  useEffect(() => () => show(null), [show]);

  return { recording, open, load, setWords, remove, reset };
}
