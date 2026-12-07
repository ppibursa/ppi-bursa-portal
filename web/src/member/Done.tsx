import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Loading, MemberShell } from "../components/MemberShell";
import { NextStep } from "../components/NextStep";
import { SuccessHero } from "../components/SuccessMark";
import { api, session } from "../lib/api";
import { fmtDate } from "../lib/format";
import { useLang, useT } from "../lib/i18n";
import { useMe } from "./useMe";

export default function Done() {
  const tr = useT();
  const { lang } = useLang();
  const nav = useNavigate();
  const { me } = useMe();
  if (!me) return <MemberShell line="m" station={4}><Loading /></MemberShell>;

  const life = me.member.lifecycle !== "active";
  const pay = me.payment?.status ?? "unpaid";
  const paid = pay === "verified" || pay === "pending";
  // Everything the member can do this period is done: data confirmed and, for active members, a payment sent.
  const allDone = !!me.confirmed_at && (life || paid);
  const first = String(me.member.full_name ?? "").trim().split(/\s+/)[0] ?? "";

  async function out() {
    try { await api.end(); } catch { /* session may already be gone */ }
    session.clear();
    nav("/", { replace: true, state: { bye: true } });
  }
  const li = (cls: string, b: string, s?: string) => <li><span className={"dot " + cls} /><div><b>{b}</b>{s && <span>{s}</span>}</div></li>;

  const items = <>
    {me.confirmed_at ? li("f", tr(`Data diperiksa untuk periode ${me.period}`, `Data checked for period ${me.period}`), fmtDate(me.confirmed_at, lang))
      : li("h", tr("Data belum dikonfirmasi", "Data not confirmed yet"), tr("Buka data Anda lagi lalu tekan Periksa ringkasan & lanjut.", "Open your data again and press Review summary & continue."))}
    {life && li("f", me.member.lifecycle === "alumni" ? tr("Status: alumni", "Status: alumni") : tr("Status: pindah dari Bursa", "Status: moved from Bursa"), tr("Pengurus sudah diberi tahu dan akan menghubungi Anda soal Pembayaran Kas.", "The board has been told and will contact you about the contribution."))}
    {!life && pay === "verified" && li("f", tr("Pembayaran Kas terverifikasi", "Contribution verified"), tr("Tidak ada yang perlu dibayar lagi.", "Nothing more to pay."))}
    {!life && pay === "pending" && li("f", tr("Bukti pembayaran terkirim", "Payment proof sent"), tr("Bendahara memverifikasi dalam ± 3 hari kerja. Anda tidak perlu melakukan apa-apa lagi.", "The treasurer verifies it within ≈ 3 working days. Nothing more for you to do."))}
    {!life && (pay === "unpaid" || pay === "rejected") && li("h", tr("Pembayaran Kas belum dilakukan", "Contribution not paid yet"), tr(`Bayar dan unggah bukti sebelum ${fmtDate(me.deadline, lang)}.`, `Pay and upload the proof before ${fmtDate(me.deadline, lang)}.`))}
  </>;

  if (allDone) {
    return (
      <MemberShell line="m" station={4} skip={life ? [3] : []} period={me.period}
        actions={<>
          <button className="btn ghost" onClick={() => nav("/m/data")}>{tr("Lihat data", "View data")}</button>
          <button className="btn" onClick={out}><Icon name="logout" />{tr("Keluar", "Sign out")}</button>
        </>}>
        <SuccessHero title={tr("Semua selesai!", "All done!")}>
          <p>{first ? tr(`Terima kasih, ${first}. `, `Thank you, ${first}. `) : tr("Terima kasih. ", "Thank you. ")}
            {tr(`Data dan Pembayaran Kas Anda untuk periode ${me.period} sudah tercatat.`, `Your data and contribution for ${me.period} are on record.`)}</p>
          <span className="member-no mono">{tr("ANGGOTA NO.", "MEMBER NO.")} {String(me.member.member_no).padStart(4, "0")}</span>
        </SuccessHero>
        <ul className="summary go reveal">{items}</ul>
        <NextStep>
          {tr("Tidak ada lagi yang perlu dilakukan. Tekan ", "There's nothing more to do. Press ")}<b>{tr("Keluar", "Sign out")}</b>{tr(" jika Anda memakai ponsel atau komputer bersama. Sampai jumpa di periode berikutnya!", " if you're on a shared phone or computer. See you next period!")}
        </NextStep>
      </MemberShell>
    );
  }

  const fixTo = !me.confirmed_at ? "/m/data" : "/m/bayar";
  return (
    <MemberShell line="m" station={4} skip={life ? [3] : []} period={me.period}
      actions={<>
        <button className="btn ghost" onClick={out} aria-label={tr("Keluar", "Sign out")}><Icon name="logout" /></button>
        <button className="btn" onClick={() => nav(fixTo)}>
          {!me.confirmed_at ? tr("Periksa data saya", "Check my data") : tr("Lanjut ke Pembayaran Kas", "Pay the contribution now")}<Icon name="arrowR" />
        </button>
      </>}>
      <h1>{tr("Hampir selesai", "Almost done")}</h1>
      <p className="lede">{tr("Masih ada satu langkah lagi sebelum semuanya beres.", "One more step before everything is sorted.")}</p>
      <ul className="summary gap-l">{items}</ul>
      <NextStep>
        {tr("Tekan ", "Press ")}<b>{!me.confirmed_at ? tr("Periksa data saya", "Check my data") : tr("Lanjut ke Pembayaran Kas", "Pay the contribution now")}</b>
        {tr(" untuk menyelesaikan langkah yang tersisa. Anda juga bisa keluar dan kembali lagi nanti dengan nomor paspor atau TC Kimlik.", " to finish the step that's left. You can also sign out and come back later with your passport or TC Kimlik number.")}
      </NextStep>
    </MemberShell>
  );
}
