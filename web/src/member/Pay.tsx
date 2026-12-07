import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Loading, MemberShell } from "../components/MemberShell";
import { NextStep } from "../components/NextStep";
import { useToast } from "../components/Toast";
import { Upload, type Uploaded } from "../components/Upload";
import { ApiError, api, errorText } from "../lib/api";
import { daysBetween, fmtDate, fmtMoney } from "../lib/format";
import { useLang, useT } from "../lib/i18n";
import { useMe } from "./useMe";

export default function Pay() {
  const tr = useT();
  const { lang } = useLang();
  const nav = useNavigate();
  const toast = useToast();
  const { me } = useMe();
  const [method, setMethod] = useState<string>("");
  const [proof, setProof] = useState<Uploaded | null>(null);
  const [later, setLater] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (me && !method) setMethod(me.payment?.method_id ?? me.methods[0]?.id ?? ""); }, [me, method]);
  if (!me) return <MemberShell line="m" station={3}><Loading /></MemberShell>;

  const m = me.methods.find((x) => x.id === method);
  const ref = me.reference_code;
  const status = me.payment?.status ?? "unpaid";
  const opened = new Date(me.period_opened + "T00:00:00"), due = new Date(me.deadline + "T00:00:00"), now = new Date();
  const total = Math.max(1, daysBetween(opened, due)), day = Math.min(total, Math.max(0, daysBetween(opened, now)));
  const pct = (day / total) * 100;
  const left = daysBetween(now, due);
  const copy = (v: string) => { navigator.clipboard?.writeText(v).catch(() => {}); toast(tr("Disalin: ", "Copied: ") + v, "copy"); };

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
        <h1>{tr(`Iuran ${me.period}`, `${me.period} contribution`)}</h1>
        <div className={"terminus gap-l" + (status === "pending" ? " warn" : "")}><span className="ring"><Icon name={status === "verified" ? "check" : "clock"} /></span><div>
          <b>{status === "verified" ? tr("Iuran Anda sudah terverifikasi", "Your contribution is verified") : tr("Pembayaran sedang diperiksa bendahara", "The treasurer is checking your payment")}</b><br />
          <span className="hint mono">{ref}</span></div></div>
        <NextStep>{status === "verified" ? tr("Tidak ada yang perlu dibayar lagi untuk periode ini.", "Nothing more to pay this period.") : tr("Anda akan melihat status Terverifikasi di sini setelah bendahara mencocokkan transfer Anda, biasanya dalam 3 hari kerja.", "You'll see Verified here once the treasurer matches your transfer, usually within 3 working days.")}</NextStep>
      </MemberShell>
    );
  }

  const ready = !!m && m.account_number && (proof || later);
  return (
    <MemberShell line="m" station={3} period={me.period}
      actions={<>
        <button className="btn ghost" onClick={() => nav("/m/selesai", { state: { paid: "later" } })}>{tr("Bayar nanti", "Pay later")}</button>
        <button className={"btn" + (busy ? " loading" : "")} disabled={!ready} onClick={submit}><Icon name="send" />{tr("Kirim pembayaran", "Submit payment")}</button>
      </>}>
      <h1>{tr(`Bayar iuran ${me.period}`, `Pay the ${me.period} contribution`)}</h1>
      <p className="lede">{tr("Transfer ke rekening di bawah dengan kode referensi Anda, lalu unggah buktinya.", "Transfer to the account below with your reference code, then upload the proof.")}</p>
      {status === "rejected" && <div className="notice bad gap"><Icon name="alert" /><span><b>{tr("Pembayaran sebelumnya ditolak.", "Your previous payment was rejected.")}</b> {me.payment?.note}</span></div>}
      {me.methods.length > 1 && (
        <div className="field gap-l"><span className="label">{tr("Cara pembayaran", "Payment method")}</span>
          <div className="choices">{me.methods.map((x) => (
            <label className="choice" key={x.id}><input type="radio" name="method" checked={method === x.id} onChange={() => setMethod(x.id)} /><span className="mark" />
              <span><b>{x.label}</b><span className="d">{x.currency}{x.amount != null ? " · " + fmtMoney(x.amount, x.currency) : ""}</span></span></label>
          ))}</div></div>
      )}
      <div className="ref-sign gap">
        <div className="k">{tr("Kode referensi Anda", "Your reference code")}</div>
        <div className="code">{ref.replace(/\d{4}$/, "")}<em>{ref.slice(-4)}</em></div>
        <p className="how">{tr("Tulis kode ini lengkap di berita transfer. Empat angka besar adalah nomor anggota Anda.", "Write the full code in the transfer note. The four large digits are your member number.")}</p>
        <div className="row2"><span>{tr("Khusus untuk Anda", "Unique to you")}</span><button className="btn sm" onClick={() => copy(ref)}><Icon name="copy" size="s" />{tr("Salin kode", "Copy code")}</button></div>
      </div>
      {m && m.account_number ? (
        <div className="kv gap">
          <div className="k">{tr("Bank", "Bank")}</div><div className="v">{m.bank_name || m.label}</div><div className="c" />
          <div className="k">{tr("Nomor rekening", "Account number")}</div><div className="v mono">{m.account_number}</div><div className="c"><button onClick={() => copy(m.account_number.replace(/\D/g, ""))} aria-label={tr("Salin", "Copy")}><Icon name="copy" size="s" /></button></div>
          <div className="k">{tr("Atas nama", "Account holder")}</div><div className="v">{m.account_holder || "PPI Bursa"}</div><div className="c" />
          <div className="k">{tr("Jumlah", "Amount")}</div><div className="v mono">{m.amount != null ? fmtMoney(m.amount, m.currency) : tr("Ditetapkan pengurus", "Set by the board")}</div><div className="c">{m.amount != null && <button onClick={() => copy(String(m.amount))} aria-label={tr("Salin", "Copy")}><Icon name="copy" size="s" /></button>}</div>
        </div>
      ) : (
        <div className="notice warn gap"><Icon name="alert" /><span>{tr("Rekening pembayaran belum diatur pengurus. Tekan Bayar nanti, lalu masuk lagi setelah pengurus mengumumkan rekeningnya di grup WhatsApp.", "The board hasn't set the payment account yet. Press Pay later, then sign in again once the board announces the account in the WhatsApp group.")}</span></div>
      )}
      {m?.instructions && <p className="hint gap-s">{m.instructions}</p>}
      <div className="field gap-l"><span className="label"><Icon name="calendar" size="s" />{tr("Batas pembayaran", "Payment deadline")}</span>
        <div className="timeline"><div className="track"><i style={{ width: pct + "%" }} /><b style={{ left: pct + "%" }} /></div>
          <div className="ends"><span>{tr("Dibuka", "Opened")} {fmtDate(opened, lang)}</span><span>{tr("Batas", "Due")} {fmtDate(due, lang)}</span></div>
          <p className="now">{left >= 0 ? tr(`Sisa ${left} hari.`, `${left} days left.`) : tr("Batas waktu sudah lewat. Tetap bayar dan hubungi bendahara.", "The deadline has passed. Pay anyway and contact the treasurer.")}</p></div></div>
      <section className="fsec">
        <h2><Icon name="upload" />{tr("Bukti transfer", "Transfer proof")}</h2>
        <Upload label={tr("Foto atau PDF bukti transfer", "Photo or PDF of the transfer")} opts={{ scope: "member", kind: "payment_proof" }} value={proof} onChange={setProof} />
        <label className="choice gap-s"><input type="checkbox" checked={later} onChange={(e) => setLater(e.target.checked)} /><span className="mark sq" />
          <span><b>{tr("Sudah transfer, bukti menyusul", "I've transferred, proof to follow")}</b><span className="d">{tr("Bendahara tetap bisa mencocokkan dari kode referensi.", "The treasurer can still match it by the reference code.")}</span></span></label>
      </section>
      {err && <div className="notice bad gap" role="alert"><Icon name="alert" /><span>{err}</span></div>}
      <NextStep>
        <b>{tr("Kirim pembayaran", "Submit payment")}</b>{tr(" aktif setelah Anda mengunggah bukti atau mencentang Sudah transfer. Bendahara mencocokkan kode referensi dengan mutasi rekening, biasanya dalam 3 hari kerja. Belum transfer? Pilih ", " turns on once you upload proof or tick I've transferred. The treasurer matches the reference code against the bank statement, usually within 3 working days. Not paid yet? Choose ")}<b>{tr("Bayar nanti", "Pay later")}</b>.
      </NextStep>
    </MemberShell>
  );
}
