import { useCallback, useEffect, useRef, useState } from "react";
import { lineForNode, momentForLine, type Movie, type NodeData } from "@notes/engine";
import type { FontLibrary } from "@notes/strokefont";
import { Button, Checkbox, Dialog, Divider, Icon, Tooltip } from "@notes/ui";
import { loadFonts } from "../fonts.ts";
import { canUseFiles, openScript, saveScript } from "../files.ts";
import { Builder, type BuildResult } from "../worker/builder.ts";
import { Preview, type Aids } from "../preview/Preview.tsx";
import { TimelineStrip } from "../timeline/TimelineStrip.tsx";
import type { Settings } from "../settings.ts";
import { Editor, type EditorHandle } from "./Editor.tsx";
import { sample } from "./sample.ts";
import { ExportDialog } from "../export/ExportDialog.tsx";

const DRAFT = "draft";
const FILE = "file";
type Edge = "start" | "end";
/** Which file the draft belongs to, and what that file last held. */
interface OpenFile { path: string | null; saved: string }

function lastFile(): OpenFile {
  try {
    const file = JSON.parse(localStorage.getItem(FILE)!) as OpenFile;
    if (typeof file.saved === "string") return file;
  } catch {
    // Nothing remembered yet.
  }
  return { path: null, saved: sample };
}

export function EditorPage({ settings }: { settings: Settings }) {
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
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const movieRef = useRef<Movie | null>(null);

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
    return () => builder.current!.dispose();
  }, []);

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

  const onPick = (node: NodeData) => {
    const target = lineForNode(movieRef.current!, node.id);
    if (target !== null) jump(target);
  };

  const fail = (e: unknown) => setError({ line: null, message: e instanceof Error ? e.message : String(e) });
  const load = async () => {
    setConfirmOpen(false);
    try {
      const opened = await openScript();
      if (!opened) return;
      line.current = 1;
      remember({ path: opened.path, saved: opened.source });
      editor.current!.setSource(opened.source);
      setDirty(false);
    } catch (e) {
      fail(e);
    }
  };
  const save = async (as = false) => {
    try {
      const contents = source.current;
      const path = await saveScript(contents, as ? null : file.path);
      if (!path) return;
      remember({ path, saved: contents });
      setDirty(source.current !== contents);
    } catch (e) {
      fail(e);
    }
  };
  const requestOpen = () => (dirty ? setConfirmOpen(true) : void load());

  const keys = useRef({ save, requestOpen });
  keys.current = { save, requestOpen };
  useEffect(() => {
    if (!canUseFiles) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key !== "s" && key !== "o") return;
      e.preventDefault();
      if (key === "s") void keys.current.save(e.shiftKey);
      else keys.current.requestOpen();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const aid = (key: keyof Aids, label: string) => <Checkbox label={label} checked={aids[key]} onChange={(on) => setAids((a) => ({ ...a, [key]: on }))} />;
  const name = file.path ? file.path.split(/[\\/]/).pop() : "Unsaved scene";

  return (
    <main className="editor-page">
      <div className="editor-column">
        <div className="toolbar">
          <Button onClick={requestOpen} disabled={!canUseFiles}><Icon name="open" />Open</Button>
          <Button onClick={() => void save()} disabled={!canUseFiles}><Icon name="save" />Save</Button>
          <Button onClick={() => setExporting(true)} disabled={!canUseFiles || !!error || !movie?.duration}>Export</Button>
          <span className="nk-small">{name}{dirty ? " (changed)" : ""}</span>
          {!canUseFiles && (
            <Tooltip text="Opening and saving work in the desktop app. Here your draft is kept in the browser.">
              <span className="nk-small nk-quiet" tabIndex={0}>browser preview</span>
            </Tooltip>
          )}
        </div>
        <Editor ref={editor} initial={source.current} paper={settings.paper} pen={settings.pen} error={error} onChange={onChange} onLine={showLine} />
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
        <Preview movie={movie} fonts={fonts} time={time} look={settings} aids={aids} onPick={onPick} onDrawn={onDrawn} />
      </div>

      <div className="timeline-row">
        <Divider />
        <TimelineStrip movie={movie} time={time} onSeek={setTime} onPick={(target, end) => { jump(target); setTime(end); }} />
      </div>

      <ExportDialog open={exporting} movie={movie} look={{ paper: settings.paper, pen: settings.pen }} onClose={() => setExporting(false)} />
      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Leave this script?" actions={<><Button onClick={() => setConfirmOpen(false)}>Stay</Button><Button variant="primary" onClick={() => void load()}>Open another</Button></>}>
        <p>Your latest changes are not saved to a file.</p>
      </Dialog>
    </main>
  );
}
