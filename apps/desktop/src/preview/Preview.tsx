// A still of one moment, with the layout aids drawn over it.
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { CanvasRenderer, SCENE_HEIGHT, SCENE_WIDTH, hitTest, isShown, sceneBounds, stateAt, type Look, type Movie, type NodeData, type Point } from "@notes/engine";
import type { FontLibrary } from "@notes/strokefont";
import { drawing } from "../canvas.ts";
import { colors, spacing } from "@notes/tokens";

export interface Aids { grid: boolean; margins: boolean; centre: boolean; names: boolean; ghosts: boolean }

interface Props {
  movie: Movie | null;
  fonts: FontLibrary | null;
  time: number;
  look: Look;
  aids: Aids;
  /** Ids picked with shift-click, to save as a component. */
  selected: string[];
  onPick(node: NodeData, adding: boolean): void;
  onDrawn(): void;
  images: ReadonlyMap<string, CanvasImageSource>;
}

const MARGIN_X = spacing["space-4"], MARGIN_Y = SCENE_HEIGHT * 0.05, GRID = 120;

export function Preview({ movie, fonts, time, look, aids, selected, onPick, onDrawn, images }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<{ point: Point; node: NodeData | null } | null>(null);
  const frame = useMemo(() => (movie ? stateAt(movie, time) : null), [movie, time]);
  const renderer = useMemo(() => (fonts ? new CanvasRenderer(canvas.current!.getContext("2d", drawing)!, fonts) : null), [fonts]);

  useEffect(() => {
    const el = stage.current!;
    const observer = new ResizeObserver(() => setWidth(Math.floor(Math.min(el.clientWidth, (el.clientHeight * SCENE_WIDTH) / SCENE_HEIGHT))));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = canvas.current!;
    if (!width || !renderer || !movie || !frame) return;
    const pixels = Math.round(width * window.devicePixelRatio);
    if (el.width !== pixels) {
      el.width = pixels;
      el.height = Math.round((pixels * SCENE_HEIGHT) / SCENE_WIDTH);
    }
    renderer.images = images;
    renderer.render(movie, frame, look);
    if (aids.ghosts) {
      const moving = new Set(movie.entries.filter((e) => e.prop !== "progress" && e.prop !== "opacity").map((e) => e.node));
      const end = stateAt(movie, movie.duration);
      for (const id of moving) if (isShown(movie, end, movie.nodes[id]!)) renderer.ghost(movie, end, id, look);
    }
    onDrawn();
  }, [width, renderer, movie, frame, look, aids.ghosts, onDrawn, images]);

  const toPoint = (e: PointerEvent): Point => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * SCENE_WIDTH, ((e.clientY - r.top) / r.height) * SCENE_HEIGHT];
  };
  const shown = movie && frame ? Object.values(movie.nodes).filter((n) => isShown(movie, frame, n)) : [];
  const ink = colors[look.paper].pens[look.pen].ink;
  const unit = width ? SCENE_WIDTH / width : 1;

  return (
    <div className="preview-stage" ref={stage}>
      <div className="preview-sheet" style={{ width, height: (width * SCENE_HEIGHT) / SCENE_WIDTH }}>
        <canvas ref={canvas} role="img" aria-label={movie ? `Still of ${movie.name} at ${time.toFixed(2)} seconds` : "Preview"} />
        <svg
          className="preview-aids"
          viewBox={`0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}`}
          style={{ color: ink, fontSize: 12 * unit }}
          onPointerMove={(e) => {
            const point = toPoint(e);
            setHover({ point, node: movie && frame ? hitTest(movie, frame, point) : null });
          }}
          onPointerLeave={() => setHover(null)}
          onPointerDown={(e) => {
            const node = movie && frame ? hitTest(movie, frame, toPoint(e)) : null;
            if (node) onPick(node, e.shiftKey);
          }}
        >
          <g className="aid-lines">
            {movie?.drawing?.size && (
              <>
                <rect x={0} y={0} width={movie.drawing.size[0]} height={movie.drawing.size[1]} strokeDasharray="12 8" />
                <text x={movie.drawing.size[0]} y={movie.drawing.size[1] + 16 * unit} textAnchor="end" fill="currentColor" stroke="none">{movie.drawing.size[0]} × {movie.drawing.size[1]}</text>
              </>
            )}
            {aids.grid && (
              <>
                {Array.from({ length: SCENE_WIDTH / GRID - 1 }, (_, i) => <path key={`x${i}`} d={`M${(i + 1) * GRID} 0V${SCENE_HEIGHT}`} opacity={0.3} />)}
                {Array.from({ length: SCENE_HEIGHT / GRID - 1 }, (_, i) => <path key={`y${i}`} d={`M0 ${(i + 1) * GRID}H${SCENE_WIDTH}`} opacity={0.3} />)}
              </>
            )}
            {aids.margins && <rect x={MARGIN_X} y={MARGIN_Y} width={SCENE_WIDTH - 2 * MARGIN_X} height={SCENE_HEIGHT - 2 * MARGIN_Y} strokeDasharray="8 6" />}
            {aids.centre && <path d={`M${SCENE_WIDTH / 2} 0V${SCENE_HEIGHT}M0 ${SCENE_HEIGHT / 2}H${SCENE_WIDTH}`} strokeDasharray="16 8" />}
          </g>
          {movie && frame && selected.filter((id) => movie.nodes[id]).map((id) => {
            const b = sceneBounds(movie, frame, movie.nodes[id]!);
            return <g key={id} className="aid-picked"><rect x={b.x - 8} y={b.y - 8} width={b.w + 16} height={b.h + 16} /></g>;
          })}
          {movie && frame && shown.map((node) => {
            const hovered = hover?.node?.id === node.id;
            // Parts of a group are labelled only on hover, so names do not print over each other.
            if (!hovered && (!aids.names || node.parent)) return null;
            const b = sceneBounds(movie, frame, node);
            return (
              <g key={node.id} className="aid-node">
                <rect x={b.x} y={b.y} width={b.w} height={b.h} opacity={hovered ? 1 : 0.5} />
                <text x={b.x} y={b.y - 4 * unit}>{hovered ? `${node.name}  ${Math.round(b.x)}, ${Math.round(b.y)}  ${Math.round(b.w)} × ${Math.round(b.h)}` : node.name}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <p className="preview-coords nk-small nk-quiet">{hover ? `x ${Math.round(hover.point[0])}, y ${Math.round(hover.point[1])}` : "Point at the picture for coordinates"}</p>
    </div>
  );
}
