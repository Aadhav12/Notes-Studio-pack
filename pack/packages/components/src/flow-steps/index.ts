import { each, extra, focusOn } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { arrow, group, rect, text, all } from "@notes/engine/studio.ts";
import { component, need, scale, type Common } from "../component.ts";

export interface FlowStepsProps extends Common {
  items: string[];
  /** Boxes move to a new row past this width. */
  width?: number;
}

export function flowSteps(props: FlowStepsProps) {
  need(props.items, "flowSteps()");
  const { size, u } = scale(props);
  const limit = props.width ?? 860 * u, padX = 0.9 * size, padY = 0.5 * size, reach = 56 * u, gap = 0.7 * size;
  const made = props.items.map((value) => {
    const single = text(value, { size });
    const body = single.width > 14 * size ? text(value, { size, width: 14 * size, align: "center" }) : single;
    return { body, w: body.width + 2 * padX, h: body.height + 2 * padY };
  });
  const tall = Math.max(...made.map((m) => m.h));
  let x = 0, y = 0;
  const boxes: NodeHandle[] = [], arrows: NodeHandle[] = [], drawn: NodeHandle[] = [];
  const frames: [number, number, number, number][] = [];
  made.forEach(({ body, w, h }, i) => {
    if (i) {
      if (x + reach + 2 * gap + w > limit) {
        x = 0;
        y += tall + gap * 2;
      } else x += gap;
      const mid = y + tall / 2;
      const link = arrow([[x, mid], [x + reach / 2, mid - 3 * u], [x + reach, mid]]);
      arrows.push(link);
      drawn.push(link);
      x += reach + gap;
    }
    const top = y + (tall - h) / 2;
    frames.push([x, top, w, h]);
    body.data.x = x + padX;
    body.data.y = top + padY;
    const node = group([rect(x, top, w, h, { fill: "tint", color: "tint" }), body], { name: `step ${i + 1}` });
    boxes.push(node);
    drawn.push(node);
    x += w;
  });
  const node = component("flow", props, drawn, { boxes, arrows });
  const next = each(boxes.length, "box");
  let lit: NodeHandle | null = null;
  return Object.assign(node, {
    /** Outlines the box you are at: the one with this number, or the next. */
    highlight: (index?: number, seconds?: number) => {
      const [bx, by, w, h] = frames[next(index)]!;
      const old = lit;
      lit = extra(node, rect(bx, by, w, h, { color: "ink" }));
      return all(...(old ? [old.fadeTo(0)] : []), lit.write(seconds));
    },
    focus: focusOn(boxes, "box"),
  });
}
