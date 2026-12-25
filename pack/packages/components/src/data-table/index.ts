import { focusOn, hide, item } from "../actions.ts";
import type { NodeHandle } from "@notes/engine/build.ts";
import { group, line, rect, text, all } from "@notes/engine/studio.ts";
import { component, need, scale, stacked, type Common } from "../component.ts";

export interface DataTableProps extends Common {
  columns: string[];
  rows: (string | number)[][];
  /** Index of a row to tint. */
  highlight?: number;
  caption?: string;
}

export function dataTable(props: DataTableProps) {
  need(props.columns, "dataTable() columns");
  need(props.rows, "dataTable() rows");
  const { size, u } = scale(props);
  const padX = 0.9 * size, padY = 0.5 * size;
  const table = [props.columns, ...props.rows.map((r) => props.columns.map((_, j) => String(r[j] ?? "")))];
  const cells = table.map((row, i) => row.map((value, j) => text(value, { size, color: i === 0 || j === 0 ? "ink" : "text" })));
  const widths = props.columns.map((_, j) => Math.max(...cells.map((row) => row[j]!.width)) + 2 * padX);
  const xs = widths.reduce((all, w) => [...all, all.at(-1)! + w], [0]);
  const ys = [0];
  for (const row of cells) {
    const y = ys.at(-1)!;
    row.forEach((cell, j) => {
      cell.data.x = j === 0 ? xs[j]! + padX : xs[j]! + (widths[j]! - cell.width) / 2;
      cell.data.y = y + padY;
    });
    ys.push(stacked(row) + padY);
  }
  const width = xs.at(-1)!, height = ys.at(-1)!;
  // The lines drift and their ends just cross at the corners, as ruled by hand.
  const over = 3 * u;
  const across = ys.map((y) => line([-over, y], [width + over, y]));
  const down = xs.map((x) => line([x, -over], [x, height + over]));
  const marked = props.highlight !== undefined && props.rows[props.highlight] ? props.highlight + 1 : null;
  const tints = props.rows.map((_, i) => rect(0, ys[i + 1]!, width, ys[i + 2]! - ys[i + 1]!, { fill: "tint", color: "tint" }));
  tints.forEach(hide);
  const rows = cells.map((row, i) => group(
    [...(i === marked ? [rect(0, ys[i]!, width, ys[i + 1]! - ys[i]!, { fill: "tint", color: "tint" })] : []), ...row],
    { name: i ? `row ${i}` : "headings" },
  ));
  const caption = props.caption ? text(props.caption, { size: size * 0.85, color: "quiet", at: [0, height + 10 * u] }) : null;
  const grid = [...across, ...down];
  const node = component("table", props, [...tints, ...(marked ? [rows[marked]!] : []), ...grid, ...rows.filter((_, i) => i !== marked), ...(caption ? [caption] : [])], { grid, rows, caption }, tints);
  let lit: number | null = null;
  return Object.assign(node, {
    /** Tints a row of values, moving the tint from the last one. */
    highlight: (row: number, seconds = 0.5) => {
      const old = lit;
      lit = item(row, tints.length, "row");
      return all(...(old === null || old === row ? [] : [tints[old]!.erase(seconds)]), tints[row]!.write(seconds));
    },
    focus: focusOn(rows.slice(1), "row"),
  });
}
