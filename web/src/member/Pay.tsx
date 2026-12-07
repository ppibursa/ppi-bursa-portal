import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { PayAccount, amountShort, baseIdr } from "../components/PayAccount";
import { Loading, MemberShell } from "../components/MemberShell";
import { NextStep } from "../components/NextStep";
import { Upload, type Uploaded } from "../components/Upload";
import { ApiError, api, errorText } from "../lib/api";
import { daysBetween, fmtDate, fmtMoney } from "../lib/format";
import { useLang, useT } from "../lib/i18n";
import { useMe } from "./useMe";

export default function Pay() {
  const tr = useT();
  const { lang } = useLang();
  const nav = useNavigate();
  const { me } = useMe();
  const [method, setMethod] = useState<string>("");
  const [proof, setProof] = useState<Uploaded | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (me && !method) setMethod(me.payment?.method_id ?? me.methods[0]?.id ?? ""); }, [me, method]);
  if (!me) return <MemberShell line="m" station={3}><Loading /></MemberShell>;

  const m = me.methods.find((x) => x.id === method);
  const status = me.payment?.status ?? "unpaid";
  const opened = new Date(me.period_opened + "T00:00:00"), due = new Date(me.deadline + "T00:00:00"), now = new Date();
  const total = Math.max(1, daysBetween(opened, due)), day = Math.min(total, Math.max(0, daysBetween(opened, now)));
  const pct = (day / total) * 100;
  const left = daysBetween(now, due);

  async function submit() {
    if (!m) { setErr(errorText("invalid_method", lang)); return; }
    setBusy(true); setErr(null);
    try {
      const r = await api.submitPayment(m.id, proof?.fileId ?? null);
      nav("/m/selesai", { state: { paid: r.status } });
    } catch (e) { setErr(errorText(e instanceof ApiError ? e.code : "network", lang)); setBusy(false); }
  }

  if (status === "verified" || status === "pending") {
    return (
      <MemberShell line="m" station={3} period={me.period} actions={<button className="btn" onClick={() => nav("/m/selesai")}>{tr("Lanjut ke ringkasan", "Continue to summary")}<Icon name="arrowR" /></button>}>
        <h1>{tr(`Pembayaran Kas ${me.period}`, `${me.period} contribution`)}</h1>
        <div className={"terminus gap-l" + (status === "pending" ? " warn" : "")}><span className="ring"><Icon name={status === "verified" ? "check" : "clock"} /></span><div>
          <b>{status === "verified" ? tr("Pembayaran Kas Anda sudah terverifikasi", "Your contribution is verified") : tr("Pembayaran sedang diperiksa bendahara", "The treasurer is checking your payment")}</b></div></div>
        <NextStep>{status === "verified" ? tr("Tidak ada yang perlu dibayar lagi untuk periode ini.", "Nothing more to pay this period.") : tr("Anda akan melihat status Terverifikasi di sini setelah bendahara mencocokkan transfer Anda, biasanya dalam 3 hari kerja.", "You'll see Verified here once the treasurer matches your transfer, usually within 3 working days.")}</NextStep>
      </MemberShell>
    );
  }

  const ready = !!m && !!m.account_number && !!proof;
  return (
    <MemberShell line="m" station={3} period={me.period}
      actions={<>
        <button className="btn ghost" onClick={() => nav("/m/status")} aria-label={tr("Kembali", "Back")}><Icon name="arrowL" /></button>
        <button className={"btn" + (busy ? " loading" : "")} disabled={!ready} onClick={submit}>
          {ready ? <><Icon name="send" />{tr("Kirim pembayaran", "Submit payment")}</> : tr("Unggah bukti transfer dulu", "Upload the transfer proof first")}
        </button>
      </>}>
      <h1>{tr(`Pembayaran Kas Tahunan PPI Bursa ${me.period}`, `PPI Bursa ${me.period} contribution`)}</h1>
      <p className="lede">{baseIdr(me.methods) != null
        ? tr(`Pembayaran Kas per orang sebesar ${fmtMoney(baseIdr(me.methods))} dan bisa dibayarkan dalam bentuk lira, disesuaikan dengan kurs Xe. Transfer ke salah satu rekening di bawah, lalu unggah buktinya.`, `The contribution is ${fmtMoney(baseIdr(me.methods))} per person and can be paid in lira at the Xe rate. Transfer to one of the accounts below, then upload the proof.`)
        : tr("Transfer ke rekening di bawah, lalu unggah buktinya.", "Transfer to the account below, then upload the proof.")}</p>
      {status === "rejected" && <div className="notice bad gap"><Icon name="alert" /><span><b>{tr("Pembayaran sebelumnya ditolak.", "Your previous payment was rejected.")}</b> {me.payment?.note}</span></div>}
      {me.methods.length > 1 && (
        <div className="field gap-l"><span className="label">{tr("Metode Pembayaran", "Payment method")}</span>
          <div className="choices">{me.methods.map((x) => (
            <label className="choice" key={x.id}><input type="radio" name="method" checked={method === x.id} onChange={() => setMethod(x.id)} /><span className="mark" />
              <span><b>{x.label}</b><span className="d">{x.currency} · {amountShort(x, me.methods, tr)}</span></span></label>
          ))}</div></div>
      )}
      {m && m.account_number ? <PayAccount m={m} methods={me.methods} /> : (
        <div className="notice warn gap"><Icon name="alert" /><span>{tr("Rekening pembayaran belum diatur pengurus. Masuk lagi setelah pengurus mengumumkan rekeningnya di grup WhatsApp.", "The board hasn't set the payment account yet. Sign in again once the board announces the account in the WhatsApp group.")}</span></div>
      )}
      <div className="field gap-l"><span className="label"><Icon name="calendar" size="s" />{tr("Batas pembayaran", "Payment deadline")}</span>
        <div className="timeline"><div className="track"><i style={{ width: pct + "%" }} /><b style={{ left: pct + "%" }} /></div>
          <div className="ends"><span>{tr("Dibuka", "Opened")} {fmtDate(opened, lang)}</span><span>{tr("Batas", "Due")} {fmtDate(due, lang)}</span></div>
          <p className="now">{left >= 0 ? tr(`Sisa ${left} hari.`, `${left} days left.`) : tr("Batas waktu sudah lewat. Tetap bayar dan hubungi bendahara.", "The deadline has passed. Pay anyway and contact the treasurer.")}</p></div></div>
      <section className="fsec">
        <h2><Icon name="upload" />{tr("Upload Bukti Transfer/Dekont", "Upload transfer proof (dekont)")}</h2>
        <Upload label={tr("Foto atau PDF bukti transfer", "Photo or PDF of the transfer")} required opts={{ scope: "member", kind: "payment_proof" }} value={proof} onChange={setProof} />
      </section>
      {err && <div className="notice bad gap" role="alert"><Icon name="alert" /><span>{err}</span></div>}
      <NextStep>
        <b>{tr("Kirim pembayaran", "Submit payment")}</b>{tr(" aktif setelah Anda mengunggah bukti transfer. Bendahara mencocokkan bukti dengan mutasi rekening, biasanya dalam 3 hari kerja.", " turns on once you upload the transfer proof. The treasurer matches it against the bank statement, usually within 3 working days.")}
      </NextStep>
    </MemberShell>
  );
}
