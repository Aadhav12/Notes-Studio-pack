// The one renderer for preview and export. A WebGL or Skia backend can implement Renderer later.
import { colors, roleColor, swatchColor, swatchOf, type PaperId, type PenId } from "@notes/tokens";
import type { FontLibrary } from "@notes/strokefont/font.ts";
import { revealAt } from "./reveal.ts";
import { BODY_SIZE, SCENE_HEIGHT, SCENE_WIDTH, type Movie, type NodeData } from "./model.ts";
import { penWidth, swipe as swipeOutline, type Stroke } from "./pen.ts";
import { shapePath, textPath, timed, written, type TimedPath } from "./write.ts";
import type { Frame } from "./evaluate.ts";

export interface Look { paper: PaperId; pen: PenId }

export interface Renderer {
  render(movie: Movie, frame: Frame, look: Look): void;
}

export class CanvasRenderer implements Renderer {
  /** Pictures for photo assets, by asset id. */
  images: ReadonlyMap<string, CanvasImageSource> = new Map();
  private timings = new WeakMap<NodeData, TimedPath>();

  constructor(private ctx: CanvasRenderingContext2D, private fonts: FontLibrary) {}

  render(movie: Movie, frame: Frame, look: Look): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(ctx.canvas.width / SCENE_WIDTH, 0, 0, ctx.canvas.height / SCENE_HEIGHT, 0, 0);
    ctx.fillStyle = colors[look.paper].paper;
    ctx.fillRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
    for (const id of movie.roots) this.node(movie, frame, movie.nodes[id]!, look, 1);
    ctx.restore();
  }

  /** A faint copy of one object where it is in `frame`, drawn over what is already there. */
  ghost(movie: Movie, frame: Frame, id: string, look: Look): void {
    const ctx = this.ctx;
    const node = movie.nodes[id]!;
    const parents: NodeData[] = [];
    for (let p = node.parent; p; p = movie.nodes[p]!.parent) parents.unshift(movie.nodes[p]!);
    ctx.save();
    ctx.setTransform(ctx.canvas.width / SCENE_WIDTH, 0, 0, ctx.canvas.height / SCENE_HEIGHT, 0, 0);
    for (const parent of parents) this.transform(parent, frame);
    const scale = parents.reduce((product, p) => product * frame[p.id]!.scale, 1);
    this.node(movie, frame, node, look, 0.22, scale);
    ctx.restore();
  }

  private transform(node: NodeData, frame: Frame): void {
    const ctx = this.ctx, s = frame[node.id]!;
    const [ax, ay] = node.anchor;
    ctx.translate(s.x + ax, s.y + ay);
    ctx.rotate((s.rotation * Math.PI) / 180);
    ctx.scale(s.scale, s.scale);
    ctx.translate(-ax, -ay);
  }

  private node(movie: Movie, frame: Frame, node: NodeData, outer: Look, inherited: number, parentScale = 1): void {
    // A pen colour set on a group or component carries down to its parts.
    const look = node.pen ? { ...outer, pen: node.pen } : outer;
    const s = frame[node.id]!;
    const alpha = inherited * s.opacity;
    const scale = parentScale * s.scale;
    if (!s.visible || alpha <= 0.001 || scale === 0) return;
    const ctx = this.ctx;
    ctx.save();
    this.transform(node, frame);
    ctx.globalAlpha = alpha;
    const children = node.children.map((id) => movie.nodes[id]!);
    for (const child of children) if (child.swipe) this.node(movie, frame, child, look, alpha, scale);
    if (node.swipe) this.swipe(node, s.progress, look);
    else if (node.image) this.picture(node, s.progress, look);
    else if (node.regions) this.art(node, s.progress, look, scale);
    else if (node.strokes || node.text) this.draw(node, s.progress, look, scale, s.morph);
    for (const child of children) if (!child.swipe) this.node(movie, frame, child, look, alpha, scale);
    ctx.restore();
  }

  private path(node: NodeData): TimedPath {
    let path = this.timings.get(node);
    if (!path) {
      const { text } = node;
      this.timings.set(node, (path = timed(text ? textPath(text, (weight) => this.fonts.get(text.family, weight), node.seed) : shapePath(node.strokes!))));
    }
    return path;
  }

  private draw(node: NodeData, progress: number, look: Look, scale: number, morph = 0): void {
    const ctx = this.ctx;
    const shaped = node.keys && morph > 0 ? blend([node.strokes!, ...node.keys], morph) : null;
    if (node.solid) {
      if (progress > 0) this.solid(node, shaped ?? node.strokes!, progress, look);
      return;
    }
    if (node.fill && node.strokes && progress > 0) {
      ctx.save();
      ctx.globalAlpha *= progress;
      ctx.fillStyle = roleColor(node.fill, look.paper, look.pen);
      for (const stroke of shaped ?? node.strokes) {
        trace(ctx, stroke);
        ctx.fill();
      }
      ctx.restore();
    }
    const timedPath = shaped ? timed(shapePath(shaped)) : this.path(node);
    this.textMarks(node, timedPath, progress, look);
    const color = roleColor(node.color, look.paper, look.pen);
    // One pen: scaling an object must not thicken its lines.
    ctx.lineWidth = (penWidth(BODY_SIZE) * (node.lineWidth ?? 1)) / Math.abs(scale);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    written(timedPath, progress).forEach((stroke, i) => {
      const role = timedPath.path.colors?.[i], own = node.inks?.[i];
      ctx.strokeStyle = own ? swatchColor(swatchOf(own), look.paper, look.pen) : role ? roleColor(role, look.paper, look.pen) : color;
      const fill = timedPath.path.fills?.[i];
      if (fill) return this.wiped(fill, stroke, timedPath.path.strokes[i]!, ctx.strokeStyle);
      trace(ctx, stroke);
      ctx.stroke();
    });
  }

  /** One maths symbol, uncovered from the left as its timing stroke is written. */
  private wiped(outlines: Stroke[], done: Stroke, whole: Stroke, color: string | CanvasGradient | CanvasPattern): void {
    const ctx = this.ctx;
    const [left] = whole[0]!, [right] = whole[1]!;
    // The stroke goes there and back and there: the furthest it has reached, a third at a time.
    const travelled = done.reduce((sum, p, i) => sum + (i ? Math.abs(p[0] - done[i - 1]![0]) : 0), 0);
    const share = Math.min(1, travelled / (3 * (right - left) || 1));
    ctx.save();
    if (share < 1) {
      const ys = outlines.flat().map((p) => p[1]);
      ctx.beginPath();
      ctx.rect(left - 1, Math.min(...ys) - 1, (right - left + 2) * share, Math.max(...ys) - Math.min(...ys) + 2);
      ctx.clip();
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const line of outlines) line.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.fill();
    ctx.restore();
  }

  private solid(node: NodeData, outlines: Stroke[], progress: number, look: Look): void {
    const ctx = this.ctx, { x, y, w, h } = node.bounds;
    ctx.save();
    if (progress < 1) {
      ctx.beginPath();
      ctx.rect(x - 1, y - 1, (w + 2) * progress, h + 2);
      ctx.clip();
    }
    ctx.fillStyle = roleColor(node.color, look.paper, look.pen);
    ctx.beginPath();
    for (const line of outlines) line.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.fill();
    ctx.restore();
  }

  /** A photo, as far as the marker strokes have uncovered it. */
  private picture(node: NodeData, progress: number, look: Look): void {
    const ctx = this.ctx, { id, width, height, reveal } = node.image!;
    if (progress <= 0) return;
    const image = this.images.get(id);
    if (!image) {
      ctx.strokeStyle = roleColor("quiet", look.paper, look.pen);
      ctx.strokeRect(0, 0, width, height);
      return;
    }
    const [rx, ry, rw, rh] = reveal.region ?? [0, 0, 1, 1];
    ctx.save();
    if (reveal.region) {
      // The rest of the picture shows faintly, so the part stands out.
      ctx.save();
      ctx.globalAlpha *= 0.25 * Math.min(1, progress * 4);
      ctx.drawImage(image, 0, 0, width, height);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.rect(rx * width, ry * height, rw * width, rh * height);
    ctx.clip();
    if (progress < 1) {
      ctx.translate(rx * width, ry * height);
      ctx.beginPath();
      for (const band of revealAt(rw * width, rh * height, reveal, node.seed, progress)) polygon(ctx, band.polygon);
      ctx.clip();
      ctx.translate(-rx * width, -ry * height);
    }
    ctx.drawImage(image, 0, 0, width, height);
    ctx.restore();
  }

  /** Imported art with colour: outlines first, then each area brushed in, biggest first. */
  private art(node: NodeData, progress: number, look: Look, scale: number): void {
    const ctx = this.ctx, regions = node.regions!;
    const drawn = node.strokes!.length ? 0.6 : 0;
    const filled = Math.max(0, (progress - drawn) / (1 - drawn));
    const boxes = regions.map((r) => {
      const points = r.rings.flat();
      const x = Math.min(...points.map((p) => p[0])), y = Math.min(...points.map((p) => p[1]));
      return { x, y, w: Math.max(...points.map((p) => p[0])) - x, h: Math.max(...points.map((p) => p[1])) - y };
    });
    const weights = boxes.map((b) => Math.sqrt(b.w * b.h) + 1);
    const total = weights.reduce((a, b) => a + b, 0);
    let spent = 0;
    regions.forEach((region, i) => {
      const part = Math.min(1, Math.max(0, (filled * total - spent) / weights[i]!));
      spent += weights[i]!;
      if (part <= 0) return;
      const box = boxes[i]!;
      ctx.save();
      ctx.beginPath();
      for (const ring of region.rings) polygon(ctx, ring);
      ctx.fillStyle = swatchColor(swatchOf(region.color), look.paper, look.pen);
      if (part < 1) {
        ctx.clip("evenodd");
        ctx.translate(box.x, box.y);
        ctx.beginPath();
        for (const band of revealAt(box.w, box.h, { strokes: 8 }, `${node.seed} ${i}`, part)) polygon(ctx, band.polygon);
        ctx.fill();
      } else ctx.fill("evenodd");
      ctx.restore();
    });
    if (node.strokes!.length) this.draw(node, drawn ? Math.min(1, progress / drawn) : progress, look, scale);
  }

  /** Each ==highlight== follows the pen along the words it lies under. */
  private textMarks(node: NodeData, { path, times, total }: TimedPath, progress: number, look: Look): void {
    node.text?.marks.forEach((mark, i) => {
      const span = path.marks?.[i];
      if (!span) return;
      const start = times[span.first]![0]!, end = times[span.last]!.at(-1)!;
      const done = progress >= 1 ? 1 : (progress * total - start) / (end - start || 1);
      if (done <= 0) return;
      const ctx = this.ctx;
      ctx.save();
      if (done < 1) {
        ctx.beginPath();
        ctx.rect(mark.x - 12, mark.y - 6, (mark.w + 24) * done, mark.h + 12);
        ctx.clip();
      }
      ctx.fillStyle = roleColor("tint", look.paper, look.pen);
      trace(ctx, swipeOutline(`${node.seed} ${i}`, mark.x - 5, mark.y, mark.w + 10, mark.h));
      ctx.fill();
      ctx.restore();
    });
  }

  /** The highlighter moves left to right, one line after another. */
  private swipe(node: NodeData, progress: number, look: Look): void {
    const ctx = this.ctx;
    const spans = node.strokes!.map((stroke) => {
      const xs = stroke.map((p) => p[0]), ys = stroke.map((p) => p[1]);
      return { stroke, x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    });
    let left = progress * spans.reduce((sum, s) => sum + s.w, 0);
    ctx.fillStyle = roleColor("tint", look.paper, look.pen);
    for (const { stroke, x, y, w, h } of spans) {
      if (left <= 0) break;
      ctx.save();
      if (left < w) {
        ctx.beginPath();
        ctx.rect(x, y, left, h);
        ctx.clip();
      }
      trace(ctx, stroke);
      ctx.fill();
      ctx.restore();
      left -= w;
    }
  }
}

function trace(ctx: CanvasRenderingContext2D, stroke: Stroke): void {
  ctx.beginPath();
  ctx.moveTo(stroke[0]![0], stroke[0]![1]);
  for (let i = 1; i < stroke.length; i++) ctx.lineTo(stroke[i]![0], stroke[i]![1]);
}

/** The shape `at` steps along a list of shapes that have the same strokes and points. */
function blend(shapes: Stroke[][], at: number): Stroke[] {
  const i = Math.min(shapes.length - 1, Math.max(0, Math.floor(at))), t = at - i;
  const a = shapes[i]!, b = shapes[i + 1] ?? a;
  return a.map((stroke, s) => stroke.map(([x, y], p) => {
    const q = b[s]?.[p] ?? [x, y];
    return [x + (q[0] - x) * t, y + (q[1] - y) * t];
  }));
}

function polygon(ctx: CanvasRenderingContext2D, points: [number, number][]): void {
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}
