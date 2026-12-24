import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as components from "@notes/components";
import * as studio from "@notes/engine/studio.ts";
import { componentSource, lineForNode, momentForLine, sceneBounds, stateAt, topNode, type Movie, type NodeData } from "@notes/engine";
import type { FontLibrary } from "@notes/strokefont";
import { Button, Checkbox, Dialog, Divider, Icon, TextField, Tooltip } from "@notes/ui";
import { loadFonts } from "../fonts.ts";
import { canUseFiles, openPart, openScript, readParts, readScript, saveScript, writePart, type Folder } from "../files.ts";
import { freeSpot, insertComponent, type Insertion } from "../library/insert.ts";
import { Builder, type BuildResult } from "../worker/builder.ts";
import { Preview, type Aids } from "../preview/Preview.tsx";
import { TimelineStrip } from "../timeline/TimelineStrip.tsx";
import type { Settings } from "../settings.ts";
import { Editor, type EditorHandle } from "./Editor.tsx";
import { sample } from "./sample.ts";
import { drawingThumb } from "../assets/drawingThumb.ts";
import type { AssetLibrary } from "../assets/useAssets.ts";
import { extent } from "../library/Player.tsx";
import { ExportDialog } from "../export/ExportDialog.tsx";
import { useNarration } from "../narration/useNarration.ts";
import { NarrationDialog } from "../narration/NarrationDialog.tsx";

const RESERVED = new Set("break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static await async".split(" "));
const DRAFT = "draft";
const FILE = "file";
/** What the New button starts with. */
const blank = `import { scene, title } from "@notes/studio";

export default scene("Untitled", function* (s) {
  yield* s.add(title("Untitled", { at: [160, 140] })).write();
});
`;
/** What a new drawing or scene file starts with. */
const starters: Record<"drawings" | "scenes", (name: string) => string> = {
  drawings: (name) => `import { drawing, circle, text } from "@notes/studio";

// Colours are named by their job, "primary", "tint", "text" or "quiet", so they follow the video's look.
// [0, 0] is the top left of the box in the preview, and the point that at: places in a scene.
export default drawing(() => [
  circle([200, 200], 160, { color: "primary", fill: "tint" }),
  text(${JSON.stringify(name)}, { at: [140, 176] }),
], { size: [400, 400] });
`,
  scenes: (name) => `import { scene, title, wait } from "@notes/studio";

export default scene(${JSON.stringify(name)}, function* (s) {
  yield* s.add(title(${JSON.stringify(name)}, { at: [160, 140] })).write();
  yield* wait(1);
});
`,
};
type Edge = "start" | "end";
/** Which file the draft belongs to, and what that file last held. `from` is the script a project file was opened from. */
interface OpenFile { path: string | null; saved: string; from?: string }
/** Something that replaces the draft, held back while the user is asked about unsaved changes. */
type Leaving = { kind: "open" } | { kind: "new" } | { kind: "part"; part: string } | { kind: "back" };

const fileName = (path: string) => path.split(/[\\/]/).pop()!;
const inFolder = (path: string) => /[\\/](components|drawings|scenes)[\\/][^\\/]+$/.test(path);
/** A video is called by its folder; the files inside it by their own names. */
const title = (path: string) => (fileName(path) === "main.ts" ? path.split(/[\\/]/).at(-2)! : fileName(path));

function lastFile(): OpenFile {
  try {
    const file = JSON.parse(localStorage.getItem(FILE)!) as OpenFile;
    if (typeof file.saved === "string") return file;
  } catch {
    // Nothing remembered yet.
  }
  return { path: null, saved: sample };
}

export interface EditorPageHandle {
  /** Writes a library component into the script. */
  insert(item: Insertion): void;
}

export const EditorPage = forwardRef<EditorPageHandle, { settings: Settings; onSaved(saved: Record<string, string>): void; onFile(path: string | null): void; assets: AssetLibrary }>(function EditorPage({ settings, onSaved, onFile, assets }, ref) {
  const editor = useRef<EditorHandle>(null);
  const builder = useRef<Builder>(null);
  const source = useRef(localStorage.getItem(DRAFT) ?? sample);
  const line = useRef(1);
  const edge = useRef<Edge>("end");
  const typedAt = useRef<number | null>(null);
  const timings = useRef({ compile: 0, run: 0 });

  const [fonts, setFonts] = useState<FontLibrary | null>(null);
  const [movie, setMovie] = useState<Movie | null>(null);
  const [error, setError] = useState<{ line: number | null; message: string } | null>(null);
  const [time, setTime] = useState(0);
  const [showStart, setShowStart] = useState(false);
  const [aids, setAids] = useState<Aids>({ grid: false, margins: false, centre: false, names: false, ghosts: false });
  const [speed, setSpeed] = useState("");
  const [file, setFile] = useState(lastFile);
  const [dirty, setDirty] = useState(() => source.current !== file.saved);
  /** What to do once the user agrees to leave unsaved changes. */
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  /** The files dialog: the name being typed for a new one. */
  const [files, setFiles] = useState<{ name: string; problem: string } | null>(null);
  const [exporting, setExporting] = useState(false);
  const movieRef = useRef<Movie | null>(null);
  /** The project's own files, keyed "folder/name". */
  const [parts, setParts] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string[]>([]);
  const [naming, setNaming] = useState<{ name: string; problem: string } | null>(null);
  const [narrating, setNarrating] = useState(false);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const narration = useNarration(useCallback((e: unknown) => setError({ line: null, message: e instanceof Error ? e.message : String(e) }), []));
  const { recording, open: openNarration } = narration;

  /** Reads the files next to a script and builds again with them. */
  const useParts = useCallback(async (path: string | null) => {
    const found = path && canUseFiles ? await readParts(path) : {};
    builder.current!.modules = found;
    onFile(path);
    setParts(found);
    // The library offers the components among them.
    onSaved(Object.fromEntries(Object.entries(found).flatMap(([key, source]) => (key.startsWith("components/") ? [[key.slice("components/".length), source]] : []))));
    builder.current!.build(source.current);
    await openNarration(path);
  }, [onSaved, onFile, openNarration]);


  const remember = (next: OpenFile) => {
    localStorage.setItem(FILE, JSON.stringify(next));
    setFile(next);
  };

  useEffect(() => {
    void loadFonts().then(setFonts);
    builder.current = new Builder((result: BuildResult) => {
      if (result.type === "failed") {
        typedAt.current = null;
        setError({ line: result.line, message: result.message });
        return;
      }
      timings.current = { compile: result.compileMs, run: result.runMs };
      movieRef.current = result.movie;
      setError(null);
      setMovie(result.movie);
      setTime(momentForLine(result.movie, line.current, edge.current));
    });
    builder.current.build(source.current);
    void useParts(lastFile().path).catch(fail);
    return () => builder.current!.dispose();
  }, []);

  // A script can name an asset, so a change to the library means building again.
  useEffect(() => {
    builder.current!.assets = assets.data;
    builder.current!.build(source.current);
  }, [assets.data]);

  useEffect(() => {
    builder.current!.narration = recording && { words: recording.words, duration: recording.duration };
    builder.current!.build(source.current);
  }, [recording]);

  // While the recording plays, the picture follows it.
  useEffect(() => {
    if (!playing) return;
    const player = audio.current!;
    let frame = 0;
    const follow = () => {
      setTime(player.currentTime);
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => {
      cancelAnimationFrame(frame);
      player.pause();
    };
  }, [playing]);
  const play = () => {
    const player = audio.current!;
    player.currentTime = time < player.duration - 0.05 ? time : 0;
    void player.play().then(() => setPlaying(true)).catch(fail);
  };

  /** Called once the new still is on the canvas. */
  const onDrawn = useCallback(() => {
    if (typedAt.current === null) return;
    const total = performance.now() - typedAt.current;
    typedAt.current = null;
    const { compile, run } = timings.current;
    setSpeed(`updated in ${total.toFixed(0)} ms (compile ${compile.toFixed(0)}, run ${run.toFixed(0)})`);
  }, []);

  const onChange = (next: string) => {
    typedAt.current = performance.now();
    source.current = next;
    localStorage.setItem(DRAFT, next);
    setDirty(next !== file.saved);
    builder.current!.build(next);
  };

  const showLine = (next: number) => {
    line.current = next;
    if (movieRef.current) setTime(momentForLine(movieRef.current, next, edge.current));
  };

  const setEdge = (start: boolean) => {
    setShowStart(start);
    edge.current = start ? "start" : "end";
    showLine(line.current);
  };

  const jump = (next: number) => {
    line.current = next;
    editor.current!.goToLine(next);
  };

  const onPick = (node: NodeData, adding: boolean) => {
    if (adding) {
      const id = topNode(movieRef.current!, node.id);
      setSelected((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
      return;
    }
    setSelected([]);
    const target = lineForNode(movieRef.current!, node.id);
    if (target !== null) jump(target);
  };

  const fail = (e: unknown) => setError({ line: null, message: e instanceof Error ? e.message : String(e) });
  /** Puts another file's text in the editor. */
  const show = async (next: OpenFile) => {
    line.current = 1;
    remember(next);
    editor.current!.setSource(next.saved);
    setDirty(false);
    setSelected([]);
    await useParts(next.path);
  };
  const go = async (to: Leaving) => {
    setLeaving(null);
    setFiles(null);
    try {
      if (to.kind === "new") {
        setPlaying(false);
        narration.reset();
        await show({ path: null, saved: blank });
      } else if (to.kind === "open") {
        const opened = await openScript();
        if (opened) await show({ path: opened.path, saved: opened.source });
      } else if (to.kind === "back") {
        await show({ path: file.from!, saved: await readScript(file.from!) });
      } else {
        const opened = await openPart(file.path!, to.part);
        const from = file.from ?? (inFolder(file.path!) ? undefined : file.path!);
        await show({ path: opened.path, saved: opened.source, from });
      }
    } catch (e) {
      fail(e);
    }
  };
  const request = (to: Leaving) => {
    if (!dirty) return void go(to);
    setFiles(null);
    setLeaving(to);
  };
  const save = async (as = false) => {
    try {
      const contents = source.current;
      // Save as makes a copy of the whole video. A drawing or scene inside one is only ever saved in place.
      const copy = as && !(file.path && inFolder(file.path));
      const path = await saveScript(contents, copy ? null : file.path, copy ? file.path : null);
      if (!path) return;
      remember({ path, saved: contents, from: copy ? undefined : file.from });
      setDirty(source.current !== contents);
      await useParts(path);
    } catch (e) {
      fail(e);
    }
  };
  /** Why a name cannot be used for a file that scripts import, or "". */
  const nameProblem = (name: string, taken: string[]) =>
    !/^[a-z][A-Za-z0-9]*$/.test(name) ? "Use letters and digits, starting with a small letter."
      : taken.some((n) => n.toLowerCase() === name.toLowerCase()) ? "That name is already in use."
      : RESERVED.has(name) ? "TypeScript keeps that word for itself." : "";
  const partNames = Object.keys(parts).map((key) => key.split("/")[1]!);
  const createPart = async (folder: Folder & ("drawings" | "scenes")) => {
    const name = files!.name.trim();
    const problem = nameProblem(name, [...Object.keys(studio), ...partNames]);
    if (problem) return setFiles({ name, problem });
    try {
      await writePart(file.path!, folder, name, starters[folder](name));
      await useParts(file.path);
      setFiles(null);
      // The script gets the import line, after the others, ready to use.
      const lines = source.current.split("\n");
      const after = lines.reduce((last, l, i) => (l.startsWith("import ") ? i + 1 : last), 0);
      lines.splice(after, 0, `import ${name} from "${inFolder(file.path!) ? ".." : "."}/${folder}/${name}";`);
      editor.current!.replace(lines.join("\n"), after + 1);
      setSpeed(`Made ${folder}/${name}.ts and imported it. Open it from Files to edit it.`);
    } catch (e) {
      setFiles({ name, problem: e instanceof Error ? e.message : String(e) });
    }
  };
  const insert = (item: Insertion) => {
    try {
      const shown = movieRef.current;
      const end = shown && stateAt(shown, shown.duration);
      const taken = shown && end ? shown.roots.map((id) => sceneBounds(shown, end, shown.nodes[id]!)) : [];
      let spot = item.size && freeSpot(taken, item.size);
      if (spot && item.offset) spot = [Math.round(spot[0] - item.offset[0]), Math.round(spot[1] - item.offset[1])];
      const next = insertComponent(source.current, line.current, { ...item, at: spot });
      line.current = next.line;
      editor.current!.replace(next.source, next.line);
    } catch (e) {
      fail(e);
    }
  };

  useImperativeHandle(ref, () => ({ insert }));

  const addToAssets = async () => {
    try {
      const shown = movieRef.current!;
      const size = shown.drawing!.size;
      const box = size ? { x: 0, y: 0, w: size[0], h: size[1] } : extent(shown);
      const name = file.path ? fileName(file.path).replace(/\.ts$/, "") : "drawing";
      const id = await assets.addDrawing(name, source.current, box, await drawingThumb(shown, fonts!, settings));
      setSpeed(`Added to Assets. Use it with asset("${id}").`);
    } catch (e) {
      fail(e);
    }
  };

  const picked = movie ? selected.filter((id) => movie.roots.includes(id)) : [];
  const saveComponent = async () => {
    const name = naming!.name.trim();
    const problem = nameProblem(name, [...Object.keys(studio), ...Object.keys(components), ...partNames]);
    if (problem) return setNaming({ name, problem });
    try {
      await writePart(file.path!, "components", name, componentSource(name, movie!, stateAt(movie!, time), picked));
      setNaming(null);
      setSelected([]);
      setSpeed(`Saved ${name}. It is in the Library tab.`);
      await useParts(file.path);
    } catch (e) {
      setNaming({ name, problem: e instanceof Error ? e.message : String(e) });
    }
  };
  const requestOpen = () => request({ kind: "open" });
  const requestNew = () => request({ kind: "new" });

  const keys = useRef({ save, requestOpen, requestNew });
  keys.current = { save, requestOpen, requestNew };
  useEffect(() => {
    if (!canUseFiles) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key !== "s" && key !== "o" && key !== "n") return;
      e.preventDefault();
      if (key === "s") void keys.current.save(e.shiftKey);
      else if (key === "n") keys.current.requestNew();
      else keys.current.requestOpen();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const aid = (key: keyof Aids, label: string) => <Checkbox label={label} checked={aids[key]} onChange={(on) => setAids((a) => ({ ...a, [key]: on }))} />;
  const name = file.path ? title(file.path) : "Unsaved video";

  return (
    <main className="editor-page">
      <div className="editor-column">
        <div className="toolbar">
          <Button onClick={requestNew}>New</Button>
          <Button onClick={requestOpen} disabled={!canUseFiles}><Icon name="open" />Open</Button>
          <Button onClick={() => void save()} disabled={!canUseFiles}><Icon name="save" />Save</Button>
          <Button onClick={() => setFiles({ name: "", problem: "" })} disabled={!canUseFiles}>Files</Button>
          {file.from && <Button onClick={() => request({ kind: "back" })}>Back to {title(file.from)}</Button>}
          {movie?.drawing && <Button onClick={() => void addToAssets()} disabled={!fonts || !!error}>Add to Assets</Button>}
          <Button onClick={() => setExporting(true)} disabled={!canUseFiles || !!error || !movie?.duration}>Export</Button>
          <Button onClick={() => { setPlaying(false); setNarrating(true); }}>Narration</Button>
          {recording?.url && <Button onClick={() => (playing ? setPlaying(false) : play())}>{playing ? "Stop" : "Play"}</Button>}
          {picked.length > 0 && (
            <Button onClick={() => setNaming({ name: "", problem: "" })} disabled={!canUseFiles || !file.path}>
              Save {picked.length} as component
            </Button>
          )}
          {picked.length > 0 && !file.path && <span className="nk-small nk-quiet">save the script first</span>}
          <span className="nk-small">{name}{dirty ? " (changed)" : ""}</span>
          {!canUseFiles && (
            <Tooltip text="Opening and saving work in the desktop app. Here your draft is kept in the browser.">
              <span className="nk-small nk-quiet" tabIndex={0}>browser preview</span>
            </Tooltip>
          )}
        </div>
        <Editor ref={editor} initial={source.current} paper={settings.paper} pen={settings.pen} error={error} saved={parts} onChange={onChange} onLine={showLine} />
        <p className={`status nk-small${error ? " status-error" : " nk-quiet"}`} role="status">
          {error ? `${error.line ? `Line ${error.line}: ` : ""}${error.message}` : (movie?.warnings[0] ?? (speed || "Ready"))}
        </p>
      </div>

      <div className="preview-column">
        <div className="toolbar">
          {aid("grid", "Grid")}
          {aid("margins", "Margins")}
          {aid("centre", "Centre")}
          {aid("names", "Names")}
          {aid("ghosts", "Ghosts")}
          <span className="spacer" />
          <Button variant="toggle" aria-pressed={showStart} onClick={() => setEdge(!showStart)}><Icon name={showStart ? "start" : "end"} />Show line start</Button>
          <span className="nk-small">{time.toFixed(2)} / {(movie?.duration ?? 0).toFixed(2)} s</span>
        </div>
        <Preview images={assets.images} movie={movie} fonts={fonts} time={time} look={settings} aids={aids} selected={picked} onPick={onPick} onDrawn={onDrawn} />
      </div>

      <div className="timeline-row">
        <Divider />
        <TimelineStrip movie={movie} recording={recording} time={time} onSeek={(t) => { setPlaying(false); setTime(t); }} onPick={(target, end) => { jump(target); setTime(end); }} />
      </div>

      <Dialog open={!!naming} onClose={() => setNaming(null)} title="Save as component" actions={<><Button onClick={() => setNaming(null)}>Cancel</Button><Button variant="primary" onClick={() => void saveComponent()}>Save</Button></>}>
        <TextField label="Name" value={naming?.name ?? ""} onChange={(name) => setNaming({ name, problem: "" })} />
        <p className="nk-small">{naming?.problem || "It goes in the components folder of this video. Text becomes a setting; animations from the script are not kept."}</p>
      </Dialog>
      <Dialog open={!!files} onClose={() => setFiles(null)} title="Drawings and scenes" actions={<Button onClick={() => setFiles(null)}>Close</Button>}>
        {!file.path ? (
          <p>Save the video first. Its drawings and scenes are kept in folders inside it.</p>
        ) : (
          <>
            <ul className="files-list">
              {Object.keys(parts).map((part) => (
                <li key={part}><span>{part}</span><Button onClick={() => request({ kind: "part", part })}>Open</Button></li>
              ))}
              {!Object.keys(parts).length && <li className="nk-quiet">No files yet.</li>}
            </ul>
            <TextField label="Name of a new file" value={files?.name ?? ""} onChange={(name) => setFiles({ name, problem: "" })} />
            <div className="files-new">
              <Button onClick={() => void createPart("drawings")}>New drawing</Button>
              <Button onClick={() => void createPart("scenes")}>New scene</Button>
            </div>
            <p className="nk-small">{files?.problem || "A new file is made inside this video and imported at the top of your script."}</p>
          </>
        )}
      </Dialog>
      {recording?.url && <audio ref={audio} src={recording.url} onEnded={() => setPlaying(false)} />}
      <NarrationDialog open={narrating} narration={narration} onClose={() => setNarrating(false)} />
      <ExportDialog narration={recording?.path ?? null} images={assets.images} open={exporting} movie={movie} look={{ paper: settings.paper, pen: settings.pen }} onClose={() => setExporting(false)} />
      <Dialog open={!!leaving} onClose={() => setLeaving(null)} title="Leave this script?" actions={<><Button onClick={() => setLeaving(null)}>Stay</Button><Button variant="primary" onClick={() => void go(leaving!)}>{leaving?.kind === "new" ? "Start new" : "Open another"}</Button></>}>
        <p>Your latest changes are not saved to a file.</p>
      </Dialog>
    </main>
  );
});
