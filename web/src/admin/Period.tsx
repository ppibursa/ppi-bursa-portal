import { useState } from "react";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import { fmtDate } from "../lib/format";
import { useLang, useT } from "../lib/i18n";
import { supabase } from "../lib/supabase";
import { useAdmin } from "./ctx";
import { PageNote } from "./Shell";

export default function Period() {
  const tr = useT();
  const { lang } = useLang();
  const toast = useToast();
  const { cfg, reloadCfg, bump } = useAdmin();
  const next = cfg ? String(Number(cfg.current_period) + 1 || "") : "";
  const [p, setP] = useState(next);
  const [opened, setOpened] = useState(new Date().toISOString().slice(0, 10));
  const [due, setDue] = useState(`${Number(next) + 1}-01-15`);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  if (!cfg) return <div className="center-load"><div className="spinner" /></div>;

  async function run() {
    setBusy(true);
    const { data, error } = await supabase.rpc("admin_rollover", { p_period: p.trim(), p_opened: opened, p_deadline: due });
    setBusy(false);
    if (error) { toast(error.message, "alert", true); return; }
    setDone(data as number); setTyped(""); reloadCfg(); bump();
    toast(tr(`Periode ${p} dimulai`, `Period ${p} started`));
  }
  async function saveDates() {
    const a = await supabase.from("config").update({ value: opened }).eq("key", "period_opened");
    const b = await supabase.from("config").update({ value: due }).eq("key", "deadline");
    if (a.error || b.error) { toast((a.error ?? b.error)!.message, "alert", true); return; }
    reloadCfg(); toast(tr("Tanggal periode berjalan diperbarui", "Current period dates updated"));
  }

  return (
    <>
      <div className="grid-2">
        <section className="panel">
          <div className="panel-h"><h2>{tr("Periode berjalan", "Current period")}</h2><span className="right tag info plain">{cfg.current_period}</span></div>
          <div className="panel-b">
            <dl className="dl"><dt>{tr("Dibuka", "Opened")}</dt><dd>{fmtDate(cfg.period_opened, lang)}</dd><dt>{tr("Batas Pembayaran Kas", "Due")}</dt><dd>{fmtDate(cfg.deadline, lang)}</dd></dl>
            <div className="form-grid">
              <div className="field"><label className="label" htmlFor="po">{tr("Tanggal dibuka", "Opening date")}</label><input id="po" type="date" className="input" value={opened} onChange={(e) => setOpened(e.target.value)} /></div>
              <div className="field"><label className="label" htmlFor="pd">{tr("Batas pembayaran", "Payment deadline")}</label><input id="pd" type="date" className="input" value={due} onChange={(e) => setDue(e.target.value)} /></div>
            </div>
            <button className="btn ghost" onClick={saveDates}>{tr("Simpan tanggal untuk periode berjalan", "Save dates for the current period")}</button>
          </div>
        </section>
        <section className="panel">
          <div className="panel-h"><h2>{tr("Mulai periode baru", "Start a new period")}</h2></div>
          <div className="panel-b">
            <div className="field"><label className="label" htmlFor="np">{tr("Nama periode baru", "New period name")}</label><input id="np" className="input mono" value={p} onChange={(e) => setP(e.target.value)} /></div>
            <ul className="log">
              <li>{tr("Konfirmasi data semua anggota kembali ke Belum untuk periode baru.", "Every member's confirmation resets to No for the new period.")}</li>
              <li>{tr(`Setiap anggota aktif mendapat baris Pembayaran Kas Belum bayar dengan kode IURAN${p}-xxxx.`, `Every active member gets an Unpaid contribution row with code IURAN${p}-xxxx.`)}</li>
              <li>{tr(`Data periode ${cfg.current_period} tetap tersimpan.`, `Period ${cfg.current_period} data stays stored.`)}</li>
              <li>{tr("Tanggal dibuka dan batas di kiri ikut dipakai.", "The opening date and deadline on the left are used.")}</li>
            </ul>
            <div className="field"><label className="label" htmlFor="ty">{tr(`Ketik ${p} untuk konfirmasi`, `Type ${p} to confirm`)}</label><input id="ty" className="input mono" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} /></div>
            <button className={"btn block" + (busy ? " loading" : "")} disabled={!p.trim() || typed.trim() !== p.trim()} onClick={run}><Icon name="refresh" />{tr(`Mulai periode ${p}`, `Start period ${p}`)}</button>
            {done != null && <div className="notice ok"><Icon name="check" /><span>{tr(`Periode ${p} dimulai · ${done} baris Pembayaran Kas dibuat.`, `Period ${p} started · ${done} contribution rows created.`)}</span></div>}
          </div>
        </section>
      </div>
      <PageNote>{tr("Jalankan sekali setahun, setelah jumlah Pembayaran Kas di Pengaturan sudah benar. Setelah itu kirim pengumuman dan pengingat dari halaman Pengingat.", "Run once a year, after the fee in Settings is right. Then send the announcement and reminders from the Reminders page.")}</PageNote>
    </>
  );
}
