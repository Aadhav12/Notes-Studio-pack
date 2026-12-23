// A ruled strip where every animation is a highlighter bar and the current moment a red pen mark.
import { useMemo } from "react";
import type { Movie } from "@notes/engine";
import { CLEAR } from "@notes/engine/model.ts";
import type { Recording } from "../narration/useNarration.ts";

interface Bar { key: string; start: number; end: number; label: string; loc: number | undefined; lane: number }

/** One bar per effect on a node (a move changes x and y, but is one bar), packed into lanes. */
function bars(movie: Movie): Bar[] {
  const seen = new Map<string, Bar>();
  for (const e of movie.entries) {
    if (e.effect === CLEAR) continue;
    const key = `${e.node} ${e.effect} ${e.start}`;
    if (!seen.has(key)) seen.set(key, { key, start: e.start, end: e.start + e.duration, label: `${e.effect} ${movie.nodes[e.node]!.name}`, loc: e.locs[0], lane: 0 });
  }
  const lanes: number[] = [];
  return [...seen.values()].sort((a, b) => a.start - b.start).map((bar) => {
    let lane = lanes.findIndex((end) => end <= bar.start + 1e-9);
    if (lane < 0) lane = lanes.length;
    lanes[lane] = Math.max(bar.end, bar.start + 0.05);
    return { ...bar, lane };
  });
}

export function TimelineStrip({ movie, recording, time, onPick, onSeek }: { recording: Recording | null; movie: Movie | null; time: number; onPick(line: number, time: number): void; onSeek(time: number): void }) {
  const list = useMemo(() => (movie ? bars(movie) : []), [movie]);
  const duration = Math.max(1, movie?.duration ?? 0);
  const percent = (t: number) => `${(t / duration) * 100}%`;
  const step = [0.5, 1, 2, 5, 10, 15, 30, 60, 120].find((s) => duration / s <= 16) ?? 300;
  const lanes = Math.max(3, ...list.map((b) => b.lane + 1));

  return (
    <div className="timeline" aria-label="Timeline">
      <div className="timeline-track">
        <input className="timeline-seek" type="range" aria-label="Time shown, in seconds" min={0} max={duration} step={0.01} value={Math.min(time, duration)} onChange={(e) => onSeek(Number(e.target.value))} />
        {Array.from({ length: Math.floor(duration / step) + 1 }, (_, i) => (
          <span key={i} className="timeline-tick nk-small nk-quiet" style={{ left: percent(i * step) }}>{i * step}s</span>
        ))}
        {movie?.scenes && (
          <div className="timeline-scenes">
            {movie.scenes.map((scene, i) => (
              <button key={i} type="button" className="timeline-scene nk-small" style={{ left: percent(scene.start), width: percent(scene.end - scene.start) }} title={`${scene.name}, ${scene.start.toFixed(2)} to ${scene.end.toFixed(2)} s`} onClick={() => onSeek(scene.start)}>
                {scene.name}
              </button>
            ))}
          </div>
        )}
        {recording && (
          <div className="timeline-narration">
            <svg viewBox={`0 0 ${duration} 2`} preserveAspectRatio="none" aria-hidden="true">
              {recording.peaks.map((p, i) => {
                const x = (i / recording.peaks.length) * recording.duration;
                return <line key={i} x1={x} x2={x} y1={1 - p} y2={1 + p + 0.02} />;
              })}
            </svg>
            {recording.words.map((w, i) => (
              <button key={i} type="button" className="timeline-word nk-small" style={{ left: percent(w.start), width: percent(w.end - w.start) }} title={`${w.text}, ${w.start.toFixed(2)} s`} onClick={() => onSeek(w.start)}>
                {w.text}
              </button>
            ))}
          </div>
        )}
        <div className="timeline-lanes" style={{ height: lanes * 24 }}>
          {list.map((bar) => (
            <button
              key={bar.key}
              type="button"
              className="timeline-bar"
              style={{ left: percent(bar.start), width: percent(bar.end - bar.start), top: bar.lane * 24 }}
              title={`${bar.label}, ${bar.start.toFixed(2)} to ${bar.end.toFixed(2)} s`}
              onClick={() => bar.loc !== undefined && onPick(movie!.locs[bar.loc]!.line, bar.end)}
            >
              {bar.label}
            </button>
          ))}
        </div>
        <span className="timeline-now" style={{ left: percent(Math.min(time, duration)) }} aria-hidden="true" />
      </div>
    </div>
  );
}
