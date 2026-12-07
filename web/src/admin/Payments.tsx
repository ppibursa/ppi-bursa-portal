import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import { ago, fmtDateTime, fmtMoney } from "../lib/format";
import { useLang, useT } from "../lib/i18n";
import { supabase } from "../lib/supabase";
import { useAdmin } from "./ctx";
import { FilePreview, type FileRow } from "./FilePreview";
import { PageNote } from "./Shell";
import { downloadCsv, must, useLoad } from "./util";

type Pay = { id: string; reference_code: string; status: string; amount: number | null; currency: string | null; submitted_at: string | null; note: string | null; verified_at: string | null;
  members: { id: string; full_name: string; member_no: number; arrival_year: number | null; whatsapp: string | null; lifecycle: string };
  payment_methods: { label: string } | null; member_files: FileRow | null };
const TABS = ["pending", "verified", "rejected", "unpaid"] as const;

export default function Payments() {
  const tr = useT();
  const { lang } = useLang();
  const toast = useToast();
  const { cfg, bump } = useAdmin();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("status") as (typeof TABS)[number]) || "pending";
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");

  const { data, reload } = useLoad(async () => {
    if (!cfg) return null;
    const [rows, stats] = await Promise.all([
      must(supabase.from("payments").select("*, members!inner(id,full_name,member_no,arrival_year,whatsapp,lifecycle), payment_methods(label), member_files!payments_proof_file_id_fkey(*)")
        .eq("period", cfg.current_period).eq("status", tab).eq("members.lifecycle", "active").order("submitted_at", { ascending: true, nullsFirst: false }).limit(1000)),
      must(supabase.from("v_payment_stats").select("status,n")),
    ]);
    return { rows: rows as Pay[], stats: Object.fromEntries((stats as { status: string; n: number }[]).map((s) => [s.status, s.n])) as Record<string, number> };
  }, [cfg?.current_period, tab]);

  const rows = (data?.rows ?? []).filter((r) => !q || (r.members.full_name + " " + r.reference_code).toLowerCase().includes(q.toLowerCase()));
  const sel = rows.find((r) => r.id === params.get("id")) ?? (tab === "pending" ? rows[0] : undefined);
  const allChecked = checks.ref && checks.amount && checks.funds;

  async function review(status: "verified" | "rejected" | "unpaid") {
    if (!sel) return;
    setBusy(true);
    const { error } = await supabase.rpc("admin_review_payment", { p_id: sel.id, p_status: status, p_note: note });
    setBusy(false);
    if (error) { toast(error.message, "alert", true); return; }
    toast(status === "verified" ? tr(`${sel.reference_code} terverifikasi`, `${sel.reference_code} verified`) : tr(`${sel.reference_code} diperbarui`, `${sel.reference_code} updated`), status === "verified" ? "check" : "x");
    setChecks({}); setNote(""); setParams(tab === "pending" ? {} : { status: tab }); reload(); bump();
  }

  const setTab = (s: string) => { setParams(s === "pending" ? {} : { status: s }); setChecks({}); };
  const label: Record<string, string> = { pending: tr("Menunggu", "Pending"), verified: tr("Terverifikasi", "Verified"), rejected: tr("Ditolak", "Rejected"), unpaid: tr("Belum bayar", "Unpaid") };

  return (
    <>
      <div className="split">
        <section className="panel">
          <div className="tabs" role="tablist">{TABS.map((s) => <button key={s} role="tab" aria-selected={tab === s} onClick={() => setTab(s)}>{label[s]}<span className="c">{data?.stats[s] ?? 0}</span></button>)}</div>
          <div className="filters">
            <div className="search"><Icon name="search" /><input className="input" placeholder={tr("Cari nama atau kode referensi", "Search name or reference code")} value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <button className="btn ghost sm" onClick={() => downloadCsv(`pembayaran-kas-${cfg?.current_period}-${tab}.csv`, [["reference_code", "member_no", "name", "status", "amount", "submitted_at"], ...rows.map((r) => [r.reference_code, r.members.member_no, r.members.full_name, r.status, r.amount, r.submitted_at])])}><Icon name="download" size="s" />CSV</button>
          </div>
          {!data ? <div className="empty"><div className="spinner" /></div> : rows.length === 0 ? <div className="empty"><Icon name="check" /><b>{tab === "pending" ? tr("Semua pembayaran sudah diperiksa", "All payments checked") : tr("Kosong", "Empty")}</b></div> : (
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>{tr("Kode referensi", "Reference")}</th><th>{tr("Anggota", "Member")}</th><th>{tr("Dikirim", "Submitted")}</th><th>{tr("Bukti", "Proof")}</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.id} tabIndex={0} className={"click" + (sel?.id === r.id ? " sel" : "")} onClick={() => { setParams({ ...(tab !== "pending" ? { status: tab } : {}), id: r.id }); setChecks({}); }} onKeyDown={(e) => e.key === "Enter" && setParams({ id: r.id })}>
                  <td className="mono">{r.reference_code}</td>
                  <td className="nm"><b>{r.members.full_name}</b><small>No. {r.members.member_no}{r.members.arrival_year ? " · " + r.members.arrival_year : ""}</small></td>
                  <td>{r.submitted_at ? ago(r.submitted_at, lang) : "—"}</td>
                  <td>{r.member_files ? <span className="tag info plain"><Icon name="file" size="s" />{tr("Ada", "Yes")}</span> : r.submitted_at ? <span className="tag plain">{tr("Menyusul", "To follow")}</span> : "—"}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </section>
        <aside className="panel detail">
          <div className="panel-h"><h2>{tr("Detail pembayaran", "Payment detail")}</h2></div>
          {!sel ? <div className="panel-b"><p className="hint">{tr("Pilih baris untuk melihat bukti dan memverifikasi.", "Select a row to see the proof and verify it.")}</p></div> : (
            <div className="panel-b">
              {sel.member_files ? <FilePreview f={sel.member_files} inline /> : sel.submitted_at ? <div className="notice warn"><Icon name="clock" /><span>{tr("Anggota memilih \"bukti menyusul\". Cocokkan dari kode referensi di mutasi.", "The member chose \"proof to follow\". Match by the reference code on the statement.")}</span></div> : null}
              <dl className="dl">
                <dt>{tr("Kode referensi", "Reference")}</dt><dd className="mono">{sel.reference_code}</dd>
                <dt>{tr("Anggota", "Member")}</dt><dd><Link to={`/admin/anggota?buka=${sel.members.id}`}>{sel.members.full_name}</Link> · No. {sel.members.member_no}</dd>
                <dt>{tr("Metode", "Method")}</dt><dd>{sel.payment_methods?.label ?? "—"}</dd>
                <dt>{tr("Jumlah", "Amount")}</dt><dd className="mono">{sel.amount != null ? fmtMoney(sel.amount, sel.currency ?? "IDR") : "—"}</dd>
                <dt>{tr("Dikirim", "Submitted")}</dt><dd>{sel.submitted_at ? fmtDateTime(sel.submitted_at, lang) : "—"}</dd>
                {sel.note && <><dt>{tr("Catatan", "Note")}</dt><dd>{sel.note}</dd></>}
              </dl>
              {sel.status === "pending" ? (
                <>
                  <div className="choices">
                    {([["ref", tr("Nama pengirim di bukti sesuai anggota", "Sender name on the proof matches the member")], ["amount", tr("Jumlah sesuai", "Amount matches")], ["funds", tr("Dana sudah masuk di mutasi rekening", "Funds appear on the statement")]] as const).map(([k, l]) => (
                      <label className="choice" key={k}><input type="checkbox" checked={!!checks[k]} onChange={(e) => setChecks({ ...checks, [k]: e.target.checked })} /><span className="mark sq" /><span><b style={{ fontSize: 14 }}>{l}</b></span></label>
                    ))}
                  </div>
                  <div className="field"><label className="label" htmlFor="pn">{tr("Catatan untuk anggota", "Note to the member")} <span className="opt">· {tr("wajib jika ditolak", "required to reject")}</span></label>
                    <textarea id="pn" className="textarea" rows={2} placeholder={tr("Misalnya: transfer belum terlihat di mutasi per 3 Des", "E.g. transfer not on the statement as of 3 Dec")} value={note} onChange={(e) => setNote(e.target.value)} /></div>
                  <div className="btn-row">
                    <button className="btn danger" disabled={busy || !note.trim()} onClick={() => review("rejected")}><Icon name="x" />{tr("Tolak", "Reject")}</button>
                    <button className={"btn ok" + (busy ? " loading" : "")} disabled={!allChecked} onClick={() => review("verified")}><Icon name="check" />{tr("Verifikasi", "Verify")}</button>
                  </div>
                </>
              ) : (
                <div className="btn-row">
                  {sel.status !== "verified" && <button className="btn ok" onClick={() => review("verified")}><Icon name="check" />{tr("Tandai terverifikasi", "Mark verified")}</button>}
                  {sel.status !== "unpaid" && <button className="btn ghost" onClick={() => review("unpaid")}>{tr("Kembalikan ke belum bayar", "Reset to unpaid")}</button>}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
      <PageNote>{tr("Verifikasi aktif setelah ketiga pemeriksaan dicentang. Menolak butuh catatan; anggota melihat catatan itu saat membuka halaman Bayar.", "Verify turns on once all three checks are ticked. Rejecting needs a note; the member sees it on their Pay page.")}</PageNote>
    </>
  );
}
