import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FieldInput } from "../components/FieldInput";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import { canonicalStudy, cascade } from "../lib/catalog";
import { FIELDS, GROUPS, LIFECYCLE, fieldLabel, recordValue } from "../lib/fields";
import { fmtDate, fmtDateTime, fromDMY, toDMY } from "../lib/format";
import { useLang, useT, type Lang } from "../lib/i18n";
import { supabase } from "../lib/supabase";
import { ColumnMenu, Popover, filterRows, has, isOn, sortRows, type Filter, type Filters, type Sort, type TCol } from "./ColumnMenu";
import { useAdmin } from "./ctx";
import { FilePreview, type FileRow } from "./FilePreview";
import { PageNote } from "./Shell";
import { DB, FORM, SHEET, csvRows, type XRow } from "./sheet";
import { loadRows } from "./sheet-data";
import { downloadCsv, must, portalLink, useLoad, waLink } from "./util";

type Log = { id: number; field: string; old_value: string | null; new_value: string | null; changed_by_type: string; changed_at: string };

function MemberDrawer({ id, prefill, onClose, onSaved }: { id: string | null; prefill?: Record<string, string>; onClose: () => void; onSaved: (id?: string) => void }) {
  const tr = useT();
  const { lang } = useLang();
  const toast = useToast();
  const { cfg } = useAdmin();
  const [rec, setRec] = useState<Record<string, any> | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [log, setLog] = useState<Log[]>([]);
  const [files, setFiles] = useState<FileRow[]>([]);
  const [inst, setInst] = useState<{ id: string; name: string }[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const extra = ["lifecycle", "graduation_year", "current_job", "left_city", "left_reason", "notes"];
  useEffect(() => {
    (async () => {
      setInst(await must(supabase.from("institutions").select("id,name").order("sort_order")) as { id: string; name: string }[]);
      if (!id) {
        const f: Record<string, string> = { lifecycle: "active" };
        FIELDS.forEach((x) => (f[x.key] = ""));
        extra.forEach((k) => (f[k] = f[k] ?? ""));
        setForm({ ...f, ...(prefill ?? {}) }); setRec({}); return;
      }
      const { data } = await supabase.rpc("admin_member", { p_id: id });
      const r = data as Record<string, any>;
      setRec(r);
      const f: Record<string, string> = {};
      FIELDS.forEach((x) => (f[x.key] = x.type === "identifier" ? "" : x.type === "date" ? toDMY(recordValue(r, x.key)) : recordValue(r, x.key)));
      extra.forEach((k) => (f[k] = r[k] == null ? "" : String(r[k])));
      setForm(f);
      const [lg, fl, cf] = await Promise.all([
        must(supabase.from("change_log").select("*").eq("member_id", id).order("changed_at", { ascending: false }).limit(60)),
        must(supabase.from("member_files").select("*").eq("member_id", id).order("uploaded_at", { ascending: false })),
        supabase.from("confirmations").select("member_id").eq("member_id", id).eq("period", cfg?.current_period ?? "").maybeSingle(),
      ]);
      setLog(lg as Log[]); setFiles(fl as FileRow[]); setConfirmed(!!cf.data);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function save() {
    const src = canonicalStudy(form, inst);   // "IIBF" → full faculty name, etc.
    const changes: Record<string, string | null> = {};
    const e: Record<string, string> = {};
    for (const f of FIELDS) {
      const v = (src[f.key] ?? "").trim();
      if (f.type === "identifier") {
        if (!v) continue;
        const n = v.toUpperCase().replace(/[^0-9A-Z]/g, "");
        if (f.key === "tc_kimlik" && !/^\d{11}$/.test(n)) { e[f.key] = tr("11 angka.", "11 digits."); continue; }
        if (f.key === "passport" && !/^[A-Z0-9]{6,9}$/.test(n)) { e[f.key] = tr("6–9 huruf/angka.", "6–9 letters/digits."); continue; }
        changes[f.key] = n; continue;
      }
      if (f.type === "date") {
        if (!v) { if (recordValue(rec ?? {}, f.key)) changes[f.key] = ""; continue; }
        const iso = fromDMY(v);
        if (!iso) { e[f.key] = tr("hh/bb/tttt", "dd/mm/yyyy"); continue; }
        if (iso !== recordValue(rec ?? {}, f.key)) changes[f.key] = iso;
        continue;
      }
      if (f.key === "full_name" && !v) { e[f.key] = tr("Wajib diisi.", "Required."); continue; }
      if (v !== recordValue(rec ?? {}, f.key)) changes[f.key] = v;
    }
    for (const k of extra) { const v = (src[k] ?? "").trim(); if (v !== (rec?.[k] == null ? "" : String(rec[k]))) changes[k] = v; }
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const res = id ? await supabase.rpc("admin_update_member", { p_id: id, p_changes: changes })
      : await supabase.rpc("admin_create_member", { p_data: { ...changes, full_name: src.full_name } });
    setBusy(false);
    if (res.error) {
      const m = res.error.message;
      toast(m.includes("identifier_taken") ? tr("Nomor paspor/TC sudah dipakai anggota lain.", "That passport/TC number belongs to another member.") : m.includes("invalid_email") ? tr("Format email salah.", "Invalid email.") : m, "alert", true);
      return;
    }
    toast(id ? tr("Perubahan disimpan", "Changes saved") : tr("Anggota ditambahkan", "Member added"));
    onSaved(id ? undefined : (res.data as { id: string }).id);
  }
  async function toggleConfirm(v: boolean) {
    const { error } = await supabase.rpc("admin_set_confirmed", { p_id: id, p_confirmed: v });
    if (!error) { setConfirmed(v); onSaved(); }
  }
  async function issue() {
    const { data, error } = await supabase.rpc("admin_issue_link", { p_member: id });
    if (error) { toast(error.message, "alert", true); return; }
    setLink(portalLink((data as { token: string }).token));
  }
  async function remove() {
    // Collect the member's uploads first: deleting the member cascades the file rows, not the objects in storage.
    const { data: files } = await supabase.from("member_files").select("storage_path").eq("member_id", id!);
    const { error } = await supabase.from("members").delete().eq("id", id!);
    if (error) { toast(error.message, "alert", true); return; }
    const paths = (files ?? []).map((f: { storage_path: string }) => f.storage_path);
    const gone = paths.length ? await supabase.storage.from("files").remove(paths) : { error: null };
    if (gone.error) toast(tr("Anggota dihapus, tapi berkasnya belum terhapus dari penyimpanan.", "Member deleted, but their files are still in storage."), "alert", true);
    else toast(tr("Anggota dihapus", "Member deleted"), "trash");
    onSaved(); onClose();
  }

  const set = (k: string, v: string) => setForm(cascade(form, k, v, inst));
  const fl = (k: string) => fieldLabel(k, lang);
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="drawer" role="dialog" aria-modal="true" aria-labelledby="dr-h" onKeyDown={(e) => e.key === "Escape" && onClose()}>
        <div className="drawer-h">
          <div><h2 id="dr-h">{id ? rec?.full_name ?? "…" : tr("Tambah anggota", "Add member")}</h2>{rec?.member_no && <small>No. {String(rec.member_no).padStart(4, "0")} · {LIFECYCLE.find((l) => l.v === rec.lifecycle)?.l[lang]}</small>}</div>
          <button onClick={onClose} aria-label={tr("Tutup", "Close")} autoFocus><Icon name="x" /></button>
        </div>
        {!rec ? <div className="drawer-b"><div className="spinner" /></div> : (
          <div className="drawer-b">
            {id && (
              <div className="btn-row">
                <label className="check-inline"><span className="switch"><input type="checkbox" checked={confirmed} onChange={(e) => toggleConfirm(e.target.checked)} /><span /></span>{tr(`Sudah konfirmasi ${cfg?.current_period}`, `Confirmed ${cfg?.current_period}`)}</label>
                <button className="btn ghost sm" style={{ flex: "0 0 auto" }} onClick={issue}><Icon name="link" size="s" />{tr("Buat tautan pribadi", "Create personal link")}</button>
              </div>
            )}
            {link && (
              <div style={{ display: "grid", gap: 8 }}>
                <div className="link-out"><Icon name="link" size="s" /><span>{link}</span><button className="btn quiet sm" onClick={() => { navigator.clipboard?.writeText(link); toast(tr("Disalin", "Copied"), "copy"); }}><Icon name="copy" size="s" /></button></div>
                {rec.whatsapp && <a className="btn ok sm" href={waLink(rec.whatsapp, tr(`Halo ${rec.full_name.split(" ")[0]}, ini pengurus PPI Bursa. Buka tautan ini untuk memeriksa data keanggotaan Anda (berlaku 7 hari, sekali pakai): ${link}`, `Hi ${rec.full_name.split(" ")[0]}, this is the PPI Bursa board. Open this link to check your membership record (valid 7 days, single use): ${link}`))} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" size="s" />{tr("Kirim via WhatsApp", "Send via WhatsApp")}</a>}
              </div>
            )}
            <section>
              <h3 className="sec-h">{tr("Status keanggotaan", "Membership")}</h3>
              <div className="form-grid" style={{ marginTop: 12 }}>
                <div className="field"><label className="label" htmlFor="lc">{fl("lifecycle")}</label><select id="lc" className="select" value={form.lifecycle} onChange={(e) => set("lifecycle", e.target.value)}>{LIFECYCLE.map((o) => <option key={o.v} value={o.v}>{o.l[lang]}</option>)}</select></div>
                {form.lifecycle === "alumni" && <>
                  <div className="field"><label className="label" htmlFor="gy">{fl("graduation_year")}</label><input id="gy" className="input" inputMode="numeric" value={form.graduation_year} onChange={(e) => set("graduation_year", e.target.value)} /></div>
                  <div className="field full"><label className="label" htmlFor="cj">{fl("current_job")}</label><input id="cj" className="input" value={form.current_job} onChange={(e) => set("current_job", e.target.value)} /></div>
                </>}
                {form.lifecycle === "left" && <>
                  <div className="field"><label className="label" htmlFor="lcity">{fl("left_city")}</label><input id="lcity" className="input" value={form.left_city} onChange={(e) => set("left_city", e.target.value)} /></div>
                  <div className="field"><label className="label" htmlFor="lr">{fl("left_reason")}</label><input id="lr" className="input" value={form.left_reason} onChange={(e) => set("left_reason", e.target.value)} /></div>
                </>}
              </div>
            </section>
            {GROUPS.map((g) => (
              <section key={g.key}>
                <h3 className="sec-h">{g.label[lang]}</h3>
                <div className="form-grid" style={{ marginTop: 12 }}>
                  {FIELDS.filter((f) => f.group === g.key).map((f) => (
                    <div key={f.key} className={f.type === "area" ? "full" : ""}>
                      <FieldInput f={f} value={form[f.key] ?? ""} onChange={(v) => set(f.key, v)} error={errs[f.key]} institutions={inst} values={form}
                        current={f.type === "identifier" && id ? recordValue(rec, f.key) : undefined} required={f.key === "full_name"} />
                    </div>
                  ))}
                </div>
              </section>
            ))}
            <div className="field"><label className="label" htmlFor="notes">{fl("notes")} <span className="opt">· {tr("hanya pengurus", "board only")}</span></label><textarea id="notes" className="textarea" rows={2} value={form.notes} onChange={(e) => set("notes", e.target.value)} /></div>
            {files.length > 0 && <section><h3 className="sec-h" style={{ marginBottom: 12 }}>{tr("Berkas", "Files")}</h3><div style={{ display: "grid", gap: 8 }}>{files.map((f) => <FilePreview key={f.id} f={f} />)}</div></section>}
            {id && (
              <section>
                <h3 className="sec-h" style={{ marginBottom: 12 }}>{tr("Riwayat perubahan", "Change history")}</h3>
                {log.length ? <ul className="log">{log.map((l) => (
                  <li key={l.id}>{fl(l.field)}: {l.old_value ? <s>{l.old_value}</s> : null} {l.old_value ? "→ " : ""}{l.new_value ?? "—"}
                    <small>{l.changed_by_type === "member" ? tr("anggota", "member") : l.changed_by_type === "admin" ? tr("pengurus", "board") : tr("sistem", "system")} · {fmtDateTime(l.changed_at, lang)}</small></li>
                ))}</ul> : <p className="hint">{tr("Belum ada perubahan.", "No changes yet.")}</p>}
              </section>
            )}
            {id && (confirmDelete ? (
              <div className="notice bad"><Icon name="trash" /><span><b>{tr("Hapus anggota ini permanen?", "Delete this member permanently?")}</b> {tr("Semua pembayaran, berkas, dan riwayatnya ikut terhapus dan tidak bisa dikembalikan. Untuk anggota yang lulus atau pindah, ubah status keanggotaan saja.", "All payments, files and history go with it and cannot be restored. For graduates or members who moved, change the membership status instead.")}
                <span className="btn-row" style={{ marginTop: 10 }}><button className="btn ghost sm" onClick={() => setConfirmDelete(false)}>{tr("Batal", "Cancel")}</button><button className="btn danger sm" onClick={remove}>{tr("Ya, hapus permanen", "Yes, delete permanently")}</button></span></span></div>
            ) : <button className="btn quiet" style={{ color: "var(--bad-ink)" }} onClick={() => setConfirmDelete(true)}><Icon name="trash" size="s" />{tr("Hapus anggota", "Delete member")}</button>)}
          </div>
        )}
        <div className="drawer-f">
          <button className="btn ghost" onClick={onClose}>{tr("Tutup tanpa menyimpan", "Close without saving")}</button>
          <button className={"btn" + (busy ? " loading" : "")} onClick={save}><Icon name="check" />{id ? tr("Simpan perubahan", "Save changes") : tr("Tambah anggota", "Add member")}</button>
        </div>
      </div>
    </>
  );
}

const PRESETS = [25, 50, 100];
const PER_KEY = "ppi-admin-rows";   // rows per page, remembered in this browser; 0 = all
const LINKS: (keyof XRow)[] = ["studentCard", "diploma", "proof"];

/** The workbook's own columns first, then what only the portal knows. */
function tableCols(lc: XRow["lifecycle"], period: string, tr: (id: string, en: string) => string, lang: Lang): TCol[] {
  const sheet = SHEET[lc].cols;
  const extra: { k: keyof XRow; h: string; w: number }[] = lc === "active" ? [
    { k: "payStatus", h: tr(`Pembayaran Kas ${period}`, `Contribution ${period}`), w: 20 },
    ...FORM.filter((c) => c.k === "method" || c.k === "proof"),
    { k: "needsLink", h: tr("Akses masuk", "Sign-in access"), w: 20 },
  ] : lc === "left" ? [
    { k: "leftCity", h: fieldLabel("left_city", lang), w: 20 },
    { k: "leftReason", h: fieldLabel("left_reason", lang), w: 30 },
  ] : DB.filter((c) => c.k !== "status" && !sheet.some((x) => x.k === c.k));   // the Alumni tab leaves out passport, TC Kimlik, phone 2 …
  const pay: Record<string, string> = { verified: tr("Terverifikasi", "Verified"), pending: tr("Menunggu", "Pending"), rejected: tr("Ditolak", "Rejected"), unpaid: tr("Belum bayar", "Unpaid") };
  return [...sheet, ...extra, { k: "notes" as const, h: fieldLabel("notes", lang), w: 40 }].map(({ k, h, w }) => ({
    k, h: h.trim(), px: Math.round(Math.max(k === "status" ? 156 : 88, Math.min(300, w * 7 + 24))),
    val: LINKS.includes(k) ? (r) => (r[k] ? "1" : "") : k === "needsLink" ? (r) => (r.needsLink ? "link" : "self") : (r) => String(r[k] ?? "").trim(),
    label: k === "no" ? (v) => v.padStart(4, "0")
      : k === "birthDate" ? (v) => fmtDate(v, lang)
      : k === "payStatus" ? (v) => pay[v] ?? v
      : k === "needsLink" ? (v) => (v === "link" ? tr("Butuh tautan", "Needs link") : tr("Bisa masuk", "Can sign in"))
      : LINKS.includes(k) ? (v) => (v ? tr("Ada berkas", "Has a file") : "")
      : (v) => v,
  }));
}

function Cell({ c, r }: { c: TCol; r: XRow }) {
  const tr = useT();
  const v = c.val(r), text = v && c.label(v);
  if (c.k === "status") return <span className={"tag " + (v === "Updated" ? "ok" : "hollow")}>{text}</span>;
  if (c.k === "payStatus") return <span className={"tag " + { verified: "ok", pending: "wait", rejected: "bad", unpaid: "hollow" }[r.payStatus]}>{text}</span>;
  if (c.k === "needsLink") return r.needsLink ? <span className="tag wait">{text}</span> : <>{text}</>;
  if (LINKS.includes(c.k)) {
    const url = String(r[c.k]);
    if (!/^https?:\/\//.test(url)) return <>{url}</>;
    // portal uploads are private: their link is this member's own record, where the file can be opened
    const here = url.startsWith(location.origin + location.pathname);
    return <a href={url} {...(here ? {} : { target: "_blank", rel: "noopener noreferrer" })} onClick={(e) => e.stopPropagation()}>{tr("Buka", "Open")}</a>;
  }
  return c.k === "name" ? <b>{text}</b> : <>{text}</>;
}

function save(file: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function Members() {
  const tr = useT();
  const { lang } = useLang();
  const { cfg } = useAdmin();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const period = cfg?.current_period ?? "";
  const [q, setQ] = useState("");
  const [lc, setLc] = useState<XRow["lifecycle"]>("active");
  const [filters, setFilters] = useState<Filters>(params.get("tautan") === "1" ? { needsLink: { q: "", vals: ["link"] } } : {});
  const [sort, setSort] = useState<Sort | null>(null);
  const [per, setPer] = useState(() => { const n = Number(localStorage.getItem(PER_KEY) ?? 25); return Number.isInteger(n) && n >= 0 ? n : 25; });
  const [perText, setPerText] = useState<string | null>(null);   // what is being typed in the rows box, until it loses focus
  const [page, setPage] = useState(0);
  const [menu, setMenu] = useState<{ k: keyof XRow; el: HTMLElement } | null>(null);
  const [xMenu, setXMenu] = useState<HTMLElement | null>(null);
  const [busy, setBusy] = useState(false);
  const drawerId = params.get("buka");
  const isNew = params.get("baru") === "1";

  const { data, error, loading, reload, setData } = useLoad(async () => (period ? loadRows(period) : null), [period]);

  // a cohort link from the dashboard arrives as a ready-made filter on the arrival year
  const cohort = useRef(params.get("angkatan"));
  useEffect(() => {
    const c = cohort.current;
    if (!data || !c) return;
    cohort.current = null;
    const vals = c === "unknown" ? [""] : c === "<=2016" ? [...new Set(data.rows.filter((r) => r.lifecycle === "active" && r.arrivalYear != null && r.arrivalYear <= 2016).map((r) => String(r.arrivalYear)))] : [c];
    setFilters((f) => ({ ...f, arrivalYear: { q: "", vals } }));
  }, [data]);

  const cols = useMemo(() => tableCols(lc, period, tr, lang), [lc, period, lang]);   // eslint-disable-line react-hooks/exhaustive-deps
  /** Everything the toolbar does to the rows except one column's own filter (its menu lists what is left). */
  const view = (rows: XRow[], except?: keyof XRow) => {
    const inTab = rows.filter((r) => r.lifecycle === lc);
    const hit = q.trim() ? inTab.filter((r) => cols.some((c) => has(c.label(c.val(r)), q))) : inTab;
    return filterRows(hit, cols, filters, except);
  };
  const shown = useMemo(() => sortRows(view(data?.rows ?? []), cols, sort), [data, cols, q, filters, sort]);   // eslint-disable-line react-hooks/exhaustive-deps
  const menuRows = useMemo(() => (menu ? view(data?.rows ?? [], menu.k) : []), [data, cols, q, filters, menu]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setPage(0), [lc, q, filters, sort, per]);

  const count = (l: string) => (data?.rows ?? []).filter((r) => r.lifecycle === l).length;
  const size = per || Math.max(1, shown.length);
  const pages = Math.max(1, Math.ceil(shown.length / size));
  const at = Math.min(page, pages - 1);
  const slice = useMemo(() => shown.slice(at * size, at * size + size), [shown, at, size]);
  const active = cols.filter((c) => isOn(filters[c.k]));

  const tab = (l: XRow["lifecycle"]) => { setLc(l); setFilters({}); setSort(null); setMenu(null); };
  const rowsPer = (n: number) => { setPer(n); localStorage.setItem(PER_KEY, String(n)); };
  const setFilter = (k: keyof XRow, f: Filter) => setFilters((all) => ({ ...all, [k]: f }));
  const closeMenu = useCallback(() => setMenu(null), []);
  const closeX = useCallback(() => setXMenu(null), []);

  async function run(kind: "workbook" | "table" | "csv") {
    if (busy || !period) return;
    setXMenu(null); setBusy(true);
    try {
      const fresh = await loadRows(period);   // read again, so a page left open all day never exports old data
      setData(fresh);
      const rows = kind === "workbook" ? fresh.rows : sortRows(view(fresh.rows), cols, sort);
      const day = new Date().toISOString().slice(0, 10);
      const name = kind === "workbook" ? `DATABASE PUSAT ${day}` : `DATABASE PUSAT - ${SHEET[lc].tab} ${day}`;
      if (kind === "csv") downloadCsv(name + ".csv", csvRows(rows, lc));
      else {
        const x = await import("./excel");
        save(await (kind === "workbook" ? x.workbookFile(rows, period) : x.tableFile(rows, lc)), name + ".xlsx");
      }
      toast(tr(`Diunduh: ${rows.length} anggota`, `Downloaded: ${rows.length} members`));
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), "alert", true);
    } finally { setBusy(false); }
  }

  const close = () => { const p = new URLSearchParams(params); p.delete("buka"); p.delete("baru"); p.delete("nama"); p.delete("kontak"); setParams(p); };
  const prefill = isNew ? { full_name: params.get("nama") ?? "", ...(params.get("kontak")?.includes("@") ? { email: params.get("kontak")! } : { whatsapp: params.get("kontak") ?? "" }) } : undefined;

  const body = useMemo(() => slice.map((r) => (
    <tr key={r.id} tabIndex={0} className="click" onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && setParams({ buka: r.id })}
      onClick={() => { if (!getSelection()?.toString()) setParams({ buka: r.id }); }}>
      {cols.map((c) => <td key={c.k} className={c.k === "name" ? "fz" : ""} title={LINKS.includes(c.k) ? undefined : c.label(c.val(r))}><Cell c={c} r={r} /></td>)}
    </tr>
  )), [slice, cols]);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <section className="panel">
        <div className="filters">
          <div className="search"><Icon name="search" /><input className="input" aria-label={tr("Cari di semua kolom", "Search every column")} placeholder={tr("Cari di semua kolom: nama, paspor, TC Kimlik, fakultas …", "Search every column: name, passport, TC Kimlik, faculty …")} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="seg" role="group">{LIFECYCLE.map((l) => <button key={l.v} aria-pressed={lc === l.v} onClick={() => tab(l.v as XRow["lifecycle"])}>{l.l[lang]} <span className="mono" style={{ opacity: .7 }}>{count(l.v)}</span></button>)}</div>
          <span style={{ marginLeft: "auto", display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button className="btn ghost sm" aria-haspopup="dialog" aria-expanded={!!xMenu} disabled={busy || !data} onClick={(e) => setXMenu(xMenu ? null : e.currentTarget)}>
              {busy ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <Icon name="download" size="s" />}{tr("Ekspor Excel / CSV", "Export Excel / CSV")}<Icon name="chevD" size="s" /></button>
            <button className="btn sm" onClick={() => setParams({ baru: "1" })}><Icon name="plus" size="s" />{tr("Tambah anggota", "Add member")}</button>
          </span>
        </div>
        {active.length > 0 && (
          <div className="chips">
            {active.map((c) => { const f = filters[c.k]!; const names = f.vals.map((v) => (v === "" ? tr("(Kosong)", "(Blank)") : c.label(v)));
              return <button key={c.k} onClick={() => setFilter(c.k, { q: "", vals: [] })} aria-label={tr(`Hapus filter ${c.h}`, `Clear filter ${c.h}`)}><span><b>{c.h}:</b> {names.length ? names.slice(0, 2).join(", ") + (names.length > 2 ? ` +${names.length - 2}` : "") : `“${f.q.trim()}”`}</span><Icon name="x" size="s" /></button>; })}
            <button className="linkish" onClick={() => setFilters({})}>{tr("Hapus semua filter", "Clear all filters")}</button>
          </div>
        )}
        {error && !data ? (
          <div className="empty"><Icon name="alert" /><b>{tr("Data anggota gagal dimuat.", "The member data could not be loaded.")}</b><span>{error}</span><button className="btn ghost sm" onClick={reload} disabled={loading}><Icon name="refresh" size="s" />{tr("Coba lagi", "Try again")}</button></div>
        ) : !data ? <div className="empty"><div className="spinner" /></div> : (
          <>
            <div className="tbl-wrap db-table"><table className="tbl" style={{ width: cols.reduce((n, c) => n + c.px, 0) }}>
              <colgroup>{cols.map((c) => <col key={c.k} style={{ width: c.px }} />)}</colgroup>
              <thead><tr>{cols.map((c) => (
                <th key={c.k} className={c.k === "name" ? "fz" : ""} aria-sort={sort?.k === c.k ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
                  <button className={isOn(filters[c.k]) || sort?.k === c.k ? "on" : ""} title={c.h} aria-haspopup="dialog" aria-expanded={menu?.k === c.k}
                    onClick={(e) => setMenu(menu?.k === c.k ? null : { k: c.k, el: e.currentTarget })}>
                    <span>{c.h}</span>{sort?.k === c.k && <i aria-hidden="true">{sort.dir === 1 ? "↑" : "↓"}</i>}<Icon name="filter" size="s" />
                  </button>
                </th>
              ))}</tr></thead>
              <tbody>{body}</tbody>
            </table></div>
            {shown.length === 0 && <div className="empty"><Icon name="search" /><b>{count(lc) ? tr("Tidak ada anggota yang cocok.", "No members match.") : tr("Belum ada anggota.", "No members yet.")}</b>{count(lc) > 0 && <span>{tr("Ubah atau hapus filter.", "Change or clear the filters.")}</span>}</div>}
            <div className="pager">
              <div className="rows-per">
                <label htmlFor="rows-per">{tr("Baris per halaman", "Rows per page")}</label>
                <input id="rows-per" className="input" type="number" min={1} step={1} inputMode="numeric" value={perText ?? (per || "")} placeholder={String(shown.length)} onBlur={() => setPerText(null)}
                  onChange={(e) => { setPerText(e.target.value); const n = Math.floor(Number(e.target.value)); if (n >= 1) rowsPer(n); }} />
                <div className="seg" role="group" aria-label={tr("Baris per halaman", "Rows per page")}>
                  {PRESETS.map((n) => <button key={n} aria-pressed={per === n} onClick={() => rowsPer(n)}>{n}</button>)}
                  <button aria-pressed={per === 0} onClick={() => rowsPer(0)}>{tr("Semua", "All")}</button>
                </div>
              </div>
              <span role="status">{shown.length ? `${at * size + 1}–${Math.min(shown.length, at * size + size)}` : 0} {tr("dari", "of")} {shown.length}{shown.length !== count(lc) && ` (${tr("total", "total")} ${count(lc)})`}</span>
              <span className="btn-row" style={{ flex: "0 0 auto" }}><button className="btn ghost sm" disabled={at === 0} onClick={() => setPage(at - 1)}><Icon name="arrowL" size="s" />{tr("Sebelumnya", "Previous")}</button><button className="btn ghost sm" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>{tr("Berikutnya", "Next")}<Icon name="arrowR" size="s" /></button></span>
            </div>
          </>
        )}
      </section>
      <PageNote>{tr("Kolom mengikuti DATABASE PUSAT. Klik judul kolom untuk menyaring atau mengurutkan, klik baris untuk membuka dan mengubah data.", "The columns follow DATABASE PUSAT. Click a column head to filter or sort, click a row to open and edit the record.")}
        {!!data?.masked && " " + tr(`${data.masked} nomor TC/paspor baru tersimpan 4 digit terakhir (••); lengkapi di Pengaturan.`, `${data.masked} TC/passport numbers are only on file as their last 4 (••); complete them in Settings.`)}</PageNote>
      {menu && <ColumnMenu key={menu.k} col={cols.find((c) => c.k === menu.k)!} rows={menuRows} anchor={menu.el} value={filters[menu.k] ?? { q: "", vals: [] }} sort={sort}
        onChange={(f) => setFilter(menu.k, f)} onSort={setSort} onClose={closeMenu} />}
      {xMenu && (
        <Popover anchor={xMenu} label={tr("Ekspor", "Export")} width={330} onClose={closeX}>
          <div className="pop-menu">
            <button autoFocus onClick={() => run("workbook")}><b>{tr("Excel: seluruh DATABASE PUSAT", "Excel: the whole DATABASE PUSAT")}</b><small>{tr(`Semua tab, ${data?.rows.length ?? 0} anggota, tanpa filter`, `Every tab, ${data?.rows.length ?? 0} members, filters ignored`)}</small></button>
            <button onClick={() => run("table")}><b>{tr("Excel: tabel ini", "Excel: this table")}</b><small>{tr(`Tab ${SHEET[lc].tab}, ${shown.length} baris sesuai filter`, `${SHEET[lc].tab} tab, the ${shown.length} filtered rows`)}</small></button>
            <button onClick={() => run("csv")}><b>{tr("CSV: tabel ini", "CSV: this table")}</b><small>{tr(`Kolom ${SHEET[lc].tab}, ${shown.length} baris sesuai filter`, `${SHEET[lc].tab} columns, the ${shown.length} filtered rows`)}</small></button>
          </div>
        </Popover>
      )}
      {(drawerId || isNew) && <MemberDrawer key={drawerId ?? "new"} id={drawerId} prefill={prefill} onClose={close} onSaved={(newId) => { reload(); if (newId) setParams({ buka: newId }); }} />}
    </>
  );
}
