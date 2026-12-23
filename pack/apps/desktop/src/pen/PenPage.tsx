// Test page for the pen: a looping player, and every letter with its stroke order.
import { useEffect, useMemo, useRef, useState } from "react";
import { CanvasRenderer, stateAt, type Movie } from "@notes/engine";
import { cuts, familyNames, type Font, type FontFamily, type FontLibrary } from "@notes/strokefont";
import { drawing } from "../canvas.ts";
import { Button, Panel, Slider, Tabs } from "@notes/ui";
import type { Settings } from "../settings.ts";
import { Builder } from "../worker/builder.ts";
import { loadFonts } from "../fonts.ts";
import { demo } from "./demo.ts";
import { componentDemo } from "./componentDemo.ts";

const scenes = { pen: demo, components: componentDemo };

export function PenPage({ settings }: { settings: Settings }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [fonts, setFonts] = useState<FontLibrary | null>(null);
  const [movie, setMovie] = useState<Movie | null>(null);
  const [error, setError] = useState("");
  const [scene, setScene] = useState<keyof typeof scenes>("pen");
  const [time, setTime] = useState(0);
  // With reduced motion the player waits to be asked.
  const [playing, setPlaying] = useState(!settings.reduceMotion);
  const renderer = useMemo(() => (fonts ? new CanvasRenderer(canvas.current!.getContext("2d", drawing)!, fonts) : null), [fonts]);

  useEffect(() => {
    void loadFonts().then(setFonts);
    const builder = new Builder((result) => (result.type === "built" ? setMovie(result.movie) : setError(result.message)));
    setMovie(null);
    setError("");
    setTime(0);
    builder.build(scenes[scene]);
    return () => builder.dispose();
  }, [scene]);

  useEffect(() => {
    if (!playing || !movie) return;
    let last = performance.now(), id = requestAnimationFrame(function tick(now) {
      const passed = (now - last) / 1000;
      last = now;
      setTime((t) => (t + Math.max(0, passed)) % movie.duration);
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [playing, movie]);

  useEffect(() => {
    if (renderer && movie) renderer.render(movie, stateAt(movie, time), settings);
  }, [renderer, movie, time, settings]);

  return (
    <div className="pen-page">
      <Panel>
        <div className="pen-player">
          <Tabs label="Scene" tabs={[{ value: "pen", label: "Pen" }, { value: "components", label: "Components" }]} value={scene} onChange={setScene} />
          <canvas ref={canvas} width={1920} height={1080} role="img" aria-label="The pen test scene playing on a loop" />
          <div className="pen-controls">
            <Button onClick={() => setPlaying(!playing)}>{playing ? "Pause" : "Play"}</Button>
            <Slider label="Time" min={0} max={movie?.duration ?? 1} step={0.01} value={time} onChange={(v) => { setPlaying(false); setTime(v); }} />
            <span className="nk-small">{time.toFixed(2)} / {(movie?.duration ?? 0).toFixed(2)} s</span>
          </div>
          {error && <p className="status-error">{error}</p>}
        </div>
      </Panel>
      {fonts && <Letters fonts={fonts} />}
    </div>
  );
}

const SAMPLE = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789&?!@%#()[]{}+-=*/.,:;'\"äéñçßœ€£°×÷";

function Letters({ fonts }: { fonts: FontLibrary }) {
  const [family, setFamily] = useState<FontFamily>("hand");
  const font = fonts.get(family, 400);
  const characters = [...SAMPLE].map((c) => (family === "caps" ? c.toUpperCase() : c));
  return (
    <Panel>
      <h2>Letters and stroke order</h2>
      <p className="nk-small nk-quiet">Each stroke starts at its dot and is numbered in writing order. The faint shape is the font the path was traced from.</p>
      <Tabs label="Font" tabs={(Object.keys(cuts) as FontFamily[]).map((value) => ({ value, label: familyNames[value] }))} value={family} onChange={setFamily} />
      <ul className="letters">
        {[...new Set(characters)].map((c) => <Letter key={family + c} font={font} character={c} />)}
      </ul>
    </Panel>
  );
}

function Letter({ font, character }: { font: Font; character: string }) {
  const glyph = font.shape(character).glyphs[0]!;
  const strokes = font.strokes(glyph.id) ?? [];
  return (
    <li>
      <svg viewBox="-250 -1000 1300 1350" role="img" aria-label={`${character}, ${strokes.length} strokes`}>
        <path d={font.outline(glyph.id)} transform="scale(1 -1)" className="letter-shape" />
        {strokes.map((s, i) => (
          <g key={i} className={i % 2 ? "letter-stroke letter-alt" : "letter-stroke"}>
            <path d={s.points.map(([x, y], k) => `${k ? "L" : "M"}${x} ${-y}`).join("")} />
            <circle cx={s.points[0]![0]} cy={-s.points[0]![1]} r={34} />
            {strokes.length > 1 && <text x={s.points[0]![0] + 45} y={-s.points[0]![1] - 30}>{i + 1}</text>}
          </g>
        ))}
      </svg>
      <span className="nk-small">{character}</span>
    </li>
  );
}
