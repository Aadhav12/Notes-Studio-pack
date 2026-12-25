// The Library tab: every component, how it draws itself, and how to use it.
import { useEffect, useMemo, useRef, useState } from "react";
import { library } from "@notes/components";
import { CanvasRenderer, SCENE_HEIGHT, SCENE_WIDTH, sceneBounds, stateAt, type Look, type Movie } from "@notes/engine";
import type { FontLibrary } from "@notes/strokefont";
import { colors } from "@notes/tokens";
import { AssetTile, Button, Slider, Table, TextField } from "@notes/ui";
import { drawing } from "../canvas.ts";
import { loadFonts } from "../fonts.ts";
import { Builder } from "../worker/builder.ts";
import { builderItems, fill } from "./builders.ts";
import { extent, Picture, Player } from "./Player.tsx";
import { detailsFor } from "./details.ts";
import type { Insertion } from "./insert.ts";

interface Item extends Insertion { title: string; category: string; about: string; actions?: { call: string; about: string }[] }

function itemsFor(saved: string[]): Item[] {
  return [
    ...saved.map((name) => ({ name, title: name, category: "Saved with this script", about: "A component you saved from a scene. Its settings are at (where it goes) and text1, text2 and so on for its text.", from: `./components/${name}`, example: "{}" })),
    ...builderItems,
    // The first hand-made science components are replaced by the builders. Old scripts can still import them.
    ...library.filter((e) => e.category !== "Science").map((e) => ({ ...e, from: "@notes/components" })),
  ];
}

/** A script that shows one component by itself. */
const scriptFor = (item: Item) => `import { scene } from "@notes/studio";
import { ${[item.name, ...(item.also ?? [])].join(", ")} } from "${item.from}";
export default scene("preview", function* (s) {
${item.lines ? fill(item.lines, "c", "s", [160, 160]).join("\n") : `  const c = s.add(${item.name}(${item.example === "{}" ? "{}" : item.example.replace(/\s*\}$/, ", at: [160, 160] }")}));
  yield* c.enter();
  ${(item.actions ?? []).map((a) => `yield* s.wait(0.6);\n  yield* c.${a.call};`).join("\n  ")}`}
});`;

/** The same lines a reader would write. */
const usage = (item: Item) => [
  `import { ${[item.name, ...(item.also ?? [])].join(", ")} } from "${item.from}";`,
  "",
  ...(item.lines ? fill(item.lines, "c", "s", [160, 160]) : [
    `const c = s.add(${item.name}(${item.example === "{}" ? "{ at: [160, 160] }" : item.example.replace(/\s*\}$/, ", at: [160, 160] }")}));`,
    "yield* c.enter();",
    ...(item.actions ?? []).map((a) => `yield* c.${a.call}; // ${a.about}`),
  ]),
].join("\n");

interface Props {
  look: Look;
  /** Components saved next to the script, by name, with their source. */
  saved: Record<string, string>;
  onInsert(item: Insertion): void;
}

export function LibraryPage({ look, saved, onInsert }: Props) {
  const [fonts, setFonts] = useState<FontLibrary | null>(null);
  const [stills, setStills] = useState<Record<string, Movie>>({});
  const [chosen, setChosen] = useState(builderItems[0]!.name);
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState(false);
  const items = itemsFor(Object.keys(saved));
  const item = items.find((i) => i.name === chosen) ?? items[0]!;
  const details = detailsFor(item.name);
  const movie = stills[item.name];
  const wanted = search.trim().toLowerCase();
  const found = items.filter((i) => `${i.title} ${i.about} ${i.category}`.toLowerCase().includes(wanted));

  useEffect(() => void loadFonts().then(setFonts), []);

  useEffect(() => {
    // One at a time: the builder keeps only the newest request.
    const queue = itemsFor(Object.keys(saved));
    let current = 0;
    const builder = new Builder((result) => {
      const next = queue[current]!;
      if (result.type === "built") setStills((s) => ({ ...s, [next.name]: result.movie }));
      if (++current < queue.length) builder.build(scriptFor(queue[current]!));
      else builder.dispose();
    });
    builder.modules = saved;
    builder.build(scriptFor(queue[0]!));
    return () => builder.dispose();
  }, [saved]);

  const rows = (list: typeof details.settings) => list.map((s) => [s.name, s.type, `${s.needed ? "Needed. " : ""}${s.about}`]);
  const pick = (name: string) => {
    setChosen(name);
    setCopied(false);
  };

  return (
    <main className="library-page">
      <nav className="library-list" aria-label="Components">
        <TextField label="Find a component" value={search} onChange={setSearch} />
        {[...new Set(found.map((i) => i.category))].map((category) => (
          <section key={category}>
            <h3 className="nk-small nk-quiet">{category}</h3>
            <div className="library-tiles">
              {found.filter((i) => i.category === category).map((i) => (
                <div key={i.name} aria-current={i.name === item.name}>
                  <AssetTile name={i.title} onClick={() => pick(i.name)}>
                    {fonts && stills[i.name] && <Picture movie={stills[i.name]!} time={stills[i.name]!.duration} fonts={fonts} look={look} width={260} height={150} smallest={260} />}
                  </AssetTile>
                </div>
              ))}
            </div>
          </section>
        ))}
        {!found.length && <p className="nk-quiet">Nothing matches.</p>}
      </nav>

      <article className="library-detail" key={item.name}>
        <h2 className="nk-caps">{item.title}</h2>
        <p>{item.about}</p>
        {fonts && movie ? <Player movie={movie} fonts={fonts} look={look} /> : <p className="nk-quiet">Drawing…</p>}

        <h3 className="nk-caps">How to use it</h3>
        <p className="nk-small nk-quiet">Put the import at the top of your script and the rest inside the scene, or press Add to my scene.</p>
        <pre className="code-block">{usage(item)}</pre>
        <div className="row">
          <Button variant="primary" onClick={() => onInsert({ ...item, size: movie && extent(movie) })}>Add to my scene</Button>
          <Button onClick={() => void navigator.clipboard.writeText(usage(item)).then(() => setCopied(true))}>{copied ? "Copied" : "Copy code"}</Button>
        </div>

        {details.settings.length > 0 && (
          <>
            <h3 className="nk-caps">Settings</h3>
            <Table caption={`Settings of ${item.title}`} columns={["Setting", "Takes", "Notes"]} rows={rows(details.settings)} />
            <h3 className="nk-caps">Settings every component has</h3>
            <Table caption="Settings every component has" columns={["Setting", "Takes", "Notes"]} rows={rows(details.common)} />
          </>
        )}

        <h3 className="nk-caps">Animating it</h3>
        <p><code>enter(seconds)</code> draws it and <code>exit(seconds)</code> fades it out. Leave out the seconds to draw at the speed of a hand.</p>
        {item.actions && item.actions.length > 0 && (
          <>
            <p>Its own animations, which the preview plays in this order. Numbers count from 0; leave one out to take the next.</p>
            <ul>{item.actions.map((action, i) => <li key={i}><code>{action.call}</code> {action.about}</li>)}</ul>
          </>
        )}
        {details.parts.length > 0 && <p>Parts you can animate on their own, as <code>c.parts.{details.parts[0]}</code>: {details.parts.join(", ")}.</p>}
      </article>
    </main>
  );
}
