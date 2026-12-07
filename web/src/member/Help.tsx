import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { MemberShell } from "../components/MemberShell";
import { NextStep } from "../components/NextStep";
import { SuccessHero } from "../components/SuccessMark";
import { ApiError, api, errorText } from "../lib/api";
import { useLang, useT } from "../lib/i18n";

/** Shown when a number is not found (the board was already notified), and as the general help form. */
export default function Help({ notFound }: { notFound?: boolean }) {
  const tr = useT();
  const { lang } = useLang();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { reportId?: string; last4?: string } };
  const reportId = loc.state?.reportId ?? null;
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [msg, setMsg] = useState("");
  const [errs, setErrs] = useState<Record<string, boolean>>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    const e = { name: !name.trim(), contact: !contact.trim() };
    setErrs(e);
    if (e.name || e.contact) return;
    setBusy(true); setErr(null);
    try {
      const r = await api.report(reportId, name, contact, msg);
      if (r.status === "rate_limited") setErr(errorText("rate_limited", lang));
      else nav("/bantuan/terkirim", { state: { contact } });
    } catch (e2) {
      setErr(errorText(e2 instanceof ApiError ? e2.code : "network", lang));
    } finally { setBusy(false); }
  }

  return (
    <MemberShell line="a" station={0}
      actions={<>
        {notFound
          ? <button className="btn ghost" onClick={() => nav("/masuk")}>{tr("Coba nomor lain", "Try another number")}</button>
          : <button className="btn ghost" onClick={() => nav("/")} aria-label={tr("Kembali", "Back")}><Icon name="arrowL" /></button>}
        <button className={"btn" + (busy ? " loading" : "")} onClick={send}><Icon name="send" />{tr("Kirim ke pengurus", "Send to the board")}</button>
      </>}>
      {notFound ? (
        <>
          <h1>{tr("Data Anda belum ditemukan", "We couldn't find your record yet")}</h1>
          <div className="notice ok gap"><Icon name="bell" /><span>
            <b>{tr("Pengurus sudah diberi tahu.", "The board has been notified.")}</b>{" "}
            {tr(`Kami mencatat nomor berakhiran ${loc.state?.last4 ?? "…"} yang tidak ditemukan.`, `We recorded that a number ending in ${loc.state?.last4 ?? "…"} was not found.`)}
          </span></div>
          <p className="lede gap">{tr("Tinggalkan nama dan nomor WhatsApp Anda supaya pengurus bisa menghubungi Anda dan memperbaiki datanya.", "Leave your name and WhatsApp number so the board can contact you and fix your record.")}</p>
          <div className="notice gap-s"><Icon name="info" /><span>{tr("Paspor baru diperpanjang? Coba masuk dengan nomor TC Kimlik, atau sebaliknya.", "Just renewed your passport? Try your TC Kimlik number, or the other way round.")}</span></div>
        </>
      ) : (
        <>
          <h1>{tr("Minta bantuan pengurus", "Ask the board for help")}</h1>
          <p className="lede">{tr("Untuk anggota yang belum punya nomor paspor atau TC Kimlik yang tercatat, atau yang datanya tidak bisa dibuka.", "For members with no passport or TC Kimlik on file, or whose record won't open.")}</p>
        </>
      )}
      <div className="stack gap-l">
        <div className="field">
          <label className="label" htmlFor="h-name">{tr("Nama lengkap", "Full name")}</label>
          <input id="h-name" className={"input" + (errs.name ? " invalid" : "")} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          {errs.name && <p className="err"><Icon name="alert" size="s" />{tr("Nama wajib diisi.", "Name is required.")}</p>}
        </div>
        <div className="field">
          <label className="label" htmlFor="h-contact">{tr("WhatsApp atau email yang aktif", "WhatsApp or email you use")}</label>
          <input id="h-contact" className={"input" + (errs.contact ? " invalid" : "")} placeholder="+90 5xx xxx xx xx" value={contact} onChange={(e) => setContact(e.target.value)} />
          {errs.contact && <p className="err"><Icon name="alert" size="s" />{tr("Isi WhatsApp atau email supaya pengurus bisa membalas.", "Enter WhatsApp or email so the board can reply.")}</p>}
        </div>
        <div className="field">
          <label className="label" htmlFor="h-msg">{tr("Ceritakan singkat masalahnya", "Briefly describe the problem")} <span className="opt">· {tr("opsional", "optional")}</span></label>
          <textarea id="h-msg" className="textarea" placeholder={tr("Misalnya: paspor baru diperpanjang, nomor lama 4 digit terakhir 4821", "E.g. I renewed my passport; old number ended in 4821")} value={msg} onChange={(e) => setMsg(e.target.value)} />
        </div>
        {err && <p className="err" role="alert"><Icon name="alert" size="s" />{err}</p>}
      </div>
      <NextStep>
        <b>{tr("Kirim ke pengurus", "Send to the board")}</b>{tr(" menambahkan kontak Anda ke pemberitahuan. Pengurus biasanya membalas dalam 1–3 hari lewat WhatsApp, lalu mengirim tautan pribadi untuk membuka data Anda.", " adds your contact to the notification. The board usually replies within 1–3 days on WhatsApp and sends a personal link to open your record.")}
      </NextStep>
    </MemberShell>
  );
}

export function HelpSent() {
  const tr = useT();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { contact?: string } };
  const [wa, setWa] = useState("");
  useEffect(() => { api.options().then((o) => setWa(o.contact_whatsapp ?? "")).catch(() => {}); }, []);
  const digits = wa.replace(/\D/g, "");
  return (
    <MemberShell line="a" station={1} actions={<button className="btn ghost" onClick={() => nav("/")}>{tr("Kembali ke halaman awal", "Back to the start")}</button>}>
      <SuccessHero title={tr("Terkirim ke pengurus!", "Sent to the board!")} size={112}>
        <p>{tr("Pengurus akan menghubungi Anda lewat ", "The board will contact you via ")}<span className="mono">{loc.state?.contact ?? "WhatsApp"}</span>.</p>
      </SuccessHero>
      <NextStep>{tr("Tunggu pesan dari pengurus. Jika dalam 3 hari belum ada kabar, hubungi sekretaris PPI Bursa", "Wait for a message from the board. If you hear nothing within 3 days, message the PPI Bursa secretary")}
        {digits.length >= 8
          ? <> {tr("lewat WhatsApp di ", "on WhatsApp at ")}<a href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer" className="mono">{wa}</a>.</>
          : tr(" di grup WhatsApp angkatan Anda.", " in your cohort's WhatsApp group.")}
      </NextStep>
    </MemberShell>
  );
}
