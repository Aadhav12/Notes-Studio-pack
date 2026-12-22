// Every component with a still of its finished drawing. Clicking one writes it into the script.
import { useEffect, useRef, useState } from "react";
import { library } from "@notes/components";
import { CanvasRenderer, SCENE_HEIGHT, SCENE_WIDTH, sceneBounds, stateAt, type Look, type Movie } from "@notes/engine";
import type { FontLibrary } from "@notes/strokefont";
import { AssetTile } from "@notes/ui";
import { drawing } from "../canvas.ts";
import { Builder } from "../worker/builder.ts";
import type { Insertion } from "./insert.ts";

interface Item extends Insertion { title: string; category: string; about: string }

const WIDE = 260, HIGH = 140;

function itemsFor(saved: string[]): Item[] {
  return [
    ...saved.map((name) => ({ name, title: name, category: "Saved with this script", about: "Saved from a scene", from: `./components/${name}`, example: "{}" })),
    ...library.map((e) => ({ ...e, from: "@notes/components" })),
  ];
}

/** A script that shows one component by itself. */
const scriptFor = (item: Item) => `import { scene } from "@notes/studio";
import { ${item.name} } from "${item.from}";
export default scene("preview", function* (s) {
  const c = s.add(${item.name}(${item.example}));
  yield* c.enter();
  ${item.then ? `yield* c.${item.then}();` : ""}
});`;

/** The room a finished still takes up. */
function extent(movie: Movie) {
  const frame = stateAt(movie, movie.duration);
  const boxes = movie.roots.map((id) => sceneBounds(movie, frame, movie.nodes[id]!));
  return {
    w: Math.max(...boxes.map((b) => b.x + b.w)) - Math.min(...boxes.map((b) => b.x)),
    h: Math.max(...boxes.map((b) => b.y + b.h)) - Math.min(...boxes.map((b) => b.y)),
  };
}

function Still({ movie, fonts, look }: { movie: Movie; fonts: FontLibrary; look: Look }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    // Draw the whole frame small, then cut out the part the component covers.
    const full = document.createElement("canvas");
    full.width = SCENE_WIDTH / 2;
    full.height = SCENE_HEIGHT / 2;
    const frame = stateAt(movie, movie.duration);
    new CanvasRenderer(full.getContext("2d", drawing)!, fonts).render(movie, frame, look);
    const boxes = movie.roots.map((id) => sceneBounds(movie, frame, movie.nodes[id]!));
    const x = Math.min(...boxes.map((b) => b.x)) - 16, y = Math.min(...boxes.map((b) => b.y)) - 16;
    const w = Math.max(...boxes.map((b) => b.x + b.w)) + 16 - x, h = Math.max(...boxes.map((b) => b.y + b.h)) + 16 - y;
    const el = canvas.current!;
    el.width = WIDE * 2;
    el.height = HIGH * 2;
    const k = Math.min(el.width / w, el.height / h, 1);
    const ctx = el.getContext("2d", drawing)!;
    ctx.clearRect(0, 0, el.width, el.height);
    ctx.drawImage(full, x / 2, y / 2, w / 2, h / 2, (el.width - w * k) / 2, (el.height - h * k) / 2, w * k, h * k);
  }, [movie, fonts, look]);
  return <canvas ref={canvas} className="library-still" />;
}

interface Props {
  fonts: FontLibrary | null;
  look: Look;
  /** Components saved next to the script, by name, with their source. */
  saved: Record<string, string>;
  onInsert(item: Insertion): void;
}

export function LibraryPanel({ fonts, look, saved, onInsert }: Props) {
  const [stills, setStills] = useState<Record<string, Movie>>({});
  const items = itemsFor(Object.keys(saved));

  useEffect(() => {
    // One at a time: the builder keeps only the newest request.
    const queue = itemsFor(Object.keys(saved));
    let current = 0;
    const builder = new Builder((result) => {
      const item = queue[current]!;
      if (result.type === "built") setStills((s) => ({ ...s, [item.name]: result.movie }));
      if (++current < queue.length) builder.build(scriptFor(queue[current]!));
      else builder.dispose();
    });
    builder.modules = saved;
    builder.build(scriptFor(queue[0]!));
    return () => builder.dispose();
  }, [saved]);

  return (
    <aside className="library" aria-label="Component library">
      {[...new Set(items.map((i) => i.category))].map((category) => (
        <section key={category}>
          <h3 className="nk-small nk-quiet">{category}</h3>
          {items.filter((i) => i.category === category).map((item) => (
            <div key={item.name} title={item.about}>
              <AssetTile name={item.title} onClick={() => onInsert({ ...item, size: stills[item.name] && extent(stills[item.name]!) })}>
                {fonts && stills[item.name] && <Still movie={stills[item.name]!} fonts={fonts} look={look} />}
              </AssetTile>
            </div>
          ))}
        </section>
      ))}
    </aside>
  );
}
