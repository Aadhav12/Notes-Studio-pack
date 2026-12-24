// Choosing the recording and timing its words: from a subtitle file, or by tapping along.
// Timing them automatically is disabled for now.
import { useRef, useState } from "react";
import { parseTranscript, tapped } from "@notes/engine";
import { Button, Dialog } from "@notes/ui";
import { canUseFiles, chooseAudio } from "../files.ts";
import type { useNarration } from "./useNarration.ts";

export function NarrationDialog({ open, narration, onClose }: { open: boolean; narration: ReturnType<typeof useNarration>; onClose: () => void }) {
  const { recording } = narration;
  const [text, setText] = useState("");
  const [taps, setTaps] = useState<number[] | null>(null);
  const [problem, setProblem] = useState("");
  const audio = useRef<HTMLAudioElement>(null);
  const soundInput = useRef<HTMLInputElement>(null);
  const timingInput = useRef<HTMLInputElement>(null);
  const list = text.split(/\s+/).filter(Boolean);

  const attempt = async (work: () => Promise<unknown> | unknown) => {
    setProblem("");
    try {
      await work();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e));
    }
  };
  const choose = () => (canUseFiles ? void attempt(async () => {
    const sound = await chooseAudio();
    if (sound) await narration.load(sound.source);
  }) : soundInput.current!.click());

  const stop = (marks: number[]) => {
    audio.current?.pause();
    setTaps(null);
    if (marks.length && recording) narration.setWords(tapped(text, marks, recording.duration));
  };
  const tap = () => {
    const next = [...taps!, audio.current!.currentTime];
    if (next.length >= list.length) stop(next);
    else setTaps(next);
  };
  const close = () => {
    if (taps) stop(taps);
    onClose();
  };

  return (
    <Dialog open={open} onClose={close} title="Narration" actions={<Button onClick={close}>Done</Button>}>
      <input ref={soundInput} type="file" accept="audio/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void attempt(() => narration.load(f)); }} />
      <input ref={timingInput} type="file" accept=".srt,.vtt,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void attempt(async () => narration.setWords(parseTranscript(await f.text()))); }} />
      <div className="narration">
        <div className="narration-row">
          <span className="nk-small">{recording ? `${recording.name}, ${recording.duration.toFixed(1)} s, ${recording.words.length} timed words` : "No recording yet"}</span>
          <Button onClick={choose}>Choose recording…</Button>
          {recording && <Button onClick={() => narration.remove()}>Remove</Button>}
        </div>
        {recording && !taps && (
          <>
            <Button disabled>Time the words automatically (disabled)</Button>
            <Button onClick={() => timingInput.current!.click()}>Import timings (SRT, VTT or JSON)…</Button>
            <label className="narration-text">
              <span className="nk-small">Or type what is said, then tap the words as you hear them</span>
              <textarea value={text} rows={4} onChange={(e) => setText(e.target.value)} />
            </label>
            <Button onClick={() => { setTaps([]); audio.current!.currentTime = 0; void attempt(() => audio.current!.play()); }} disabled={!list.length || !recording.url}>Start tapping</Button>
          </>
        )}
        {taps && (
          <>
            <p>Press Space, or the button, as each word begins.</p>
            <Button variant="primary" autoFocus onClick={tap}>{list[taps.length]}</Button>
            <span className="nk-small nk-quiet">{taps.length} of {list.length}</span>
            <Button onClick={() => stop(taps)}>Stop here</Button>
          </>
        )}
        {recording?.url && <audio ref={audio} src={recording.url} onEnded={() => taps && stop(taps)} />}
        {problem && <p className="status-error nk-small" role="alert">{problem}</p>}
      </div>
    </Dialog>
  );
}
