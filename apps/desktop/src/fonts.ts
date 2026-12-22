import { createFont, cuts, familyNames, FontLibrary, type FontFamily } from "@notes/strokefont";

const urls = import.meta.glob<string>("../../../assets/fonts/*.ttf", { query: "?url", import: "default", eager: true });

/** The same font files are used to lay text out (in the worker) and to draw it. */
export async function loadFonts(): Promise<FontLibrary> {
  const library = new FontLibrary();
  await Promise.all(
    (Object.keys(cuts) as FontFamily[]).flatMap((family) =>
      cuts[family].map(async ({ weight }) => {
        const name = familyNames[family];
        const file = `${name.replace(" ", "")}-${weight}.ttf`;
        const url = Object.entries(urls).find(([path]) => path.endsWith(`/${file}`))?.[1];
        if (!url) throw new Error(`Font file missing: ${file}`);
        library.add(createFont(await (await fetch(url)).arrayBuffer(), name, weight));
      }),
    ),
  );
  return library;
}
