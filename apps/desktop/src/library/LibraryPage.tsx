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
import { detailsFor } from "./details.ts";
import type { Insertion } from "./insert.ts";

interface Item extends Insertion { title: string; category: string; about: string }

function itemsFor(saved: string[]): Item[] {
  return [
    ...saved.map((name) => ({ name, title: name, category: "Saved with this script", about: "A component you saved from a scene. Its settings are at (where it goes) and text1, text2 and so on for its text.", from: `./components/${name}`, example: "{}" })),
    ...builderItems,
    ...library.map((e) => ({ ...e, from: "@notes/components" })),
  ];
}

/** A script that shows one component by itself. */
const scriptFor = (item: Item) => `import { scene } from "@notes/studio";
import { ${item.name} } from "${item.from}";
export default scene("preview", function* (s) {
${item.lines ? fill(item.lines, "c", "s", [160, 160]).join("\n") : `  const c = s.add(${item.name}(${item.example}));
  yield* c.enter();
  ${item.then ? `yield* s.wait(1);\n  yield* c.${item.then}();` : ""}`}
});`;

/** The same lines a reader would write. */
const usage = (item: Item) => [
  `import { ${item.name} } from "${item.from}";`,
  "",
  ...(item.lines ? fill(item.lines, "c", "s", [160, 160]) : [
    `const c = s.add(${item.name}(${item.example === "{}" ? "{ at: [160, 160] }" : item.example.replace(/\s*\}$/, ", at: [160, 160] }")}));`,
    "yield* c.enter();",
    ...(item.then ? [`yield* c.${item.then}();`] : []),
  ]),
].join("\n");

/** The part of the page the finished component covers. */
function extent(movie: Movie) {
  const frame = stateAt(movie, movie.duration);
  const boxes = movie.roots.map((id) => sceneBounds(movie, frame, movie.nodes[id]!));
  const x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
}

/** Draws one moment, zoomed to the component. */
function Picture({ movie, time, fonts, look, width, height, smallest }: { movie: Movie; time: number; fonts: FontLibrary; look: Look; width: number; height: number; smallest: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const full = useMemo(() => Object.assign(document.createElement("canvas"), { width: SCENE_WIDTH, height: SCENE_HEIGHT }), []);
  const renderer = useMemo(() => new CanvasRenderer(full.getContext("2d", drawing)!, fonts), [full, fonts]);
  const box = useMemo(() => extent(movie), [movie]);
  useEffect(() => {
    renderer.render(movie, stateAt(movie, time), look);
    const w = Math.max(box.w + 60, ((box.h + 60) * width) / height, smallest), h = (w * height) / width;
    const el = canvas.current!;
    el.width = width;
    el.height = height;
    const ctx = el.getContext("2d")!;
    ctx.fillStyle = colors[look.paper].paper;
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(full, box.x + box.w / 2 - w / 2, box.y + box.h / 2 - h / 2, w, h, 0, 0, width, height);
  }, [movie, time, look, box, renderer, full, width, height, smallest]);
  return <canvas ref={canvas} className="library-picture" />;
}

function Player({ movie, fonts, look }: { movie: Movie; fonts: FontLibrary; look: Look }) {
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    if (!playing) return;
    let last = performance.now(), id = requestAnimationFrame(function tick(now) {
      const passed = Math.max(0, now - last) / 1000;
      last = now;
      setTime((t) => Math.min(movie.duration, t + passed));
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [playing, movie]);
  useEffect(() => {
    if (time >= movie.duration) setPlaying(false);
  }, [time, movie]);
  const toggle = () => {
    if (!playing && time >= movie.duration) setTime(0);
    setPlaying(!playing);
  };
  return (
    <div>
      <Picture movie={movie} time={time} fonts={fonts} look={look} width={1280} height={720} smallest={900} />
      <div className="pen-controls">
        <Button onClick={toggle}>{playing ? "Pause" : time >= movie.duration ? "Replay" : "Play"}</Button>
        <Slider label="Time" min={0} max={movie.duration} step={0.01} value={time} onChange={(v) => { setPlaying(false); setTime(v); }} />
        <span className="nk-small">{time.toFixed(1)} / {movie.duration.toFixed(1)} s</span>
      </div>
    </div>
  );
}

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
        {item.then && <p><code>{item.then}()</code> {item.then === "turn" ? "turns the card to its answer." : "marks the right option, then says why."}</p>}
        {details.parts.length > 0 && <p>Parts you can animate on their own, as <code>c.parts.{details.parts[0]}</code>: {details.parts.join(", ")}.</p>}
      </article>
    </main>
  );
}
