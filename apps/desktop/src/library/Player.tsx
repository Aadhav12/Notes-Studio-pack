// A still or a playing view of a movie, zoomed to what is in it.
import { useEffect, useMemo, useRef, useState } from "react";
import { CanvasRenderer, SCENE_HEIGHT, SCENE_WIDTH, sceneBounds, stateAt, type Look, type Movie } from "@notes/engine";
import type { FontLibrary } from "@notes/strokefont";
import { colors } from "@notes/tokens";
import { Button, Slider } from "@notes/ui";
import { drawing } from "../canvas.ts";

/** The part of the page the finished component covers. */
export function extent(movie: Movie) {
  const frame = stateAt(movie, movie.duration);
  const boxes = movie.roots.map((id) => sceneBounds(movie, frame, movie.nodes[id]!));
  const x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
}

/** Draws one moment, zoomed to the component. */
export function Picture({ movie, time, fonts, look, width, height, smallest, images }: { images?: ReadonlyMap<string, CanvasImageSource>; movie: Movie; time: number; fonts: FontLibrary; look: Look; width: number; height: number; smallest: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const full = useMemo(() => Object.assign(document.createElement("canvas"), { width: SCENE_WIDTH, height: SCENE_HEIGHT }), []);
  const renderer = useMemo(() => new CanvasRenderer(full.getContext("2d", drawing)!, fonts), [full, fonts]);
  const box = useMemo(() => extent(movie), [movie]);
  useEffect(() => {
    if (images) renderer.images = images;
    renderer.render(movie, stateAt(movie, time), look);
    const w = Math.max(box.w + 60, ((box.h + 60) * width) / height, smallest), h = (w * height) / width;
    const el = canvas.current!;
    el.width = width;
    el.height = height;
    const ctx = el.getContext("2d")!;
    ctx.fillStyle = colors[look.paper].paper;
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(full, box.x + box.w / 2 - w / 2, box.y + box.h / 2 - h / 2, w, h, 0, 0, width, height);
  }, [movie, time, look, box, renderer, full, width, height, smallest, images]);
  return <canvas ref={canvas} className="library-picture" />;
}

export function Player({ movie, fonts, look, images }: { images?: ReadonlyMap<string, CanvasImageSource>; movie: Movie; fonts: FontLibrary; look: Look }) {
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
      <Picture images={images} movie={movie} time={time} fonts={fonts} look={look} width={1280} height={720} smallest={900} />
      <div className="pen-controls">
        <Button onClick={toggle}>{playing ? "Pause" : time >= movie.duration ? "Replay" : "Play"}</Button>
        <Slider label="Time" min={0} max={movie.duration} step={0.01} value={time} onChange={(v) => { setPlaying(false); setTime(v); }} />
        <span className="nk-small">{time.toFixed(1)} / {movie.duration.toFixed(1)} s</span>
      </div>
    </div>
  );
}

