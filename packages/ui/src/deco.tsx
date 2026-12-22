import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { box, random, svgPath, type Random, type Stroke } from "@notes/engine";

export interface Path {
  stroke: Stroke;
  cls?: string;
  closed?: boolean;
}

/** An SVG that fills its parent and redraws its pen strokes when the parent changes size. */
export function Deco({ draw, className = "", seed }: { draw: (w: number, h: number, r: Random) => Path[]; className?: string; seed?: string }) {
  const id = useId();
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  useLayoutEffect(() => {
    const el = ref.current!.parentElement!;
    const measure = () => {
      const w = el.clientWidth, h = el.clientHeight;
      setSize((old) => (old[0] === w && old[1] === h ? old : [w, h]));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, []);
  const [w, h] = size;
  const paths = w && h ? draw(w, h, random(seed ?? id)) : [];
  return (
    <svg ref={ref} className={`nk-deco ${className}`} aria-hidden="true">
      {paths.map((p, i) => (
        <path key={i} d={svgPath(p.stroke, p.closed)} className={p.cls} pathLength={1} />
      ))}
    </svg>
  );
}

export function Frame({ children, className = "", cls }: { children: ReactNode; className?: string; cls?: string }) {
  return (
    <span className={`nk-frame ${className}`}>
      <Deco draw={(w, h, r) => [{ stroke: boxStroke(r, w, h), cls }]} />
      {children}
    </span>
  );
}

export const boxStroke = (r: Random, w: number, h: number) => box(r, 1, 1, w - 2, h - 2, 1.4);
