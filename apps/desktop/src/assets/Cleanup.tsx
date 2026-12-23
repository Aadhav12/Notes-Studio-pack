// The cleanup editor (SPEC 7): delete stray strokes, reorder, merge, and fix colour areas.
import { useEffect, useState } from "react";
import { mergeStrokes, moveStroke, paintRegion, removeRegion, removeStrokes, reverseStroke, type Art } from "@notes/assets";
import { svgPath, type AssetData, type Look } from "@notes/engine";
import { swatchColor, swatchName, swatchOf, swatches } from "@notes/tokens";
import { Button, Select } from "@notes/ui";

const SWATCHES = swatches.map((value) => ({ value, label: swatchName(value) }));

export function Cleanup({ data, look, onSave }: { data: AssetData; look: Look; onSave(next: AssetData): void }) {
  const shade = (color: string) => swatchColor(swatchOf(color), look.paper, look.pen);
  const [history, setHistory] = useState<Art[]>([data]);
  const [picked, setPicked] = useState<number[]>([]);
  const [region, setRegion] = useState<number | null>(null);
  useEffect(() => {
    setHistory([data]);
    setPicked([]);
    setRegion(null);
  }, [data]);
  const art = history.at(-1)!;
  const change = (next: Art, keep: number[] = []) => {
    setHistory((h) => [...h, next]);
    setPicked(keep);
    setRegion(null);
  };
  const one = picked.length === 1 ? picked[0]! : null;
  const pick = (i: number, adding: boolean) => {
    setRegion(null);
    setPicked((list) => (!adding ? [i] : list.includes(i) ? list.filter((x) => x !== i) : [...list, i]));
  };
  const move = (by: -1 | 1) => {
    const moved = moveStroke(art, one!, by);
    change(moved.art, [moved.at]);
  };
  const strokes = art.strokes ?? [], regions = art.regions ?? [];
  const thin = Math.max(data.width, data.height) / 300;

  return (
    <section>
      <h3 className="nk-caps">Clean up</h3>
      <p className="nk-small nk-quiet">Click a stroke to pick it, shift-click to pick more. Strokes are drawn in number order. The picture's colours become shades of your pen; click an area to choose another shade.</p>
      <svg className="cleanup" viewBox={`-4 -4 ${data.width + 8} ${data.height + 8}`} role="group" aria-label="Strokes and colour areas">
        {regions.map((r, i) => (
          <path key={`r${i}`} d={r.rings.map((ring) => svgPath(ring, true)).join("")} fill={shade(r.color)} fillRule="evenodd" className={region === i ? "picked" : ""} onClick={() => { setPicked([]); setRegion(i); }} />
        ))}
        {strokes.map((s, i) => (
          <g key={i} className={picked.includes(i) ? "picked" : ""} onClick={(e) => pick(i, e.shiftKey)}>
            <path d={svgPath(s)} className="hit" strokeWidth={thin * 6} />
            <path d={svgPath(s)} className="line" strokeWidth={thin} style={art.inks?.[i] && !picked.includes(i) ? { stroke: shade(art.inks[i]!) } : undefined} />
            {picked.includes(i) && <><circle cx={s[0]![0]} cy={s[0]![1]} r={thin * 2} /><text x={s[0]![0] + thin * 3} y={s[0]![1]} fontSize={thin * 8}>{i + 1}</text></>}
          </g>
        ))}
      </svg>
      <div className="row">
        <Button disabled={!picked.length && region === null} onClick={() => change(region !== null ? removeRegion(art, region) : removeStrokes(art, picked))}>Delete picked</Button>
        <Button disabled={one === null || one === 0} onClick={() => move(-1)}>Draw earlier</Button>
        <Button disabled={one === null || one === strokes.length - 1} onClick={() => move(1)}>Draw later</Button>
        <Button disabled={one === null} onClick={() => change(reverseStroke(art, one!), [one!])}>Turn round</Button>
        <Button disabled={picked.length < 2} onClick={() => change(mergeStrokes(art, picked), [Math.min(...picked)])}>Join</Button>
        {region !== null && regions[region] && (
          <Select label="Colour" value={swatchOf(regions[region]!.color)} options={SWATCHES} onChange={(swatch) => { change(paintRegion(art, region, swatch)); setRegion(region); }} />
        )}
      </div>
      <div className="row">
        <Button disabled={history.length < 2} onClick={() => { setHistory((h) => h.slice(0, -1)); setPicked([]); setRegion(null); }}>Undo</Button>
        <Button variant="primary" disabled={history.length < 2} onClick={() => onSave({ ...data, ...art })}>Save changes</Button>
        <span className="nk-small nk-quiet">{strokes.length} strokes{regions.length ? `, ${regions.length} colour areas` : ""}</span>
      </div>
    </section>
  );
}
