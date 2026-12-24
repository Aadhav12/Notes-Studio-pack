// Where assets are kept: with the app, so that every video can use them.
import type { AssetData } from "@notes/engine";
import { appStore } from "../appStore.ts";

export type AssetFile = "data.json" | "thumb.png" | `original.${string}`;

export interface AssetStore {
  list(): Promise<AssetData[]>;
  read(id: string, file: AssetFile): Promise<ArrayBuffer>;
  write(id: string, file: AssetFile, bytes: Uint8Array): Promise<void>;
  remove(id: string): Promise<void>;
}

const key = (id: string, file: AssetFile) => `assets/${id}/${file}`;

async function read(id: string, file: AssetFile): Promise<ArrayBuffer> {
  const bytes = await appStore.get<Uint8Array>(key(id, file));
  if (!bytes) throw new Error(`The asset ${id} has no ${file}`);
  return bytes.slice().buffer;
}

export const assetStore: AssetStore = {
  async list() {
    const records = (await appStore.keys("assets/")).filter((k) => k.endsWith("/data.json"));
    return Promise.all(records.map(async (k) => JSON.parse(new TextDecoder().decode(await appStore.get<Uint8Array>(k))) as AssetData));
  },
  read,
  write: (id, file, bytes) => appStore.put(key(id, file), bytes),
  remove: (id) => appStore.removeUnder(`assets/${id}/`),
};
