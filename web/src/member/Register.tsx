import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ConfirmSheet } from "../components/ConfirmSheet";
import { FieldInput } from "../components/FieldInput";
import { Icon } from "../components/Icon";
import { PayAccount } from "../components/PayAccount";
import { MemberShell } from "../components/MemberShell";
import { NextStep } from "../components/NextStep";
import { SuccessHero } from "../components/SuccessMark";
import { Upload, type Uploaded } from "../components/Upload";
import { ApiError, api, errorText, type Method } from "../lib/api";
import { canonicalStudy, cascade } from "../lib/catalog";
import { FIELDS, GROUPS, missingRequired } from "../lib/fields";
import { fromDMY } from "../lib/format";
import { useLang, useT } from "../lib/i18n";
import { Privacy } from "./Lookup";

type Draft = { draft: string; form: Record<string, string>; consent: boolean; cert: Uploaded | null; proof: Uploaded | null; method: string };
const KEY = "ppi.registration";

function loadDraft(): Draft {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return { draft: crypto.randomUUID(), form: {}, consent: false, cert: null, proof: null, method: "" };
}
function saveDraft(d: Draft) { try { sessionStorage.setItem(KEY, JSON.stringify(d)); } catch { /* ignore */ } }

function useDraft() {
  const [d, setD] = useState<Draft>(loadDraft);
  const update = (p: Partial<Draft>) => setD((x) => { const n = { ...x, ...p }; saveDraft(n); return n; });
  return [d, update] as const;
}

function useOptions() {
  const [opts, setOpts] = useState<{ institutions: { id: string; name: string }[]; methods: Method[] }>({ institutions: [], methods: [] });
  useEffect(() => { api.options().then(setOpts).catch(() => {}); }, []);
  return opts;
}

// Registration asks every field except the optional health ones up front; passport is required unless TC Kimlik is given.
const REG_FIELDS = FIELDS;

export function RegisterForm() {
  const tr = useT();
  const { lang } = useLang();
  const nav = useNavigate();
  const [d, update] = useDraft();
  const { institutions } = useOptions();
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState(false);

  const v = (k: string) => d.form[k] ?? "";
  const set = (k: string, val: string) => update({ form: cascade(d.form, k, val, institutions) });

  function next() {
    const e: Record<string, string> = {};
    const req = tr("Wajib diisi.", "Required.");
    for (const f of REG_FIELDS) {
      const val = v(f.key).trim();
      if (f.required && !val) e[f.key] = req;
      if (f.type === "email" && val && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(val)) e[f.key] = errorText("invalid_email", lang);
      if (f.type === "date" && val && !fromDMY(val)) e[f.key] = tr("Tulis sebagai hh/bb/tttt.", "Write it as dd/mm/yyyy.");
    }
    const pp = v("passport").toUpperCase().replace(/[^0-9A-Z]/g, ""), tc = v("tc_kimlik").replace(/\D/g, "");
    if (pp && !/^[A-Z0-9]{6,9}$/.test(pp)) e.passport = errorText("invalid_passport", lang);
    if (e.institution_id && v("institution_other").trim()) delete e.institution_id;
    if (v("tc_kimlik") && !/^\d{11}$/.test(tc)) e.tc_kimlik = errorText("invalid_tc", lang);
    if (!d.consent) e.consent = tr("Centang persetujuan privasi untuk melanjutkan.", "Tick the privacy consent to continue.");
    setErrs(e);
    if (Object.keys(e).length) { setTimeout(() => document.querySelector<HTMLElement>(".invalid, #consent")?.focus(), 50); return; }
    const clean = canonicalStudy(d.form, institutions);
    if (clean !== d.form) update({ form: clean });
    setConfirming(true);
  }

  const n = Object.keys(errs).length;
  const missing = missingRequired(d.form);
  const left = missing.length + (d.consent ? 0 : 1);
  return (
    <MemberShell line="b" station={0}
      actions={<>
        <button className="btn ghost" onClick={() => nav("/")} aria-label={tr("Kembali", "Back")}><Icon name="arrowL" /></button>
        <button className="btn" disabled={left > 0} onClick={next}>
          {left > 0 ? (missing.length > 0 ? tr(`Lengkapi ${missing.length} kolom wajib dulu`, `Fill in ${missing.length} required field${missing.length > 1 ? "s" : ""} first`) : tr("Centang persetujuan privasi dulu", "Tick the privacy consent first"))
            : <>{tr("Periksa ringkasan & lanjut", "Review summary & continue")}<Icon name="arrowR" /></>}
        </button>
      </>}>
      <h1>{tr("Daftar sebagai anggota baru", "Register as a new member")}</h1>
      <p className="lede">{tr("Untuk mahasiswa Indonesia yang baru tiba di Bursa. Isi sesuai paspor; pilihan dari daftar membuat data rapi.", "For Indonesian students who've just arrived in Bursa. Fill in as in your passport; picking from lists keeps the register tidy.")}</p>
      {n > 0 && <div className="notice bad gap" role="alert"><Icon name="alert" /><span>{tr(`Masih ada ${n} kolom yang perlu diperbaiki. Kolomnya ditandai merah.`, `${n} field${n > 1 ? "s need" : " needs"} fixing. They're marked in red.`)}</span></div>}
      {GROUPS.map((g) => (
        <section className="fsec" key={g.key}>
          <h2>{g.label[lang]}</h2>
          <div className="two">
            {REG_FIELDS.filter((f) => f.group === g.key).map((f) => (
              <div key={f.key} style={f.type === "area" ? { gridColumn: "1 / -1" } : undefined}>
                <FieldInput f={f} value={v(f.key)} onChange={(val) => set(f.key, val)} error={errs[f.key]} institutions={institutions}
                  values={d.form} required={!!f.required} />
                {f.key === "tc_kimlik" && <span className="hint">{tr("Paspor atau TC Kimlik dipakai untuk masuk tahun depan.", "Your passport or TC Kimlik is how you'll sign in next year.")}</span>}
              </div>
            ))}
          </div>
        </section>
      ))}
      <section className="fsec">
        <label className="choice"><input id="consent" type="checkbox" checked={d.consent} onChange={(e) => update({ consent: e.target.checked })} /><span className="mark sq" />
          <span><b>{tr("Saya sudah membaca pemberitahuan privasi", "I have read the privacy notice")}</b><span className="d">{tr("Versi 1 · Desember 2026", "Version 1 · December 2026")}</span></span></label>
        {errs.consent && <p className="err gap-s"><Icon name="alert" size="s" />{errs.consent}</p>}
        <Privacy />
      </section>
      <NextStep>{tr("Tombol di bawah aktif setelah semua kolom bertanda * terisi dan persetujuan privasi dicentang. Anda melihat ringkasan data dulu, lalu mengunggah Kartu Pelajar / Öğrenci Belgesi dan bukti transfer Pembayaran Kas. Data Anda belum terkirim sampai Anda menekan ", "The button below turns on once every field marked * is filled and the privacy consent is ticked. You'll see a summary first, then upload your student card / Öğrenci Belgesi and the contribution transfer proof. Nothing is sent until you press ")}<b>{tr("Kirim pendaftaran", "Submit registration")}</b>.</NextStep>
      {confirming && (
        <ConfirmSheet values={d.form} institutions={institutions}
          title={tr("Apakah data Anda sudah benar?", "Is your data correct?")}
          lede={tr("Periksa sekali lagi. Anda masih bisa kembali dan mengubahnya.", "Check once more. You can still go back and change it.")}
          confirmLabel={tr("Ya, lanjut ke berkas", "Yes, continue to files")}
          onBack={() => setConfirming(false)} onConfirm={() => nav("/daftar/berkas")} />
      )}
    </MemberShell>
  );
}

export function RegisterFiles() {
  const tr = useT();
  const { lang } = useLang();
  const nav = useNavigate();
  const [d, update] = useDraft();
  const { methods } = useOptions();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const m = methods.find((x) => x.id === d.method) ?? methods[0];
  const ready = !!d.cert && !!d.proof && !!m?.account_number;

  useEffect(() => { if (!d.form.full_name) nav("/daftar", { replace: true }); }, [d.form.full_name, nav]);

  async function submit() {
    if (!d.cert) { setErr(errorText("certificate_required", lang)); return; }
    if (!m?.account_number) { setErr(errorText("invalid_method", lang)); return; }
    if (!d.proof) { setErr(errorText("proof_required", lang)); return; }
    setBusy(true); setErr(null);
    const payload: Record<string, unknown> = {};
    for (const f of FIELDS) {
      const val = (d.form[f.key] ?? "").trim();
      if (!val) continue;
      payload[f.key] = f.type === "date" ? fromDMY(val) : val;
    }
    payload.pay_now = true;
    payload.method_id = m.id;
    try {
      const r = await api.register(payload, d.draft);
      if (r.status === "rate_limited") { setErr(errorText("rate_limited", lang)); setBusy(false); return; }
      const email = String(payload.email ?? "");
      try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
      nav("/daftar/terkirim", { replace: true, state: { email } });
    } catch (e) { setErr(errorText(e instanceof ApiError ? e.code : "network", lang)); setBusy(false); }
  }

  return (
    <MemberShell line="b" station={1}
      actions={<>
        <button className="btn ghost" onClick={() => nav("/daftar")} aria-label={tr("Kembali", "Back")}><Icon name="arrowL" /></button>
        <button className={"btn" + (busy ? " loading" : "")} disabled={!ready} onClick={submit}>
          {ready ? <><Icon name="send" />{tr("Kirim pendaftaran", "Submit registration")}</>
            : !d.cert ? tr("Unggah Kartu Pelajar dulu", "Upload your student card first")
            : !d.proof ? tr("Unggah bukti transfer dulu", "Upload the transfer proof first")
            : tr("Rekening belum tersedia", "No account available yet")}
        </button>
      </>}>
      <h1>{tr("Berkas & Pembayaran Kas", "Files & contribution")}</h1>
      <p className="lede">{tr("Unggah surat keterangan mahasiswa, lalu lakukan Pembayaran Kas Tahunan dan unggah buktinya. Keduanya wajib untuk mendaftar.", "Upload your student certificate, then transfer the yearly contribution and upload the proof. Both are required to register.")}</p>
      <section className="fsec">
        <Upload label={tr("Kartu Pelajar / Öğrenci Belgesi", "Student card / Öğrenci Belgesi")}
          desc={tr("Unduh dari e-Devlet atau bagian kemahasiswaan kampus.", "Download it from e-Devlet or your student affairs office.")}
          required opts={{ scope: "registration", kind: "student_card", draft: d.draft }} value={d.cert} onChange={(u) => update({ cert: u })} />
      </section>
      <section className="fsec">
        <h2><Icon name="bank" />{tr("Pembayaran Kas", "Contribution")}</h2>
        {methods.length > 1 && (
          <div className="field"><label className="label" htmlFor="rm">{tr("Metode Pembayaran", "Payment method")}</label>
            <select id="rm" className="select" value={m?.id ?? ""} onChange={(e) => update({ method: e.target.value })}>{methods.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></div>
        )}
        {m && m.account_number ? <PayAccount m={m} methods={methods} className="gap-s" />
          : <div className="notice warn gap-s"><Icon name="alert" /><span>{tr("Rekening belum diatur pengurus. Pendaftaran bisa dikirim setelah rekening tersedia; hubungi pengurus PPI Bursa.", "The board hasn't set the account yet. You can submit once it's available; contact the PPI Bursa board.")}</span></div>}
        <p className="hint gap-s">{tr("Tulis nama lengkap Anda di berita transfer.", "Write your full name in the transfer note.")}</p>
        <div className="gap"><Upload label={tr("Upload Bukti Transfer/Dekont", "Upload transfer proof (dekont)")} required
          opts={{ scope: "registration", kind: "payment_proof", draft: d.draft }} value={d.proof} onChange={(u) => update({ proof: u })} /></div>
      </section>
      {err && <div className="notice bad gap" role="alert"><Icon name="alert" /><span>{err}</span></div>}
      <NextStep>{tr("Setelah ", "After ")}<b>{tr("Kirim pendaftaran", "Submit registration")}</b>{tr(", pengurus langsung menerima pemberitahuan, memeriksa pendaftaran dan bukti transfer Anda. Setelah disetujui, Anda bisa masuk dengan nomor paspor atau TC Kimlik.", ", the board is notified at once and checks your registration and transfer proof. Once approved, you can sign in with your passport or TC Kimlik number.")}</NextStep>
    </MemberShell>
  );
}

export function RegisterDone() {
  const tr = useT();
  const nav = useNavigate();
  const st = ((useLocation().state ?? {}) as { email?: string });
  return (
    <MemberShell line="b" station={2} actions={<button className="btn ghost" onClick={() => nav("/")}>{tr("Kembali ke halaman awal", "Back to the start")}</button>}>
      <SuccessHero title={tr("Pendaftaran terkirim!", "Registration sent!")}>
        <p>{tr("Pengurus PPI Bursa sudah menerima pendaftaran Anda dan akan memeriksanya.", "The PPI Bursa board has your registration and will review it.")}</p>
        {st.email && <p className="hint">{tr("Kabar selanjutnya dikirim ke ", "Updates go to ")}<span className="mono">{st.email}</span></p>}
      </SuccessHero>
      <p className="steps-h-inline">{tr("Yang terjadi selanjutnya", "What happens next")}</p>
      <ul className="summary reveal">
        <li><span className="dot h" /><div><b>{tr("Diperiksa pengurus", "Board review")}</b><span>{tr("Biasanya dalam satu minggu.", "Usually within a week.")}</span></div></li>
        <li><span className="dot h" /><div><b>{tr("Nomor anggota dibuat", "Member number created")}</b><span>{tr("Anda mendapat nomor anggota PPI Bursa.", "You get a PPI Bursa member number.")}</span></div></li>
        <li><span className="dot h" /><div><b>{tr("Masuk dengan paspor", "Sign in with your passport")}</b><span>{tr("Setelah disetujui, cukup masukkan nomor paspor atau TC Kimlik.", "Once approved, just enter your passport or TC Kimlik number.")}</span></div></li>
      </ul>
      <NextStep>{tr("Tidak ada lagi yang perlu Anda lakukan sekarang. Jika ada kesalahan data, masuk setelah disetujui lalu ubah sendiri di halaman Data.", "There's nothing more to do now. If something is wrong, sign in after approval and fix it yourself on the Data page.")}</NextStep>
    </MemberShell>
  );
}
