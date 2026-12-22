import { useEffect, useRef, useState } from "react";
import type { Look, Movie } from "@notes/engine";
import { Button, Dialog, Select } from "@notes/ui";
import { chooseAudio, chooseVideo } from "../files.ts";
import { exportVideo } from "./exportVideo.ts";
import { frameCount } from "./timing.ts";

type State = { type: "setup" } | { type: "running"; done: number; total: number } | { type: "done"; path: string } | { type: "failed"; message: string };

const rates = ["24", "25", "30", "60"] as const;
const fileName = (path: string) => path.split(/[\\/]/).pop()!;

export function ExportDialog({ open, movie, look, images, narration, onClose }: { narration: string | null; images: ReadonlyMap<string, ImageBitmap>; open: boolean; movie: Movie | null; look: Look; onClose: () => void }) {
  const [fps, setFps] = useState<(typeof rates)[number]>("30");
  const [audio, setAudio] = useState<string | null>(narration);
  useEffect(() => setAudio(narration), [narration]);
  const [state, setState] = useState<State>({ type: "setup" });
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const close = () => {
    abort.current?.abort();
    setState({ type: "setup" });
    onClose();
  };
  const start = async () => {
    const path = await chooseVideo(movie!.name);
    if (!path) return;
    const controller = (abort.current = new AbortController());
    const total = frameCount(movie!.duration, Number(fps));
    setState({ type: "running", done: 0, total });
    let shown = 0;
    try {
      await exportVideo({ movie: movie!, look, images, fps: Number(fps), path, audio }, (done) => {
        // A few updates a second are enough.
        if (performance.now() - shown < 200 || controller.signal.aborted) return;
        shown = performance.now();
        setState({ type: "running", done, total });
      }, controller.signal);
      if (!controller.signal.aborted) setState({ type: "done", path });
    } catch (error) {
      if (!controller.signal.aborted) setState({ type: "failed", message: error instanceof Error ? error.message : String(error) });
    }
  };

  const running = state.type === "running";
  return (
    <Dialog
      open={open}
      onClose={close}
      title="Export video"
      actions={
        <>
          <Button onClick={close}>{running ? "Cancel" : "Close"}</Button>
          {state.type === "setup" && <Button variant="primary" onClick={() => void start()}>Save as…</Button>}
        </>
      }
    >
      {state.type === "setup" && movie && (
        <div className="export-setup">
          <p>1920 × 1080, H.264, {movie.duration.toFixed(1)} seconds, on {look.paper} paper with the {look.pen} pen.</p>
          <Select label="Frames per second" value={fps} onChange={setFps} options={rates.map((value) => ({ value, label: value }))} />
          <div className="export-audio">
            <span className="nk-small">{audio ? fileName(audio) : "No sound"}</span>
            <Button onClick={() => void chooseAudio().then((path) => path && setAudio(path))}>Choose audio…</Button>
            {audio && <Button onClick={() => setAudio(null)}>Remove</Button>}
          </div>
        </div>
      )}
      {state.type === "running" && (
        <>
          <progress className="export-progress" max={state.total} value={state.done} aria-label="Export progress" />
          <p className="nk-small">Frame {state.done} of {state.total}</p>
        </>
      )}
      {state.type === "done" && <p role="status">Saved {fileName(state.path)}.</p>}
      {state.type === "failed" && <p className="status-error" role="alert">{state.message}</p>}
    </Dialog>
  );
}
