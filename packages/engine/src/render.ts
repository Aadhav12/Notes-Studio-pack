// The one renderer for preview and export. A WebGL or Skia backend can implement Renderer later.
import { colors, roleColor, type PaperId, type PenId } from "@notes/tokens";
import type { FontLibrary } from "@notes/strokefont/font.ts";
import { BODY_SIZE, SCENE_HEIGHT, SCENE_WIDTH, type Movie, type NodeData } from "./model.ts";
import { partial, penWidth, type Stroke } from "./pen.ts";
import type { Frame } from "./evaluate.ts";

export interface Look { paper: PaperId; pen: PenId }

export interface Renderer {
  render(movie: Movie, frame: Frame, look: Look): void;
}

export class CanvasRenderer implements Renderer {
  private outlines = new Map<string, Path2D>();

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
    this.node(movie, frame, node, look, 0.22);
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

  private node(movie: Movie, frame: Frame, node: NodeData, look: Look, inherited: number): void {
    const s = frame[node.id]!;
    const alpha = inherited * s.opacity;
    if (!s.visible || alpha <= 0.001) return;
    const ctx = this.ctx;
    ctx.save();
    this.transform(node, frame);
    ctx.globalAlpha = alpha;
    if (node.strokes) this.paths(node, node.strokes, s.progress, look);
    if (node.text) this.text(node, s.progress, look);
    for (const id of node.children) this.node(movie, frame, movie.nodes[id]!, look, alpha);
    ctx.restore();
  }

  private paths(node: NodeData, strokes: Stroke[], progress: number, look: Look): void {
    const ctx = this.ctx;
    if (node.fill && progress > 0) {
      ctx.save();
      ctx.globalAlpha *= progress;
      ctx.fillStyle = roleColor(node.fill, look.paper, look.pen);
      for (const stroke of strokes) {
        trace(ctx, stroke);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.strokeStyle = roleColor(node.color, look.paper, look.pen);
    ctx.lineWidth = penWidth(BODY_SIZE);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const stroke of partial(strokes, progress)) {
      trace(ctx, stroke);
      ctx.stroke();
    }
  }

  /** Until the pen writes text (Phase 2), letters are wiped on in reading order. */
  private text(node: NodeData, progress: number, look: Look): void {
    if (progress <= 0) return;
    const ctx = this.ctx;
    const { family, weight, size, glyphs } = node.text!;
    const font = this.fonts.get(family, weight);
    const scale = size / font.unitsPerEm;
    let drawn = progress * glyphs.reduce((sum, g) => sum + g.advance, 0);
    ctx.fillStyle = roleColor(node.color, look.paper, look.pen);
    for (const g of glyphs) {
      if (drawn <= 0) break;
      const key = `${weight} ${family} ${g.id}`;
      let outline = this.outlines.get(key);
      if (!outline) this.outlines.set(key, (outline = new Path2D(font.outline(g.id))));
      ctx.save();
      ctx.translate(g.x, g.y);
      if (progress < 1 && drawn < g.advance) {
        ctx.beginPath();
        ctx.rect(-size * 0.2, -size * 1.2, size * 0.2 + drawn, size * 1.8);
        ctx.clip();
      }
      ctx.scale(scale, -scale);
      ctx.fill(outline);
      ctx.restore();
      drawn -= g.advance;
    }
  }
}

function trace(ctx: CanvasRenderingContext2D, stroke: Stroke): void {
  ctx.beginPath();
  ctx.moveTo(stroke[0]![0], stroke[0]![1]);
  for (let i = 1; i < stroke.length; i++) ctx.lineTo(stroke[i]![0], stroke[i]![1]);
}
