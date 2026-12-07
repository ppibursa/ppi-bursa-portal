import { useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Loading, MemberShell } from "../components/MemberShell";
import { NextStep } from "../components/NextStep";
import { api, session } from "../lib/api";
import { fmtDate } from "../lib/format";
import { useLang, useT } from "../lib/i18n";
import { useMe } from "./useMe";

export default function Done() {
  const tr = useT();
  const { lang } = useLang();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { study?: string; paid?: string } };
  const { me } = useMe();
  if (!me) return <MemberShell line="m" station={4}><Loading /></MemberShell>;

  const life = me.member.lifecycle !== "active";
  const pay = me.payment?.status ?? "unpaid";
  async function out() {
    try { await api.end(); } catch { /* session may already be gone */ }
    session.clear();
    nav("/", { replace: true, state: { bye: true } });
  }
  const li = (cls: string, b: string, s?: string) => <li><span className={"dot " + cls} /><div><b>{b}</b>{s && <span>{s}</span>}</div></li>;

  return (
    <MemberShell line="m" station={4} skip={life ? [3] : []} period={me.period}
      actions={<>
        <button className="btn ghost" onClick={() => nav("/m/data")}>{tr("Lihat data lagi", "View my data again")}</button>
        <button className="btn" onClick={out}><Icon name="logout" />{tr("Keluar", "Sign out")}</button>
      </>}>
      <h1>{tr("Selesai. Terima kasih!", "Done. Thank you!")}</h1>
      <div className="terminus gap-l"><span className="ring"><Icon name="check" size="l" /></span><div>
        <b>{tr("Anda sampai di stasiun terakhir", "You've reached the last station")}</b><br />
        <span className="hint">{tr(`Anggota No. ${me.member.member_no}`, `Member No. ${me.member.member_no}`)}</span></div></div>
      <ul className="summary gap">
        {me.confirmed_at ? li("f", tr(`Data diperiksa untuk periode ${me.period}`, `Data checked for period ${me.period}`), fmtDate(me.confirmed_at, lang))
          : li("h", tr("Data belum dikonfirmasi", "Data not confirmed yet"), tr("Buka Lihat data lagi lalu tekan Semua benar.", "Open View my data again and press All correct."))}
        {life && li("w", me.member.lifecycle === "alumni" ? tr("Status: alumni", "Status: alumni") : tr("Status: pindah dari Bursa", "Status: moved from Bursa"), tr("Pengurus sudah diberi tahu dan akan menghubungi Anda soal iuran.", "The board has been told and will contact you about the contribution."))}
        {!life && pay === "verified" && li("f", tr("Iuran terverifikasi", "Contribution verified"), me.reference_code)}
        {!life && pay === "pending" && li("w", tr("Pembayaran menunggu verifikasi", "Payment awaiting verification"), me.reference_code)}
        {!life && (pay === "unpaid" || pay === "rejected") && li("h", tr("Iuran belum dibayar", "Contribution not paid yet"), tr(`Bayar sebelum ${fmtDate(me.deadline, lang)} dengan kode ${me.reference_code}.`, `Pay before ${fmtDate(me.deadline, lang)} using code ${me.reference_code}.`))}
        {loc.state?.paid === "later" && !life && li("h", tr("Anda memilih bayar nanti", "You chose to pay later"), tr("Masuk lagi kapan saja untuk mengunggah bukti.", "Sign in again any time to upload the proof."))}
      </ul>
      <NextStep>
        {tr("Tekan ", "Press ")}<b>{tr("Keluar", "Sign out")}</b>{tr(" jika Anda memakai ponsel atau komputer bersama. Data Anda bisa diperbarui lagi kapan saja dengan nomor paspor atau TC Kimlik.", " if you're on a shared phone or computer. You can update your data again any time with your passport or TC Kimlik number.")}
      </NextStep>
    </MemberShell>
  );
}
