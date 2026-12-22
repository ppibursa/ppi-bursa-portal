// Spreadsheet-style column filters: click a column head, search or tick the values to keep.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useT } from "../lib/i18n";
import type { XRow } from "./sheet";

export type TCol = {
  k: keyof XRow;
  h: string;
  px: number;
  val: (r: XRow) => string;       // what filters and sorting compare; "" is a blank cell
  label: (v: string) => string;   // how that value reads on screen
};
/** `vals` keeps the ticked values; with none ticked, `q` alone works as "contains". */
export type Filter = { q: string; vals: string[] };
export type Filters = Partial<Record<keyof XRow, Filter>>;
export type Sort = { k: keyof XRow; dir: 1 | -1 };

/** I/İ/ı are folded before lowercasing, accents dropped: "ILAHIYAT" finds "İlahiyat". */
export const fold = (s: string) => s.replace(/[İIı]/g, "i").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
/** Contains, ignoring case, accents and spacing (phone numbers are written in many ways). */
export function has(text: string, q: string) {
  const t = fold(text), n = fold(q.trim());
  return t.includes(n) || t.replace(/\s/g, "").includes(n.replace(/\s/g, ""));
}
export const isOn = (f: Filter | undefined): f is Filter => !!f && (f.vals.length > 0 || f.q.trim() !== "");

export function filterRows(rows: XRow[], cols: TCol[], filters: Filters, except?: keyof XRow): XRow[] {
  const tests = cols.filter((c) => c.k !== except && isOn(filters[c.k])).map((c) => {
    const f = filters[c.k]!, set = new Set(f.vals);
    return (r: XRow) => (set.size ? set.has(c.val(r)) : has(c.label(c.val(r)), f.q));
  });
  return tests.length ? rows.filter((r) => tests.every((t) => t(r))) : rows;
}

const collator = new Intl.Collator("id", { numeric: true, sensitivity: "base" });
/** Blank cells always go last, whichever way the column is sorted. */
const compare = (a: string, b: string, dir: 1 | -1) => (a === b ? 0 : a === "" ? 1 : b === "" ? -1 : collator.compare(a, b) * dir);
export function sortRows(rows: XRow[], cols: TCol[], sort: Sort | null): XRow[] {
  const c = sort && cols.find((x) => x.k === sort.k);
  return c ? [...rows].sort((a, b) => compare(c.val(a), c.val(b), sort.dir)) : rows;
}

/** A small panel pinned under the button that opened it. Escape or a click elsewhere closes it. */
export function Popover({ anchor, label, width, onClose, children }: { anchor: HTMLElement; label: string; width: number; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const a = anchor.getBoundingClientRect(), h = ref.current?.offsetHeight ?? 0, w = Math.min(width, innerWidth - 16);
      setPos({ left: Math.max(8, Math.min(a.left, innerWidth - w - 8)), top: Math.max(8, Math.min(a.bottom + 4, innerHeight - h - 8)) });
    };
    place();
    const ro = new ResizeObserver(place);
    if (ref.current) ro.observe(ref.current);
    addEventListener("scroll", place, true); addEventListener("resize", place);
    return () => { ro.disconnect(); removeEventListener("scroll", place, true); removeEventListener("resize", place); };
  }, [anchor, width]);
  useEffect(() => {
    const down = (e: PointerEvent) => { const t = e.target as Node; if (!ref.current?.contains(t) && !anchor.contains(t)) onClose(); };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [anchor, onClose]);
  return createPortal(
    <div ref={ref} className="pop" role="dialog" aria-label={label} style={{ width, left: pos?.left ?? 0, top: pos?.top ?? 0, opacity: pos ? 1 : 0 }}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); anchor.focus(); } }}>{children}</div>, document.body);
}

export function ColumnMenu({ col, rows, anchor, value, sort, onChange, onSort, onClose }: {
  col: TCol; rows: XRow[]; anchor: HTMLElement; value: Filter; sort: Sort | null;
  onChange: (f: Filter) => void; onSort: (s: Sort | null) => void; onClose: () => void;
}) {
  const tr = useT();
  const [q, setQ] = useState(value.q);
  const options = useMemo(() => {
    const n = new Map<string, number>(value.vals.map((v) => [v, 0]));
    for (const r of rows) { const v = col.val(r); n.set(v, (n.get(v) ?? 0) + 1); }
    return [...n].sort(([a], [b]) => compare(a, b, 1));
    // ticking a value must not make it jump out of the list, so `rows` (every other filter applied) is enough
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, col]);
  const blank = tr("(Kosong)", "(Blank)");
  const text = (v: string) => (v === "" ? blank : col.label(v));
  const shown = q.trim() ? options.filter(([v]) => has(text(v), q)) : options;
  const picked = new Set(value.vals);
  // while values are ticked, typing only searches this list; otherwise it filters the table straight away
  const type = (s: string) => { setQ(s); onChange({ q: value.vals.length ? "" : s, vals: value.vals }); };
  const pick = (vals: string[]) => onChange({ q: vals.length ? "" : q, vals });
  const toggleSort = (dir: 1 | -1) => onSort(sort?.k === col.k && sort.dir === dir ? null : { k: col.k, dir });

  return (
    <Popover anchor={anchor} label={tr(`Filter ${col.h}`, `Filter ${col.h}`)} width={300} onClose={onClose}>
      <div className="pop-h"><b>{col.h}</b></div>
      <div className="seg pop-sort" role="group" aria-label={tr("Urutkan", "Sort")}>
        <button aria-pressed={sort?.k === col.k && sort.dir === 1} onClick={() => toggleSort(1)}>{tr("Urut A → Z", "Sort A → Z")}</button>
        <button aria-pressed={sort?.k === col.k && sort.dir === -1} onClick={() => toggleSort(-1)}>{tr("Urut Z → A", "Sort Z → A")}</button>
      </div>
      <input className="input" autoFocus placeholder={tr("Cari di kolom ini", "Search this column")} aria-label={tr("Cari di kolom ini", "Search this column")} value={q}
        onChange={(e) => type(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { onClose(); anchor.focus(); } }} />
      <div className="pop-acts">
        <button className="linkish" onClick={() => pick([...new Set([...value.vals, ...shown.map(([v]) => v)])])}>{tr("Pilih semua", "Select all")}</button>
        <button className="linkish" onClick={() => { setQ(""); onChange({ q: "", vals: [] }); }}>{tr("Hapus filter", "Clear filter")}</button>
      </div>
      <div className="pop-list">
        {shown.map(([v, n]) => (
          <label key={v}><input type="checkbox" checked={picked.has(v)} onChange={(e) => pick(e.target.checked ? [...value.vals, v] : value.vals.filter((x) => x !== v))} />
            <span className={v === "" ? "blank" : ""} title={text(v)}>{text(v)}</span><small>{n}</small></label>
        ))}
        {!shown.length && <p className="hint">{tr("Tidak ada nilai yang cocok.", "No matching values.")}</p>}
      </div>
    </Popover>
  );
}
