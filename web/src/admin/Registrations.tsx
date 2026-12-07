import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import { FIELDS, displayValue } from "../lib/fields";
import { ago } from "../lib/format";
import { useLang, useT } from "../lib/i18n";
import { supabase } from "../lib/supabase";
import { useAdmin } from "./ctx";
import { FilePreview, type FileRow } from "./FilePreview";
import { PageNote } from "./Shell";
import { must, useLoad } from "./util";

type Reg = { id: string; email: string; payload: Record<string, any>; status: string; duplicate_of: string | null; created_at: string; note: string | null;
  member_files: FileRow[]; dup: { full_name: string; member_no: number } | null };

export default function Registrations() {
  const tr = useT();
  const { lang } = useLang();
  const toast = useToast();
  const { bump } = useAdmin();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<"pending" | "approved" | "rejected">("pending");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const { data, reload } = useLoad(async () => {
    const [regs, inst] = await Promise.all([
      must(supabase.from("registrations").select("*, member_files(*), dup:members!registrations_duplicate_of_fkey(full_name,member_no)").eq("status", tab).order("created_at", { ascending: tab === "pending" }).limit(200)),
      must(supabase.from("institutions").select("id,name")),
    ]);
    return { regs: regs as Reg[], inst: inst as { id: string; name: string }[] };
  }, [tab]);

  const regs = data?.regs ?? [];
  const sel = regs.find((r) => r.id === params.get("id")) ?? regs[0];

  async function act(approve: boolean) {
    if (!sel) return;
    setBusy(true);
    const { data: res, error } = approve
      ? await supabase.rpc("admin_approve_registration", { p_id: sel.id })
      : await supabase.rpc("admin_reject_registration", { p_id: sel.id, p_note: note });
    setBusy(false);
    if (error) {
      toast(error.message.includes("identifier_taken") ? tr("Nomor paspor/TC sudah dipakai anggota lain. Tolak, atau perbaiki anggota lama dulu.", "The passport/TC number belongs to an existing member. Reject, or fix the existing member first.") : error.message, "alert", true);
      return;
    }
    toast(approve ? tr(`Anggota No. ${(res as { member_no: number }).member_no} dibuat`, `Member No. ${(res as { member_no: number }).member_no} created`) : tr("Pendaftaran ditolak", "Registration rejected"), approve ? "check" : "x");
    setNote(""); setParams({}); reload(); bump();
  }

  const p = sel?.payload ?? {};
  return (
    <>
      <div className="split">
        <section className="panel">
          <div className="tabs" role="tablist">{(["pending", "approved", "rejected"] as const).map((s) => (
            <button key={s} role="tab" aria-selected={tab === s} onClick={() => { setTab(s); setParams({}); }}>{s === "pending" ? tr("Menunggu", "Pending") : s === "approved" ? tr("Disetujui", "Approved") : tr("Ditolak", "Rejected")}</button>
          ))}</div>
          {!data ? <div className="empty"><div className="spinner" /></div> : regs.length === 0 ? <div className="empty"><Icon name="check" /><b>{tr("Tidak ada pendaftaran di sini", "No registrations here")}</b></div> : (
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>{tr("Nama", "Name")}</th><th>{tr("Institusi", "Institution")}</th><th>{tr("Dikirim", "Submitted")}</th><th>{tr("Tanda", "Flags")}</th></tr></thead>
              <tbody>{regs.map((r) => (
                <tr key={r.id} tabIndex={0} className={"click" + (sel?.id === r.id ? " sel" : "")} onClick={() => setParams({ id: r.id })} onKeyDown={(e) => e.key === "Enter" && setParams({ id: r.id })}>
                  <td className="nm"><b>{r.payload.full_name}</b><small className="mono">{r.email}</small></td>
                  <td>{data.inst.find((i) => i.id === r.payload.institution_id)?.name ?? r.payload.institution_other ?? "—"}</td>
                  <td>{ago(r.created_at, lang)}</td>
                  <td>{r.duplicate_of && <span className="tag bad">{tr("Duplikat?", "Duplicate?")}</span>} {r.member_files.some((f) => f.kind === "payment_proof") && <span className="tag info plain">{tr("Bukti bayar", "Paid")}</span>}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </section>
        {sel && (
          <aside className="panel detail">
            <div className="panel-h"><h2>{p.full_name}</h2><span className={"tag " + (sel.status === "pending" ? "wait" : sel.status === "approved" ? "ok" : "bad")}>{sel.status}</span></div>
            <div className="panel-b">
              {sel.dup && <div className="notice bad"><Icon name="dup" /><span><b>{tr("Kemungkinan duplikat.", "Possible duplicate.")}</b> {tr(`Nomor paspor/TC sama dengan anggota No. ${sel.dup.member_no} (${sel.dup.full_name}). Pendaftar tidak diberi tahu.`, `Same passport/TC as member No. ${sel.dup.member_no} (${sel.dup.full_name}). The applicant was not told.`)}</span></div>}
              <dl className="dl">
                {FIELDS.map((f) => {
                  const v = f.type === "identifier" ? (f.key === "passport" ? p.passport_last4 : p.tc_kimlik_last4) : p[f.key];
                  if (!v) return null;
                  return <div key={f.key} style={{ display: "contents" }}><dt>{f.label[lang]}</dt><dd className={f.type === "identifier" || f.type === "tel" ? "mono" : ""}>{f.type === "identifier" ? "•••• " + v : displayValue(p, f, lang, data!.inst)}</dd></div>;
                })}
              </dl>
              <h3 className="sec-h">{tr("Berkas", "Files")}</h3>
              {sel.member_files.length ? sel.member_files.map((f) => <FilePreview key={f.id} f={f} inline={f.kind === "payment_proof"} />) : <p className="hint">{tr("Tidak ada berkas.", "No files.")}</p>}
              {sel.status === "pending" ? (
                <>
                  <div className="field"><label className="label" htmlFor="rn">{tr("Catatan jika ditolak", "Note if rejected")} <span className="opt">· {tr("opsional", "optional")}</span></label><textarea id="rn" className="textarea" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></div>
                  <div className="btn-row">
                    <button className="btn danger" disabled={busy} onClick={() => act(false)}><Icon name="x" />{tr("Tolak", "Reject")}</button>
                    <button className={"btn ok" + (busy ? " loading" : "")} onClick={() => act(true)}><Icon name="check" />{tr("Setujui & buat anggota", "Approve & create member")}</button>
                  </div>
                </>
              ) : sel.note && <p className="hint">{sel.note}</p>}
            </div>
          </aside>
        )}
      </div>
      <PageNote>{tr("Setujui membuat anggota baru dengan nomor anggota permanen, kode referensi Pembayaran Kas, dan konfirmasi periode ini. Jika ada bukti transfer, pembayarannya langsung masuk antrian Pembayaran.", "Approving creates the member with a permanent member number, a contribution reference code and this period's confirmation. If a transfer proof is attached, the payment goes straight into the Payments queue.")}</PageNote>
    </>
  );
}
