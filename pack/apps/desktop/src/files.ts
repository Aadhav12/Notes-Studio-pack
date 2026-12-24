// Opening and saving: the desktop shell's native dialogs, or in Chrome and Edge the browser's own.
import { invoke, isTauri } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";

/** The desktop app, which can reach whole folders. */
export const canUseFiles = isTauri();
/** Whether single files can be opened and saved: also in Chrome and Edge. */
export const canSave = canUseFiles || "showSaveFilePicker" in globalThis;
const filters = [{ name: "Video script", extensions: ["ts"] }];

// A browser gives no paths, only handles, which last until the page is closed. A script's "path" is then its name.
const handles = new Map<string, FileSystemFileHandle>();
const scriptType = [{ description: "Video script", accept: { "text/typescript": [".ts" as const] } }];

/** The answer from a file picker, or null if it was closed without one. */
async function picked<T>(picker: Promise<T>): Promise<T | null> {
  try {
    return await picker;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return null;
    throw error;
  }
}

export async function openScript(): Promise<{ path: string; source: string } | null> {
  if (!canUseFiles) {
    const handle = (await picked(showOpenFilePicker({ types: scriptType })))?.[0];
    if (!handle) return null;
    handles.set(handle.name, handle);
    return { path: handle.name, source: await (await handle.getFile()).text() };
  }
  const path = await open({ filters, multiple: false, directory: false });
  return path ? { path, source: await invoke<string>("read_script", { path }) } : null;
}

const videoName = (name: string) => `${name.replace(/[<>:"/\\|?*\x00-\x1f]/g, " ").trim() || "video"}.mp4`;

export async function chooseVideo(name: string): Promise<string | null> {
  return save({ filters: [{ name: "Video", extensions: ["mp4"] }], defaultPath: videoName(name) });
}

/** Where the browser is to write a video. */
export const chooseVideoFile = (name: string) =>
  picked(showSaveFilePicker({ suggestedName: videoName(name), types: [{ description: "Video", accept: { "video/mp4": [".mp4"] } }] }));

/** A sound: `source` is its path on disk, or in a browser a URL for its contents. */
export interface Sound { name: string; source: string }
const sounds = ["mp3", "wav", "m4a", "aac", "flac", "ogg"];

export async function chooseAudio(): Promise<Sound | null> {
  if (!canUseFiles) {
    const handle = (await picked(showOpenFilePicker({ types: [{ description: "Audio", accept: { "audio/*": sounds.map((s) => `.${s}` as const) } }] })))?.[0];
    return handle ? { name: handle.name, source: URL.createObjectURL(await handle.getFile()) } : null;
  }
  const path = await open({ filters: [{ name: "Audio", extensions: sounds }], multiple: false, directory: false });
  return path ? { name: path.split(/[\\/]/).pop()!, source: path } : null;
}

export async function saveScript(source: string, path: string | null, suggested = "scene.ts"): Promise<string | null> {
  if (!canUseFiles) {
    const handle = (path && handles.get(path)) || (await picked(showSaveFilePicker({ suggestedName: path ?? suggested, types: scriptType })));
    if (!handle) return null;
    const file = await handle.createWritable();
    await file.write(source);
    await file.close();
    handles.set(handle.name, handle);
    return handle.name;
  }
  const target = path ?? (await save({ filters, defaultPath: suggested }));
  if (target) await invoke("write_script", { path: target, contents: source });
  return target;
}

export type Folder = "components" | "drawings" | "scenes";

export const readScript = (path: string) => invoke<string>("read_script", { path });

/** The files in the folders next to a script, keyed "folder/name". */
export async function readParts(script: string): Promise<Record<string, string>> {
  return Object.fromEntries(await invoke<[string, string][]>("read_parts", { script }));
}

export const writePart = (script: string, folder: Folder, name: string, source: string) =>
  invoke<void>("write_part", { script, folder, name, source });

export async function openPart(script: string, part: string): Promise<{ path: string; source: string }> {
  const path = await invoke<string>("part_path", { script, part });
  return { path, source: await invoke<string>("read_script", { path }) };
}
