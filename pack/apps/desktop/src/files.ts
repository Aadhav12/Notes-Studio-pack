// Opening and saving scripts through the desktop shell's native dialogs.
import { invoke, isTauri } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";

export const canUseFiles = isTauri();
const filters = [{ name: "Video script", extensions: ["ts"] }];

export async function openScript(): Promise<{ path: string; source: string } | null> {
  const path = await open({ filters, multiple: false, directory: false });
  return path ? { path, source: await invoke<string>("read_script", { path }) } : null;
}

export async function chooseVideo(name: string): Promise<string | null> {
  const safe = name.replace(/[<>:"/\\|?*\x00-\x1f]/g, " ").trim() || "video";
  return save({ filters: [{ name: "Video", extensions: ["mp4"] }], defaultPath: `${safe}.mp4` });
}

export async function chooseAudio(): Promise<string | null> {
  return open({ filters: [{ name: "Audio", extensions: ["mp3", "wav", "m4a", "aac", "flac", "ogg"] }], multiple: false, directory: false });
}

export async function saveScript(source: string, path: string | null): Promise<string | null> {
  const target = path ?? (await save({ filters, defaultPath: "scene.ts" }));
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
