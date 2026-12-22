import { createFont, cuts, familyNames, FontLibrary, parseStrokeFont, type FontFamily } from "@notes/strokefont";

const urls = import.meta.glob<string>("../../../assets/fonts/*.ttf", { query: "?url", import: "default", eager: true });
const strokeUrls = import.meta.glob<string>("../../../assets/strokes/*.json", { query: "?url", import: "default", eager: true });

function read(files: Record<string, string>, file: string): Promise<Response> {
  const url = Object.entries(files).find(([path]) => path.endsWith(`/${file}`))?.[1];
  if (!url) throw new Error(`Font file missing: ${file}`);
  return fetch(url);
}

/** The same font files are used to lay text out (in the worker) and to draw it. */
export async function loadFonts(): Promise<FontLibrary> {
  const library = new FontLibrary();
  await Promise.all(
    (Object.keys(cuts) as FontFamily[]).flatMap((family) =>
      cuts[family].map(async ({ weight }) => {
        const name = familyNames[family];
        const base = `${name.replace(" ", "")}-${weight}`;
        const [bytes, strokes] = await Promise.all([
          read(urls, `${base}.ttf`).then((r) => r.arrayBuffer()),
          read(strokeUrls, `${base}.json`).then((r) => r.json()),
        ]);
        library.add(createFont(bytes, name, weight, parseStrokeFont(strokes)));
      }),
    ),
  );
  return library;
}
