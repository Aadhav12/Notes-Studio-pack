// Drawings, scenes and components, kept with the app under "folder/name". Scripts import them by that.
import { appStore } from "./appStore.ts";

export type Folder = "components" | "drawings" | "scenes";

/** An open file of this kind has this and its key for a path. */
export const PART = "app:";

export async function readParts(): Promise<Record<string, string>> {
  const keys = await appStore.keys("parts/");
  return Object.fromEntries(await Promise.all(keys.map(async (k) => [k.slice("parts/".length), (await appStore.get<string>(k))!] as const)));
}

export const readPart = async (part: string) => {
  const source = await appStore.get<string>(`parts/${part}`);
  if (source === undefined) throw new Error(`${part} is no longer there`);
  return source;
};

export const savePart = (part: string, source: string) => appStore.put(`parts/${part}`, source);

/** Makes a new one. It never replaces one that is already there. */
export async function writePart(folder: Folder, name: string, source: string): Promise<void> {
  try {
    await appStore.add(`parts/${folder}/${name}`, source);
  } catch (error) {
    if (error instanceof DOMException && error.name === "ConstraintError") throw new Error(`There is already a file called ${name} in ${folder}`);
    throw error;
  }
}

export const removePart = (part: string) => appStore.remove(`parts/${part}`);
