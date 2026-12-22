import { useState } from "react";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import { useT } from "../lib/i18n";
import { supabase } from "../lib/supabase";
import { useAdmin } from "./ctx";
import { PageNote } from "./Shell";
import { must, useLoad } from "./util";

type M = { id: string; label: string; currency: string; bank_name: string; account_number: string; account_holder: string; amount: number | null; instructions: string; active: boolean; sort_order: number };
type I = { id: string; name: string; aliases: string[]; active: boolean; sort_order: number };

function MethodCard({ m, onSaved }: { m: M; onSaved: () => void }) {
  const tr = useT();
  const toast = useToast();
  const [f, setF] = useState({ ...m, amount: m.amount == null ? "" : String(m.amount) });
  async function save() {
    const { error } = await supabase.from("payment_methods").update({ label: f.label, currency: f.currency, bank_name: f.bank_name, account_number: f.account_number, account_holder: f.account_holder, amount: f.amount === "" ? null : Number(f.amount.replace(/\./g, "").replace(",", ".")), instructions: f.instructions, active: f.active }).eq("id", m.id);
    if (error) { toast(error.message, "alert", true); return; }
    toast(tr("Metode pembayaran disimpan", "Payment method saved")); onSaved();
  }
  const inp = (k: keyof typeof f, label: string, cls = "") => (
    <div className={"field " + cls}><label className="label" htmlFor={m.id + k}>{label}</label><input id={m.id + k} className={"input" + (k === "account_number" || k === "amount" ? " mono" : "")} value={String(f[k] ?? "")} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>
  );
  return (
    <div className="panel" style={{ background: "var(--ground)" }}><div className="panel-b">
      <div className="form-grid">
        {inp("label", tr("Nama metode", "Method name"), "full")}
        {inp("bank_name", tr("Bank", "Bank"))}
        <div className="field"><label className="label" htmlFor={m.id + "cur"}>{tr("Mata uang", "Currency")}</label><select id={m.id + "cur"} className="select" value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}><option>IDR</option><option>TRY</option><option>EUR</option><option>USD</option></select></div>
        {inp("account_number", tr("Nomor rekening / IBAN", "Account number / IBAN"))}
        {inp("account_holder", tr("Atas nama", "Account holder"))}
        {inp("amount", tr("Jumlah Pembayaran Kas", "Fee amount"))}
        <div className="field"><span className="label">{tr("Aktif", "Active")}</span><label className="check-inline"><span className="switch"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /><span /></span>{f.active ? tr("Tampil untuk anggota", "Shown to members") : tr("Disembunyikan", "Hidden")}</label></div>
        <div className="field full"><label className="label" htmlFor={m.id + "ins"}>{tr("Petunjuk tambahan untuk anggota", "Extra instructions for members")}</label><textarea id={m.id + "ins"} className="textarea" rows={2} value={f.instructions} onChange={(e) => setF({ ...f, instructions: e.target.value })} /></div>
      </div>
      <button className="btn" onClick={save}><Icon name="check" />{tr("Simpan metode", "Save method")}</button>
    </div></div>
  );
}

/** One-off: the full TC Kimlik and passport numbers for the Excel export, read from the old workbook in this browser. */
function LegacyIds() {
  const tr = useT();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ found: number; filled: number; already: number; unmatched: number; missing: number } | null>(null);
  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true); setRes(null);
    try {
      const { readLegacyIds, fillIds } = await import("./excel");
      const values = await readLegacyIds(file);
      if (!values.length) { toast(tr("Tidak ada kolom TC Kimlik atau paspor di file ini.", "No TC Kimlik or passport column in this file."), "alert", true); return; }
      setRes({ found: values.length, ...(await fillIds(values)) });
    } catch (e) { toast(e instanceof Error ? e.message : String(e), "alert", true); }
    finally { setBusy(false); }
  }
  return (
    <section className="panel">
      <div className="panel-h"><div><h2>{tr("Nomor TC & paspor lengkap", "Full TC & passport numbers")}</h2>
        <p className="sub">{tr("Untuk tabel Anggota dan ekspor Excel/CSV. Nomor dari pendaftaran dan perubahan baru tersimpan otomatis; nomor lama diambil sekali dari workbook DATABASE PUSAT.", "For the Members table and the Excel/CSV export. Numbers from new registrations and changes are kept automatically; older numbers are read once from the DATABASE PUSAT workbook.")}</p></div></div>
      <div className="panel-b">
        <label className="btn ghost" style={{ justifySelf: "start" }}>
          {busy ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <Icon name="upload" size="s" />}{tr("Pilih workbook (.xlsx)", "Choose workbook (.xlsx)")}
          <input type="file" accept=".xlsx" hidden disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {res && <dl className="dl">
          <dt>{tr("Nomor ditemukan di file", "Numbers found in the file")}</dt><dd>{res.found}</dd>
          <dt>{tr("Baru dilengkapi", "Newly completed")}</dt><dd>{res.filled}</dd>
          <dt>{tr("Sudah lengkap sebelumnya", "Already complete")}</dt><dd>{res.already}</dd>
          <dt>{tr("Bukan milik anggota mana pun", "Not any member's")}</dt><dd>{res.unmatched}</dd>
          <dt>{tr("Anggota yang masih 4 digit", "Members still on last 4")}</dt><dd>{res.missing}</dd>
        </dl>}
        <p className="sub">{tr("File dibaca di browser ini; hanya nomor yang cocok dengan anggota yang tersimpan, tidak ada data lain yang berubah.", "The file is read in this browser; only numbers that match a member are kept, nothing else changes.")}</p>
      </div>
    </section>
  );
}

export default function Settings() {
  const tr = useT();
  const toast = useToast();
  const { cfg, reloadCfg } = useAdmin();
  const { data, reload } = useLoad(async () => {
    const [m, i, a] = await Promise.all([
      must(supabase.from("payment_methods").select("*").order("sort_order")),
      must(supabase.from("institutions").select("*").order("sort_order")),
      must(supabase.from("admin_users").select("user_id,display_name,role")),
    ]);
    return { methods: m as M[], inst: i as I[], admins: a as { user_id: string; display_name: string; role: string }[] };
  });
  const [newInst, setNewInst] = useState("");
  const [alias, setAlias] = useState<Record<string, string>>({});
  const [contact, setContact] = useState<string | null>(null);

  async function setCfg(key: string, value: string) {
    const { error } = await supabase.from("config").update({ value }).eq("key", key);
    if (error) { toast(error.message, "alert", true); return; }
    reloadCfg(); toast(tr("Pengaturan disimpan", "Setting saved"));
  }
  async function addMethod() {
    const { error } = await supabase.from("payment_methods").insert({ label: tr("Metode baru", "New method"), currency: "TRY", sort_order: (data?.methods.length ?? 0) + 1, active: false });
    if (error) toast(error.message, "alert", true); else reload();
  }
  async function addInst() {
    if (!newInst.trim()) return;
    const { error } = await supabase.from("institutions").insert({ name: newInst.trim(), aliases: [newInst.trim()], sort_order: (data?.inst.length ?? 0) + 1 });
    if (error) toast(error.message, "alert", true); else { setNewInst(""); reload(); }
  }
  async function updInst(i: I, patch: Partial<I>) {
    const { error } = await supabase.from("institutions").update(patch).eq("id", i.id);
    if (error) toast(error.message, "alert", true); else reload();
  }
  if (!data || !cfg) return <div className="center-load"><div className="spinner" /></div>;

  return (
    <>
      <div className="grid-2">
        <div style={{ display: "grid", gap: 24 }}>
          <section className="panel">
            <div className="panel-h"><div><h2>{tr("Metode pembayaran", "Payment methods")}</h2><p className="sub">{tr("Rekening dan jumlah Pembayaran Kas yang dilihat anggota.", "The accounts and fee members see.")}</p></div><div className="right"><button className="btn ghost sm" onClick={addMethod}><Icon name="plus" size="s" />{tr("Tambah", "Add")}</button></div></div>
            <div className="panel-b">{data.methods.map((m) => <MethodCard key={m.id} m={m} onSaved={reload} />)}</div>
          </section>
          <section className="panel">
            <div className="panel-h"><h2>{tr("Umum", "General")}</h2></div>
            <div className="panel-b">
              <div className="field"><label className="label" htmlFor="cw">{tr("WhatsApp sekretaris (ditampilkan ke anggota)", "Secretary's WhatsApp (shown to members)")}</label>
                <div style={{ display: "flex", gap: 8 }}><input id="cw" className="input mono" value={contact ?? cfg.contact_whatsapp} onChange={(e) => setContact(e.target.value)} placeholder="+90 5xx xxx xx xx" /><button className="btn ghost" onClick={() => setCfg("contact_whatsapp", contact ?? cfg.contact_whatsapp)}>{tr("Simpan", "Save")}</button></div></div>
              <label className="check-inline"><span className="switch"><input type="checkbox" checked={cfg.student_card_required === "true"} onChange={(e) => setCfg("student_card_required", e.target.checked ? "true" : "false")} /><span /></span>{tr("Surat keterangan mahasiswa wajib setiap tahun", "Student certificate required every year")}</label>
              <dl className="dl"><dt>{tr("Pemberitahuan privasi", "Privacy notice")}</dt><dd>v{cfg.privacy_notice_version}</dd></dl>
            </div>
          </section>
          <LegacyIds />
          <section className="panel">
            <div className="panel-h"><h2>{tr("Pengurus dengan akses", "Board members with access")}</h2></div>
            <div className="panel-b" style={{ paddingTop: 6, paddingBottom: 6 }}><table className="facts"><tbody>{data.admins.map((a) => <tr key={a.user_id}><td>{a.display_name || a.user_id.slice(0, 8)}</td><td style={{ font: "inherit" }}><span className="tag ok">{a.role}</span></td></tr>)}</tbody></table></div>
          </section>
        </div>
        <section className="panel">
          <div className="panel-h"><div><h2>{tr("Institusi & alias", "Institutions & aliases")}</h2><p className="sub">{tr("Ejaan lama dari workbook dipetakan ke satu nama saat impor.", "Legacy workbook spellings map to one name on import.")}</p></div></div>
          <div className="panel-b">
            {data.inst.map((i) => (
              <div key={i.id} style={{ display: "grid", gap: 8, paddingBottom: 14, borderBottom: "1px solid var(--rule)" }}>
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}><b style={{ flex: 1 }}>{i.name}</b>
                  <label className="check-inline"><span className="switch"><input type="checkbox" checked={i.active} onChange={(e) => updInst(i, { active: e.target.checked })} /><span /></span>{tr("Aktif", "Active")}</label></div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{i.aliases.map((a) => (
                  <span key={a} className="tag plain">{a}<button onClick={() => updInst(i, { aliases: i.aliases.filter((x) => x !== a) })} aria-label={tr("Hapus alias", "Remove alias")} style={{ background: "none", border: 0, cursor: "pointer", padding: 0, marginLeft: 4, color: "inherit" }}>×</button></span>
                ))}</div>
                <div style={{ display: "flex", gap: 8 }}><input className="input" style={{ minHeight: 40 }} placeholder={tr("Tambah ejaan lain", "Add another spelling")} value={alias[i.id] ?? ""} onChange={(e) => setAlias({ ...alias, [i.id]: e.target.value })} />
                  <button className="btn ghost sm" onClick={() => { const a = (alias[i.id] ?? "").trim(); if (a) { updInst(i, { aliases: [...i.aliases, a] }); setAlias({ ...alias, [i.id]: "" }); } }}>{tr("Tambah", "Add")}</button></div>
              </div>
            ))}
            <div style={{ display: "flex", gap: 8 }}><input className="input" placeholder={tr("Nama institusi baru", "New institution name")} value={newInst} onChange={(e) => setNewInst(e.target.value)} /><button className="btn" onClick={addInst}><Icon name="plus" size="s" />{tr("Tambah", "Add")}</button></div>
          </div>
        </section>
      </div>
      <PageNote>{tr("Atur rekening dan jumlah Pembayaran Kas sebelum mengumumkan periode baru. Metode yang tidak aktif tidak terlihat oleh anggota.", "Set the account and fee before announcing a new period. Inactive methods are hidden from members.")}</PageNote>
    </>
  );
}
