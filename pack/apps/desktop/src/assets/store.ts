// Where assets are kept: beside the script in the desktop app, in memory in a browser preview.
import { invoke, isTauri } from "@tauri-apps/api/core";
import type { AssetData } from "@notes/engine";

export type AssetFile = "data.json" | "thumb.png" | `original.${string}`;

export interface AssetStore {
  list(): Promise<AssetData[]>;
  read(id: string, file: AssetFile): Promise<ArrayBuffer>;
  write(id: string, file: AssetFile, bytes: Uint8Array): Promise<void>;
  remove(id: string): Promise<void>;
}

const hex = (text: string) => Array.from(new TextEncoder().encode(text), (b) => b.toString(16).padStart(2, "0")).join("");

function folder(script: string): AssetStore {
  return {
    async list() {
      const found = await invoke<[string, string][]>("list_assets", { script });
      return found.flatMap(([id, record]) => {
        try {
          return [{ ...(JSON.parse(record) as AssetData), id }];
        } catch {
          return []; // A record edited by hand into nonsense is left where it is.
        }
      });
    },
    read: (id, file) => invoke<ArrayBuffer>("read_asset", { script, id, file }),
    write: (id, file, bytes) => invoke("write_asset", bytes, { headers: { script: hex(script), id: hex(id), file: hex(file) } }),
    remove: (id) => invoke("delete_asset", { script, id }),
  };
}

const memory = new Map<string, Uint8Array>();
const inMemory: AssetStore = {
  list: async () => [...memory].filter(([key]) => key.endsWith("/data.json")).map(([, bytes]) => JSON.parse(new TextDecoder().decode(bytes)) as AssetData),
  read: async (id, file) => memory.get(`${id}/${file}`)!.slice().buffer,
  write: async (id, file, bytes) => void memory.set(`${id}/${file}`, bytes),
  remove: async (id) => {
    for (const key of [...memory.keys()]) if (key.startsWith(`${id}/`)) memory.delete(key);
  },
};

/** Null in the desktop app until the script has been saved somewhere. */
export const storeFor = (script: string | null): AssetStore | null => (!isTauri() ? inMemory : script ? folder(script) : null);
