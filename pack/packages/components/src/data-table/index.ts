import type { NodeHandle } from "@notes/engine/build.ts";
import { group, line, rect, text } from "@notes/engine/studio.ts";
import { component, need, scale, stacked, type Common, type Component } from "../component.ts";

export interface DataTableProps extends Common {
  columns: string[];
  rows: (string | number)[][];
  /** Index of a row to tint. */
  highlight?: number;
  caption?: string;
}

export function dataTable(props: DataTableProps): Component<{ grid: NodeHandle[]; rows: NodeHandle[]; caption: NodeHandle | null }> {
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
  const rows = cells.map((row, i) => group(
    [...(i === marked ? [rect(0, ys[i]!, width, ys[i + 1]! - ys[i]!, { fill: "tint", color: "tint" })] : []), ...row],
    { name: i ? `row ${i}` : "headings" },
  ));
  const caption = props.caption ? text(props.caption, { size: size * 0.85, color: "quiet", at: [0, height + 10 * u] }) : null;
  const grid = [...across, ...down];
  return component("table", props, [...(marked ? [rows[marked]!] : []), ...grid, ...rows.filter((_, i) => i !== marked), ...(caption ? [caption] : [])], { grid, rows, caption });
}
