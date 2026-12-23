// The asset library as the app holds it: records, thumbnails and the pictures photos are drawn from.
import { useCallback, useEffect, useMemo, useState } from "react";
import { assetId } from "@notes/assets";
import type { AssetData } from "@notes/engine";
import { decode, extension, photoBitmap, process, thumbnail } from "./importFile.ts";
import { storeFor, type AssetFile } from "./store.ts";

export interface Asset {
  data: AssetData;
  /** An object URL: the thumbnail of a picture, or the sound itself. */
  url: string;
}

const text = (data: AssetData) => new TextEncoder().encode(JSON.stringify(data));

export function useAssets(script: string | null) {
  const store = useMemo(() => storeFor(script), [script]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [images, setImages] = useState<ReadonlyMap<string, ImageBitmap>>(new Map());
  const [problem, setProblem] = useState("");

  const refresh = useCallback(async () => {
    if (!store) {
      setAssets([]);
      setImages(new Map());
      return;
    }
    const bitmaps = new Map<string, ImageBitmap>();
    const found: Asset[] = [];
    const broken: string[] = [];
    for (const data of await store.list()) {
      try {
        const sound = data.kind === "audio";
        const url = URL.createObjectURL(new Blob([await store.read(data.id, sound ? (data.original as AssetFile) : "thumb.png")], { type: sound ? undefined : "image/png" }));
        if (data.kind === "photo") bitmaps.set(data.id, await photoBitmap(await decode(await store.read(data.id, data.original as AssetFile), extension(data.original))));
        found.push({ data, url });
      } catch {
        broken.push(data.id);
      }
    }
    setProblem(broken.length ? `These assets have files missing: ${broken.join(", ")}` : "");
    setImages(bitmaps);
    setAssets((old) => {
      old.forEach((a) => URL.revokeObjectURL(a.url));
      return found;
    });
  }, [store]);

  useEffect(() => void refresh().catch((e) => setProblem(String(e))), [refresh]);

  const data = useMemo(() => Object.fromEntries(assets.map((a) => [a.data.id, a.data])), [assets]);

  return {
    assets, data, images, problem,
    /** The script the assets sit beside. */
    script,
    /** False in the desktop app until the script is saved. */
    ready: !!store,

    /** Imports a file and returns its new id. */
    async add(file: File): Promise<string> {
      const ext = extension(file.name), bytes = await file.arrayBuffer();
      const made = await process(bytes, ext);
      const id = assetId(file.name, (await store!.list()).map((a) => a.id));
      const original: AssetFile = `original.${ext}`;
      const record: AssetData = { id, name: file.name.replace(/\.[^.]*$/, ""), tags: [], original, ...made };
      await store!.write(id, original, new Uint8Array(bytes));
      if (made.kind !== "audio") await store!.write(id, "thumb.png", await thumbnail(await decode(bytes, ext)));
      // The record goes last: an import that fails part way leaves nothing listed.
      await store!.write(id, "data.json", text(record));
      await refresh();
      return id;
    },

    /** Keeps a drawing made in code. Adding one again under the same name replaces it. */
    async addDrawing(name: string, source: string, box: { x: number; y: number; w: number; h: number }, thumb: Uint8Array): Promise<string> {
      const kept = await store!.list();
      const before = kept.find((a) => a.kind === "drawing" && a.id === assetId(name, []));
      const id = before?.id ?? assetId(name, kept.map((a) => a.id));
      const record: AssetData = { id, name: before?.name ?? name, tags: before?.tags ?? [], kind: "drawing", width: box.w, height: box.h, origin: [box.x, box.y], source, original: "" };
      await store!.write(id, "thumb.png", thumb);
      await store!.write(id, "data.json", text(record));
      await refresh();
      return id;
    },

    async save(record: AssetData): Promise<void> {
      await store!.write(record.id, "data.json", text(record));
      // The pictures stay as they are unless what the asset is has changed.
      if (data[record.id]?.kind !== record.kind) await refresh();
      else setAssets((list) => list.map((a) => (a.data.id === record.id ? { ...a, data: record } : a)));
    },

    /** Works the picture out again from its original, as `kind`. Cleanup edits are lost. */
    async reprocess(record: AssetData, kind: AssetData["kind"]): Promise<void> {
      const bytes = await store!.read(record.id, record.original as AssetFile);
      const made = await process(bytes, extension(record.original), kind);
      const { strokes: _s, regions: _r, inks: _i, ...kept } = record;
      await this.save({ ...kept, ...made });
    },

    async remove(id: string): Promise<void> {
      await store!.remove(id);
      await refresh();
    },
  };
}

export type AssetLibrary = ReturnType<typeof useAssets>;
