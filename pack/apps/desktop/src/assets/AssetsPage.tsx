// The asset library: import pictures and sounds, see them draw, clean them up, add them to a scene.
import { useEffect, useRef, useState } from "react";
import type { AssetData, Corner, Look, Movie, RevealSettings } from "@notes/engine";
import type { FontLibrary } from "@notes/strokefont";
import { AssetTile, Button, Dialog, Select, Slider, TextField, Toggle } from "@notes/ui";
import { loadFonts } from "../fonts.ts";
import type { Insertion } from "../library/insert.ts";
import { Player } from "../library/Player.tsx";
import { Builder } from "../worker/builder.ts";
import { Cleanup } from "./Cleanup.tsx";
import { canUseFiles, readParts } from "../files.ts";
import { ACCEPT } from "./importFile.ts";
import type { AssetLibrary } from "./useAssets.ts";

const KINDS = [{ value: "line", label: "Line art" }, { value: "flat", label: "Flat illustration" }, { value: "photo", label: "Photo" }] as const;
const CORNERS = (["top-left", "top-right", "bottom-left", "bottom-right"] as const).map((value) => ({ value, label: value.replace("-", " ") }));

/** The statements that put an asset on the page. */
function lines(data: AssetData, reveal: RevealSettings, width: number): string[] {
  if (data.kind === "drawing") return [`const {c} = {s}.add(asset(${JSON.stringify(data.id)}, { at: {at} }));`, "yield* {c}.enter();"];
  const given = Object.entries(reveal).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(", ");
  return [
    `const {c} = {s}.add(asset(${JSON.stringify(data.id)}, { at: {at}, width: ${width} }));`,
    data.kind === "photo" ? `yield* {c}.reveal("diagonal", 2${given ? `, { ${given} }` : ""});` : "yield* {c}.draw();",
  ];
}

/** A text box that saves when it is left, or on Enter, not at every letter. */
function Field({ label, value, onDone }: { label: string; value: string; onDone(next: string): void }) {
  const [text, setText] = useState(value);
  const done = () => text !== value && onDone(text);
  return (
    <div onBlur={done} onKeyDown={(e) => e.key === "Enter" && done()}>
      <TextField label={label} value={text} onChange={setText} />
    </div>
  );
}

export function AssetsPage({ look, library, onInsert }: { look: Look; library: AssetLibrary; onInsert(item: Insertion): void }) {
  const [fonts, setFonts] = useState<FontLibrary | null>(null);
  const [chosen, setChosen] = useState("");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [from, setFrom] = useState<Corner>("top-left");
  const [strokes, setStrokes] = useState(20);
  const [oneWay, setOneWay] = useState(false);
  const [movie, setMovie] = useState<{ id: string; movie: Movie } | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const wanted = search.trim().toLowerCase();
  const found = library.assets.filter((a) => `${a.data.name} ${a.data.id} ${a.data.tags.join(" ")}`.toLowerCase().includes(wanted));
  const item = library.assets.find((a) => a.data.id === chosen) ?? found[0];
  const data = item?.data;
  const reveal: RevealSettings = { ...(from !== "top-left" && { from }), ...(strokes !== 20 && { strokes }), ...(oneWay && { oneWay }) };
  const width = data && data.width ? Math.round(Math.min(640, (640 * data.width) / data.height)) : 0;
  // A drawing is placed by its [0, 0], which need not be its top left.
  const [ox, oy] = data?.origin ?? [0, 0];
  const at = `[${Math.round(160 - ox)}, ${Math.round(160 - oy)}]`;

  useEffect(() => void loadFonts().then(setFonts), []);

  // The preview is a small scene of its own, built like any other.
  const settings = JSON.stringify(reveal);
  useEffect(() => {
    if (!data || data.kind === "audio") return;
    const builder = new Builder((result) => {
      if (result.type === "built") setMovie({ id: data.id, movie: result.movie });
      else setProblem(result.message);
    });
    builder.assets = library.data;
    const body = lines(data, JSON.parse(settings) as RevealSettings, width).join("\n").replaceAll("{c}", "a").replaceAll("{s}", "s").replaceAll("{at}", at);
    let gone = false;
    // A drawing may import the project's other files.
    void (data.kind === "drawing" && library.script && canUseFiles ? readParts(library.script) : Promise.resolve({})).then((parts) => {
      if (gone) return;
      builder.modules = parts;
      builder.build(`import { scene, asset } from "@notes/studio";\nexport default scene("preview", function* (s) {\n${body}\n});`);
    }).catch((e) => setProblem(String(e)));
    return () => {
      gone = true;
      builder.dispose();
    };
  }, [data, settings]);

  const attempt = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setProblem("");
    try {
      await work();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const importAll = (files: File[]) => attempt(async () => {
    for (const f of files) setChosen(await library.add(f));
  });

  return (
    <main className="library-page">
      <div className="library-list">
        <div className="row">
          <Button variant="primary" disabled={!library.ready || busy} onClick={() => file.current!.click()}>Import</Button>
          <input ref={file} type="file" accept={ACCEPT} multiple hidden aria-label="Files to import" onChange={(e) => { const files = [...e.target.files!]; e.target.value = ""; void importAll(files); }} />
          {busy && <span className="nk-small nk-quiet">Working…</span>}
        </div>
        {!library.ready && <p className="nk-small">Save your script first. Assets are kept in a folder beside it.</p>}
        <TextField label="Find by name or tag" value={search} onChange={setSearch} />
        <div className="library-tiles">
          {found.map((a) => (
            <div key={a.data.id} aria-current={a.data.id === data?.id}>
              <AssetTile name={a.data.name} onClick={() => setChosen(a.data.id)}>
                {a.data.kind === "audio" ? <span className="nk-small">sound</span> : <img src={a.url} alt="" />}
              </AssetTile>
            </div>
          ))}
        </div>
      </div>

      <div className="library-detail">
        {(problem || library.problem) && <p className="nk-small status-error" role="alert">{problem || library.problem}</p>}
        {!data && <p className="nk-quiet">Import a picture to see it draw itself.</p>}
        {data && (
          <>
            <div className="assets-actions">
              <Field key={`n${data.id}`} label="Name" value={data.name} onDone={(name) => void attempt(() => library.save({ ...data, name: name.trim() || data.name }))} />
              <Field key={`t${data.id}`} label="Tags, with commas" value={data.tags.join(", ")} onDone={(tags) => void attempt(() => library.save({ ...data, tags: tags.split(",").map((t) => t.trim()).filter(Boolean) }))} />
              {data.kind !== "audio" && data.kind !== "drawing" && <Select label="Treat as" value={data.kind} options={KINDS} onChange={(kind) => void attempt(() => library.reprocess(data, kind))} />}
            </div>
            <p className="nk-small nk-quiet">id: {data.id}</p>

            {data.kind === "audio" ? (
              <>
                <audio controls src={item!.url} />
                <p className="nk-small">Sounds are kept with the project. To put one on a video, choose its file in the Export box.</p>
              </>
            ) : (
              <>
                {fonts && movie?.id === data.id ? <Player movie={movie.movie} fonts={fonts} look={look} images={library.images} /> : <p className="nk-quiet">Drawing…</p>}
                {data.kind === "photo" && (
                  <div className="assets-actions">
                    <Select label="First stroke" value={from} options={CORNERS} onChange={setFrom} />
                    <label className="nk-field"><span className="nk-small nk-quiet">{strokes} marker strokes</span><Slider label="Marker strokes" min={8} max={40} value={strokes} onChange={setStrokes} /></label>
                    <Toggle label="All one way" checked={oneWay} onChange={setOneWay} />
                  </div>
                )}
                <pre className="code-block">{lines(data, reveal, width).join("\n").replaceAll("{c}", "a").replaceAll("{s}", "s").replaceAll("{at}", at)}</pre>
              </>
            )}
            <div className="row">
              {data.kind !== "audio" && (
                <Button variant="primary" onClick={() => onInsert({ name: "asset", from: "@notes/studio", example: "{}", lines: lines(data, reveal, width), ...(data.kind === "drawing" ? { size: { w: data.width, h: data.height }, offset: data.origin } : { size: { w: width, h: (width * data.height) / data.width } }) })}>Add to my scene</Button>
              )}
              <Button onClick={() => setDeleting(true)}>Delete asset</Button>
            </div>
            {(data.kind === "line" || data.kind === "flat") && <Cleanup data={data} look={look} onSave={(next) => void attempt(() => library.save(next))} />}
          </>
        )}
      </div>

      <Dialog open={deleting} onClose={() => setDeleting(false)} title="Delete this asset?" actions={<><Button onClick={() => setDeleting(false)}>Keep it</Button><Button variant="primary" onClick={() => { setDeleting(false); void attempt(() => library.remove(data!.id)); }}>Delete</Button></>}>
        <p>"{data?.name}" and its files are removed from the assets folder for good. Scripts that use it will say it is missing.</p>
      </Dialog>
    </main>
  );
}
