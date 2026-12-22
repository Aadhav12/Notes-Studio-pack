// Opening and saving scripts through the desktop shell's native dialogs.
import { invoke, isTauri } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";

export const canUseFiles = isTauri();
const filters = [{ name: "Video script", extensions: ["ts"] }];

export async function openScript(): Promise<{ path: string; source: string } | null> {
  const path = await open({ filters, multiple: false, directory: false });
  return path ? { path, source: await invoke<string>("read_script", { path }) } : null;
}

export async function saveScript(source: string, path: string | null): Promise<string | null> {
  const target = path ?? (await save({ filters, defaultPath: "scene.ts" }));
  if (target) await invoke("write_script", { path: target, contents: source });
  return target;
}
