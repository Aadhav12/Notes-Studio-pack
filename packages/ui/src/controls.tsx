import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { cornerTick, line, ring, sketchBox, smooth, swipe, box } from "@notes/engine";
import { Deco, Frame, boxStroke } from "./deco.tsx";
import { Icon } from "./icons.tsx";

export function Panel({ children, className = "", label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <section className={`nk-panel ${className}`} aria-label={label}>
      <Deco draw={(w, h, r) => [{ stroke: box(r, 3, 3, w - 6, h - 6, 2) }]} />
      {children}
    </section>
  );
}

export function Divider({ vertical = false }: { vertical?: boolean }) {
  return (
    <div role="separator" aria-orientation={vertical ? "vertical" : "horizontal"} className={`nk-divider${vertical ? " nk-divider-v" : ""}`}>
      <Deco draw={(w, h, r) => [{ cls: "nk-rule", stroke: vertical ? line(r, [w / 2, 3], [w / 2, h - 3]) : line(r, [3, h / 2], [w - 3, h / 2]) }]} />
    </div>
  );
}

export type ButtonVariant = "primary" | "secondary" | "toggle";

/** Main actions get a highlighter swipe, the rest a pen underline. A toggle is swiped while pressed. */
export function Button({ variant = "secondary", children, className = "", ...props }: { variant?: ButtonVariant } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const seed = useId();
  return (
    <button type="button" {...props} className={`nk-button ${className}`}>
      <Deco
        draw={(w, h, r) =>
          variant === "secondary"
            ? [{ cls: "nk-ink", stroke: line(r, [8, h - 3], [w - 8, h - 4], 1.2) }]
            : [{ cls: "nk-tint", closed: true, stroke: swipe(seed, 5, h * 0.18, w - 10, h * 0.66) }]
        }
      />
      {children}
    </button>
  );
}

interface CheckProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  disabled?: boolean;
}

export function Checkbox({ checked, onChange, label, disabled }: CheckProps) {
  return (
    <label className="nk-check">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="nk-mark">
        <Deco draw={(_w, _h, r) => [{ stroke: sketchBox(r, 2, 4, 16) }, ...(checked ? [{ cls: "nk-ink", stroke: cornerTick(2, 4, 16) }] : [])]} />
      </span>
      {label}
    </label>
  );
}

export function Toggle({ checked, onChange, label, disabled }: CheckProps) {
  return (
    <label className="nk-check nk-toggle">
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="nk-mark">
        <Deco
          draw={(w, h, r) => [
            ...(checked ? [{ cls: "nk-tint", closed: true, stroke: box(r, 1, 3, w - 2, h - 6, 1) }] : []),
            { stroke: box(r, 1, 3, w - 2, h - 6, 1) },
            { cls: checked ? "nk-ink" : "", stroke: ring(r, checked ? w - 10 : 10, h / 2, 5) },
          ]}
         
        />
      </span>
      {label}
    </label>
  );
}

export function Slider({ value, onChange, min = 0, max = 100, step = 1, label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string }) {
  const at = (value - min) / (max - min || 1);
  return (
    <div className="nk-slider">
      <Deco
        draw={(w, h, r) => {
          const x = 8 + (w - 16) * at;
          return [{ stroke: line(r, [3, h / 2], [w - 3, h / 2]) }, { cls: "nk-dot", closed: true, stroke: ring(r, x, h / 2, 6, 0, 6.28) }];
        }}
      />
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

export function TextField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="nk-field">
      <span className="nk-small nk-quiet">{label}</span>
      <Frame>
        <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      </Frame>
    </label>
  );
}

/** A drop-down list on its own slip of paper, in place of the system's. */
export function Select<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: readonly { value: T; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const items = () => [...root.current!.querySelectorAll<HTMLButtonElement>('[role="option"]')];
  useEffect(() => {
    if (!open) return;
    (items()[options.findIndex((o) => o.value === value)] ?? items()[0])?.focus();
    const away = (e: PointerEvent) => !root.current!.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const close = () => {
    setOpen(false);
    root.current!.querySelector("button")!.focus();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault(); // or a dialog around it would close too
      return close();
    }
    if (e.key === "Tab") return setOpen(false);
    const list = items();
    const next = step(e.key, list.indexOf(document.activeElement as HTMLButtonElement), list.length, "ArrowUp", "ArrowDown");
    if (next === null) return;
    e.preventDefault();
    list[next]!.focus();
  };
  return (
    <div className="nk-field nk-select" ref={root} onKeyDown={onKeyDown}>
      <span className="nk-small nk-quiet" id={id}>{label}</span>
      <Frame>
        <button type="button" className="nk-select-button" aria-haspopup="listbox" aria-expanded={open} aria-labelledby={`${id} ${id}-value`} onClick={() => setOpen(!open)}>
          <span id={`${id}-value`}>{options.find((o) => o.value === value)?.label}</span>
          <Icon name="chevron" />
        </button>
      </Frame>
      {open && (
        <Note className="nk-menu nk-options" role="listbox">
          {options.map((o) => (
            <Button key={o.value} variant="primary" role="option" aria-selected={o.value === value} tabIndex={-1} onClick={() => { close(); onChange(o.value); }}>
              {o.label}
            </Button>
          ))}
        </Note>
      )}
    </div>
  );
}

/** Index to move to for an arrow, Home or End key, or null for any other key. */
function step(key: string, index: number, count: number, back: string, forward: string): number | null {
  if (key === back) return (index - 1 + count) % count;
  if (key === forward) return (index + 1) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: readonly { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next = step(e.key, tabs.findIndex((t) => t.value === value), tabs.length, "ArrowLeft", "ArrowRight");
    if (next === null) return;
    e.preventDefault();
    onChange(tabs[next]!.value);
    e.currentTarget.querySelectorAll("button")[next]!.focus();
  };
  return (
    <div role="tablist" aria-label={label} className="nk-tabs" onKeyDown={onKeyDown}>
      {tabs.map((t) => (
        <Button key={t.value} variant="primary" role="tab" aria-selected={t.value === value} tabIndex={t.value === value ? 0 : -1} onClick={() => onChange(t.value)}>
          {t.label}
        </Button>
      ))}
    </div>
  );
}

function Note({ className, children, ...props }: { className: string; children: ReactNode; role?: string; id?: string; onKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void }) {
  return (
    <div className={`nk-note-box ${className}`} {...props}>
      <Deco draw={(w, h, r) => [{ stroke: boxStroke(r, w, h) }]} />
      {children}
    </div>
  );
}

export function Menu({ label, items }: { label: ReactNode; items: { label: string; onSelect: () => void }[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const buttons = () => [...root.current!.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
  useEffect(() => {
    if (!open) return;
    buttons()[0]?.focus();
    const away = (e: PointerEvent) => !root.current!.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const close = () => {
    setOpen(false);
    root.current!.querySelector("button")!.focus();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") return close();
    if (e.key === "Tab") return setOpen(false);
    const list = buttons();
    const next = step(e.key, list.indexOf(document.activeElement as HTMLButtonElement), list.length, "ArrowUp", "ArrowDown");
    if (next === null) return;
    e.preventDefault();
    list[next]!.focus();
  };
  return (
    <div className="nk-menu-wrap" ref={root}>
      <Button aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        {label}
        <Icon name="chevron" />
      </Button>
      {open && (
        <Note className="nk-menu" role="menu" onKeyDown={onKeyDown}>
          {items.map((item) => (
            <Button key={item.label} variant="primary" role="menuitem" tabIndex={-1} onClick={() => { close(); item.onSelect(); }}>
              {item.label}
            </Button>
          ))}
        </Note>
      )}
    </div>
  );
}

export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span className="nk-tip-wrap" aria-describedby={open ? id : undefined} onPointerEnter={() => setOpen(true)} onPointerLeave={() => setOpen(false)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      {children}
      {open && <Note className="nk-tip nk-small" role="tooltip" id={id}>{text}</Note>}
    </span>
  );
}

export function Dialog({ open, onClose, title, children, actions }: { open: boolean; onClose: () => void; title: string; children: ReactNode; actions: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog ref={ref} className="nk-dialog" aria-labelledby={id} onClose={onClose}>
      {open && (
        <>
          {/* The paper is filled inside the pen line, so nothing shows outside it. */}
          <Deco
            className="nk-draw"
            draw={(w, h, r) => {
              const stroke = box(r, 4, 4, w - 8, h - 8, 2.4);
              return [{ cls: "nk-paper", closed: true, stroke }, { stroke }];
            }}
          />
          <h2 className="nk-caps" id={id}>{title}</h2>
          <div>{children}</div>
          <div className="nk-dialog-actions">{actions}</div>
        </>
      )}
    </dialog>
  );
}

/** A closed black-pen grid whose lines drift a little and just cross at the corners. */
export function Table({ columns, rows, caption }: { columns: string[]; rows: string[][]; caption: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState<{ x: number[]; y: number[] }>({ x: [], y: [] });
  useEffect(() => {
    const table = wrap.current!.querySelector("table")!;
    const measure = () => {
      const cells = [...table.rows[0]!.cells], lines = [...table.rows];
      const last = cells[cells.length - 1]!;
      const x = [...cells.map((c) => c.offsetLeft), last.offsetLeft + last.offsetWidth].map((v) => table.offsetLeft + v);
      const y = [...lines.map((r) => r.offsetTop), table.tBodies[0]!.offsetTop + table.tBodies[0]!.offsetHeight].map((v) => table.offsetTop + v);
      setEdges({ x, y });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(table);
    document.fonts.ready.then(measure);
    return () => observer.disconnect();
  }, [columns, rows]);
  return (
    <div className="nk-table-wrap" ref={wrap}>
      <table className="nk-table">
        <caption className="nk-sr">{caption}</caption>
        <thead><tr>{columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
      </table>
      <Deco
        draw={(_w, _h, r) => {
          const { x, y } = edges;
          if (!x.length) return [];
          const over = () => 2 + Math.abs(r.noise(3));
          return [
            ...y.map((v) => ({ stroke: line(r, [x[0]! - over(), v], [x[x.length - 1]! + over(), v], 1.6) })),
            ...x.map((v) => ({ stroke: line(r, [v, y[0]! - over()], [v, y[y.length - 1]! + over()], 1.4) })),
          ];
        }}
      />
    </div>
  );
}

/** An item taped to the page with its handwritten name. */
export function AssetTile({ name, children, onClick }: { name: string; children?: ReactNode; onClick?: () => void }) {
  return (
    <button type="button" className="nk-asset" onClick={onClick}>
      <Deco
        seed={name}
        draw={(w, h, r) => [
          { stroke: box(r, 4, 10, w - 8, h - 14, 1.6) },
          { cls: "nk-tint", closed: true, stroke: swipe(`tape ${name}`, w / 2 - 22, 2 + r.noise(2), 44, 15) },
          { cls: "nk-rule", stroke: smooth([[w / 2 - 18, 9], [w / 2, 8], [w / 2 + 18, 10]]) },
        ]}
      />
      <span className="nk-asset-art">{children}</span>
      <span className="nk-small">{name}</span>
    </button>
  );
}
