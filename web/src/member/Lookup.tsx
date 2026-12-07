import { useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { MemberShell } from "../components/MemberShell";
import { NextStep } from "../components/NextStep";
import { ApiError, api, errorText, session } from "../lib/api";
import { useLang, useT } from "../lib/i18n";

export function Privacy() {
  const tr = useT();
  return (
    <details className="privacy gap">
      <summary><Icon name="shield" size="s" />{tr("Data apa yang disimpan, dan untuk apa?", "What do we store, and why?")}<span className="chev"><Icon name="chevD" size="s" /></span></summary>
      <div className="body">
        <ul>
          <li>{tr("Data keanggotaan dipakai pengurus PPI Bursa untuk pendataan anggota, Pembayaran Kas, dan bantuan darurat.", "The PPI Bursa board uses membership data for the member register, contributions and emergency help.")}</li>
          <li>{tr("Nomor paspor dan TC Kimlik tidak disimpan utuh. Kami hanya menyimpan sidik acak (hash) dan 4 karakter terakhir.", "Passport and TC Kimlik numbers are never stored in full: only a one-way hash and the last 4 characters.")}</li>
          <li>{tr("Agama, golongan darah, dan alergi bersifat opsional dan hanya dilihat pengurus.", "Religion, blood type and allergies are optional and visible to the board only.")}</li>
          <li>{tr("Setiap perubahan dicatat. Anda bisa meminta data dihapus lewat pengurus.", "Every change is logged. You can ask the board to delete your data.")}</li>
        </ul>
        <span className="hint">{tr("Pemberitahuan privasi versi 1 · Desember 2026", "Privacy notice version 1 · December 2026")}</span>
      </div>
    </details>
  );
}

export default function Lookup() {
  const tr = useT();
  const { lang } = useLang();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { expired?: boolean } };
  const [num, setNum] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  /** Error feedback: set the message and give the field a short head-shake (skipped for reduced motion). */
  const fail = (m: string) => {
    setErr(m);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      inputRef.current?.animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(5px)" }, { transform: "translateX(-3px)" }, { transform: "translateX(0)" }],
        { duration: 320, easing: "cubic-bezier(.16, 1, .3, 1)" });
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const v = num.toUpperCase().replace(/[^0-9A-Z]/g, "");
    if (!v) return fail(tr("Masukkan nomor paspor atau nomor TC Kimlik.", "Enter your passport or TC Kimlik number."));
    if (v.length < 6) return fail(tr("Nomor ini terlalu pendek. Periksa lagi lalu coba sekali lagi.", "That number is too short. Check it and try again."));
    setErr(null); setBusy(true);
    try {
      const r = await api.lookup(v);
      if (r.status === "found" && r.token) { session.set(r.token); nav("/m/data"); }
      else if (r.status === "not_found") nav("/tidak-ditemukan", { state: { reportId: r.report_id, last4: v.slice(-4) } });
      else if (r.status === "rate_limited") fail(errorText("rate_limited", lang));
      else fail(tr("Nomor ini tidak valid. Paspor 6–9 huruf/angka, TC Kimlik 11 angka.", "That number isn't valid. Passport: 6–9 letters/digits. TC Kimlik: 11 digits."));
    } catch (e2) {
      fail(errorText(e2 instanceof ApiError ? e2.code : "network", lang));
    } finally { setBusy(false); }
  }

  return (
    <MemberShell line="m" station={0}
      actions={<>
        <button className="btn ghost" type="button" onClick={() => nav("/")} aria-label={tr("Kembali ke pilihan awal", "Back to the start")}><Icon name="arrowL" /></button>
        <button className={"btn" + (busy ? " loading" : "")} form="f-lookup" type="submit">{tr("Buka data saya", "Open my data")}<Icon name="arrowR" /></button>
      </>}>
      <h1>{tr("Cek data & Pembayaran Kas Tahunan", "Check your data & pay the yearly contribution")}</h1>
      <p className="lede">{tr("Masukkan nomor paspor atau nomor TC Kimlik Anda. Data keanggotaan Anda langsung terbuka.", "Enter your passport or TC Kimlik number. Your membership record opens straight away.")}</p>
      {loc.state?.expired && <div className="notice warn gap"><Icon name="clock" /><span>{tr("Sesi Anda sudah berakhir (30 menit). Masukkan nomor Anda lagi.", "Your session ended (30 minutes). Enter your number again.")}</span></div>}
      <form id="f-lookup" className="stack gap-l" onSubmit={submit} noValidate>
        <div className="field">
          <label className="label" htmlFor="num">{tr("Nomor paspor atau nomor TC Kimlik", "Passport or TC Kimlik number")}</label>
          <input id="num" ref={inputRef} className={"input big" + (err ? " invalid" : "")} value={num} onChange={(e) => setNum(e.target.value)}
            autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-describedby="num-h" />
          <span className="hint" id="num-h">{tr("Paspor: huruf dan angka, contoh A12345678. TC Kimlik: 11 angka, contoh 9xxxxxxxxxx.", "Passport: letters and digits, e.g. A12345678. TC Kimlik: 11 digits, e.g. 9xxxxxxxxxx.")}</span>
          {err && <p className="err" role="alert"><Icon name="alert" size="s" />{err}</p>}
        </div>
      </form>
      <nav className="alt gap-l">
        <Link to="/bantuan"><span className="tile" aria-hidden="true"><Icon name="lifebuoy" /></span><span>{tr("Tidak punya paspor atau TC Kimlik?", "No passport or TC Kimlik number?")}<span className="d">{tr("Minta pengurus membukakan data Anda", "Ask the board to open your record")}</span></span><span className="chev"><Icon name="chevR" /></span></Link>
      </nav>
      <Privacy />
      <NextStep>
        {tr("Tekan ", "Press ")}<b>{tr("Buka data saya", "Open my data")}</b>{tr(". Jika nomor dikenali, data Anda langsung tampil untuk diperiksa. Jika tidak, pengurus otomatis menerima pemberitahuan dan akan menghubungi Anda.", ". If the number is recognised, your record opens for checking. If not, the board is notified automatically and will contact you.")}
      </NextStep>
    </MemberShell>
  );
}
