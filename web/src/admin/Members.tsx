import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FieldInput } from "../components/FieldInput";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import { canonicalStudy, cascade } from "../lib/catalog";
import { FIELDS, GROUPS, LIFECYCLE, fieldLabel, recordValue } from "../lib/fields";
import { fmtDateTime, fromDMY, toDMY } from "../lib/format";
import { useLang, useT } from "../lib/i18n";
import { supabase } from "../lib/supabase";
import { useAdmin } from "./ctx";
import { FilePreview, type FileRow } from "./FilePreview";
import { PageNote } from "./Shell";
import { downloadCsv, must, portalLink, useLoad, waLink } from "./util";

type Row = { id: string; member_no: number; lifecycle: string; full_name: string; email: string | null; whatsapp: string | null; arrival_year: number | null;
  institution: string | null; passport_last4: string | null; tc_kimlik_last4: string | null; needs_admin_link: boolean; confirmed_at: string | null; pay_status: string | null; reference_code: string | null };
type Log = { id: number; field: string; old_value: string | null; new_value: string | null; changed_by_type: string; changed_at: string };
const PER = 25;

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

export default function Members() {
  const tr = useT();
  const { lang } = useLang();
  const { cfg } = useAdmin();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [xlsBusy, setXlsBusy] = useState(false);
  const [lc, setLc] = useState("active");
  const [cohort, setCohort] = useState(params.get("angkatan") ?? "");
  const [conf, setConf] = useState("");
  const [pay, setPay] = useState("");
  const [needLink, setNeedLink] = useState(params.get("tautan") === "1");
  const [page, setPage] = useState(0);
  const drawerId = params.get("buka");
  const isNew = params.get("baru") === "1";

  const { data, reload } = useLoad(async () => must(supabase.from("v_members").select("*").order("member_no").limit(5000)) as Promise<Row[]>, []);

  const filtered = useMemo(() => {
    let r = (data ?? []).filter((m) => m.lifecycle === lc);
    if (cohort) r = r.filter((m) => cohort === "<=2016" ? (m.arrival_year ?? 9999) <= 2016 : cohort === "unknown" ? m.arrival_year == null : String(m.arrival_year) === cohort);
    if (conf) r = r.filter((m) => (conf === "yes" ? !!m.confirmed_at : !m.confirmed_at));
    if (pay) r = r.filter((m) => (m.pay_status ?? "unpaid") === pay);
    if (needLink) r = r.filter((m) => m.needs_admin_link);
    if (q.trim()) {
      const s = q.trim().toLocaleLowerCase("tr");
      r = r.filter((m) => m.full_name.toLocaleLowerCase("tr").includes(s) || (m.email ?? "").includes(s) || (m.whatsapp ?? "").replace(/\s/g, "").includes(s.replace(/\s/g, "")) || m.passport_last4 === s.toUpperCase() || m.tc_kimlik_last4 === s || String(m.member_no) === s);
    }
    return r;
  }, [data, lc, cohort, conf, pay, needLink, q]);
  useEffect(() => setPage(0), [lc, cohort, conf, pay, needLink, q]);

  const years = [...new Set((data ?? []).filter((m) => m.lifecycle === lc).map((m) => m.arrival_year).filter((y): y is number => y != null && y > 2016))].sort();
  const slice = filtered.slice(page * PER, page * PER + PER);
  const pages = Math.max(1, Math.ceil(filtered.length / PER));
  const count = (l: string) => (data ?? []).filter((m) => m.lifecycle === l).length;
  const payTag = (s: string | null) => { const v = s ?? "unpaid"; const c = { verified: "ok", pending: "wait", rejected: "bad", unpaid: "hollow" }[v]; const l = { verified: tr("Terverifikasi", "Verified"), pending: tr("Menunggu", "Pending"), rejected: tr("Ditolak", "Rejected"), unpaid: tr("Belum bayar", "Unpaid") }[v]; return <span className={"tag " + c}>{l}</span>; };

  function exportCsv() {
    downloadCsv(`anggota-${lc}-${new Date().toISOString().slice(0, 10)}.csv`, [
      ["member_no", "nama", "email", "whatsapp", "angkatan", "institusi", "paspor_last4", "tc_last4", `konfirmasi_${cfg?.current_period}`, "pembayaran_kas", "kode_referensi"],
      ...filtered.map((m) => [m.member_no, m.full_name, m.email, m.whatsapp, m.arrival_year, m.institution, m.passport_last4, m.tc_kimlik_last4, m.confirmed_at ? "Updated" : "Non Updated", m.pay_status, m.reference_code]),
    ]);
  }
  async function exportExcel() {
    if (!cfg || xlsBusy) return;
    setXlsBusy(true);
    try {
      const { exportWorkbook } = await import("./excel");
      const r = await exportWorkbook(cfg.current_period);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(r.file); a.download = r.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      if (r.maskedIds) toast(tr(`Excel diunduh. ${r.maskedIds} nomor TC/paspor hanya 4 digit terakhir; lengkapi di Pengaturan.`, `Excel downloaded. ${r.maskedIds} TC/passport numbers show only the last 4; complete them in Settings.`), "alert", true);
      else toast(tr(`Excel diunduh: ${r.members} anggota`, `Excel downloaded: ${r.members} members`));
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), "alert", true);
    } finally { setXlsBusy(false); }
  }
  const close = () => { const p = new URLSearchParams(params); p.delete("buka"); p.delete("baru"); p.delete("nama"); p.delete("kontak"); setParams(p); };
  const prefill = isNew ? { full_name: params.get("nama") ?? "", ...(params.get("kontak")?.includes("@") ? { email: params.get("kontak")! } : { whatsapp: params.get("kontak") ?? "" }) } : undefined;

  return (
    <>
      <section className="panel">
        <div className="filters">
          <div className="search"><Icon name="search" /><input className="input" placeholder={tr("Cari nama, email, WhatsApp, 4 digit terakhir, atau no. anggota", "Search name, email, WhatsApp, last 4 digits or member no.")} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="seg" role="group">{LIFECYCLE.map((l) => <button key={l.v} aria-pressed={lc === l.v} onClick={() => setLc(l.v)}>{l.l[lang]} <span className="mono" style={{ opacity: .7 }}>{count(l.v)}</span></button>)}</div>
          <select className="select" aria-label={tr("Angkatan", "Cohort")} value={cohort} onChange={(e) => setCohort(e.target.value)}>
            <option value="">{tr("Semua angkatan", "All cohorts")}</option><option value="<=2016">≤2016</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}<option value="unknown">{tr("Tidak diketahui", "Unknown")}</option>
          </select>
          {lc === "active" && <>
            <select className="select" aria-label={tr("Konfirmasi", "Confirmation")} value={conf} onChange={(e) => setConf(e.target.value)}>
              <option value="">{tr("Semua konfirmasi", "Any confirmation")}</option><option value="yes">{tr("Sudah konfirmasi", "Confirmed")}</option><option value="no">{tr("Belum konfirmasi", "Not confirmed")}</option></select>
            <select className="select" aria-label={tr("Pembayaran Kas", "Contribution")} value={pay} onChange={(e) => setPay(e.target.value)}>
              <option value="">{tr("Semua Pembayaran Kas", "Any contribution")}</option><option value="verified">{tr("Terverifikasi", "Verified")}</option><option value="pending">{tr("Menunggu", "Pending")}</option><option value="unpaid">{tr("Belum bayar", "Unpaid")}</option><option value="rejected">{tr("Ditolak", "Rejected")}</option></select>
            <label className="check-inline"><span className="switch"><input type="checkbox" checked={needLink} onChange={(e) => setNeedLink(e.target.checked)} /><span /></span>{tr("Butuh tautan admin", "Needs admin link")}</label>
          </>}
          <span style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            <button className="btn ghost sm" onClick={exportCsv}><Icon name="download" size="s" />CSV</button>
            <button className="btn ghost sm" onClick={exportExcel} disabled={xlsBusy} title={tr("Semua tab seperti DATABASE PUSAT: per tahun, Alumni, Pindah, Total, DIAGRAM", "Every tab like DATABASE PUSAT: per year, Alumni, Left, Total, DIAGRAM")}>
              {xlsBusy ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <Icon name="download" size="s" />}{tr("Unduh Excel", "Download Excel")}</button>
            <button className="btn sm" onClick={() => setParams({ baru: "1" })}><Icon name="plus" size="s" />{tr("Tambah anggota", "Add member")}</button>
          </span>
        </div>
        {!data ? <div className="empty"><div className="spinner" /></div> : filtered.length === 0 ? (
          <div className="empty"><Icon name="search" /><b>{data.length ? tr("Tidak ada anggota yang cocok.", "No members match.") : tr("Belum ada anggota.", "No members yet.")}</b><span>{data.length ? tr("Ubah atau hapus filter.", "Change or clear the filters.") : tr("Jalankan impor data lama (lihat README) atau tambah anggota.", "Run the legacy import (see the README) or add a member.")}</span></div>
        ) : (
          <>
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>{tr("No.", "No.")}</th><th>{tr("Nama", "Name")}</th><th>{tr("Angkatan", "Cohort")}</th><th>{tr("Institusi", "Institution")}</th><th>{tr("Identitas", "IDs")}</th>{lc === "active" && <><th>{tr(`Konfirmasi ${cfg?.current_period}`, `Confirmed ${cfg?.current_period}`)}</th><th>{tr("Pembayaran Kas", "Fee")}</th></>}<th /></tr></thead>
              <tbody>{slice.map((m) => (
                <tr key={m.id} tabIndex={0} className="click" onClick={() => setParams({ buka: m.id })} onKeyDown={(e) => e.key === "Enter" && setParams({ buka: m.id })}>
                  <td className="mono">{String(m.member_no).padStart(4, "0")}</td>
                  <td className="nm"><b>{m.full_name}</b><small>{m.email ?? <span style={{ color: "var(--wait-ink)" }}>{tr("tanpa email", "no email")}</span>}</small></td>
                  <td className="mono">{m.arrival_year ?? "—"}</td>
                  <td>{m.institution ?? "—"}</td>
                  <td className="mono">{m.needs_admin_link ? <span className="tag wait">{tr("Butuh tautan", "Needs link")}</span> : [m.passport_last4 && "P ••" + m.passport_last4, m.tc_kimlik_last4 && "TC ••" + m.tc_kimlik_last4].filter(Boolean).join(" · ") || "—"}</td>
                  {lc === "active" && <><td>{m.confirmed_at ? <span className="tag ok">{tr("Sudah", "Yes")}</span> : <span className="tag hollow">{tr("Belum", "No")}</span>}</td><td>{payTag(m.pay_status)}</td></>}
                  <td style={{ color: "var(--ink-3)" }}><Icon name="chevR" size="s" /></td>
                </tr>
              ))}</tbody>
            </table></div>
            <div className="pager"><span>{tr(`${page * PER + 1}–${Math.min(filtered.length, page * PER + PER)} dari ${filtered.length}`, `${page * PER + 1}–${Math.min(filtered.length, page * PER + PER)} of ${filtered.length}`)}</span>
              <span className="btn-row" style={{ flex: "0 0 auto" }}><button className="btn ghost sm" disabled={page === 0} onClick={() => setPage(page - 1)}><Icon name="arrowL" size="s" />{tr("Sebelumnya", "Previous")}</button><button className="btn ghost sm" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>{tr("Berikutnya", "Next")}<Icon name="arrowR" size="s" /></button></span></div>
          </>
        )}
      </section>
      <PageNote>{tr("Klik baris untuk membuka data lengkap. Semua kolom bisa diubah pengurus, termasuk paspor, TC Kimlik, dan status keanggotaan; setiap perubahan tercatat di riwayat. CSV memakai label Updated / Non Updated seperti workbook lama.", "Click a row to open the full record. The board can change every field, including passport, TC Kimlik and membership status; every change is logged. The CSV uses Updated / Non Updated labels like the old workbook.")}</PageNote>
      {(drawerId || isNew) && <MemberDrawer key={drawerId ?? "new"} id={drawerId} prefill={prefill} onClose={close} onSaved={(newId) => { reload(); if (newId) setParams({ buka: newId }); }} />}
    </>
  );
}
