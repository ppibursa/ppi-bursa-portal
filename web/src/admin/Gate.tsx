import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { Emblem } from "../components/Brand";
import { Icon } from "../components/Icon";
import { LangToggle, useT } from "../lib/i18n";
import { supabase } from "../lib/supabase";

type Stage = "loading" | "login" | "enroll" | "challenge" | "noaccess" | "ok";
export type AdminInfo = { email: string; name: string; role: string; userId: string };

function Card({ children }: { children: ReactNode }) {
  useEffect(() => { document.title = "Admin · PPI Bursa"; }, []);
  return (
    <div className="login"><div className="login-card">
      <div className="lh"><Emblem size={44} decorative /><b>PPI Bursa</b><span className="tag plain" style={{ marginLeft: "auto", background: "var(--wine)", color: "var(--on-wine)" }}>Admin</span><span style={{ color: "var(--wine)" }}><LangToggle /></span></div>
      <div className="lb">{children}</div>
    </div></div>
  );
}

/** Email + password, then TOTP (enrolled on first sign-in). Only aal2 sessions of users in admin_users pass. */
export function AdminGate({ children }: { children: (info: AdminInfo, signOut: () => void) => ReactNode }) {
  const tr = useT();
  const [stage, setStage] = useState<Stage>("loading");
  const [session, setSession] = useState<Session | null>(null);
  const [info, setInfo] = useState<AdminInfo | null>(null);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [enroll, setEnroll] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [factorId, setFactorId] = useState<string | null>(null);

  const evaluate = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s) { setStage("login"); return; }
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel !== "aal2") {
      const { data: f } = await supabase.auth.mfa.listFactors();
      const verified = f?.totp?.find((x) => x.status === "verified");
      if (verified) { setFactorId(verified.id); setStage("challenge"); }
      else setStage("enroll");
      return;
    }
    const { data: who } = await supabase.rpc("admin_whoami");
    const w = who as { is_admin_user: boolean; display_name: string; role: string } | null;
    if (!w?.is_admin_user) { setStage("noaccess"); return; }
    setInfo({ email: s.user.email ?? "", name: w.display_name || (s.user.email ?? "").split("@")[0], role: w.role, userId: s.user.id });
    setStage("ok");
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => evaluate(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { if (_e === "SIGNED_OUT") evaluate(null); else if (_e === "TOKEN_REFRESHED") setSession(s); });
    return () => sub.subscription.unsubscribe();
  }, [evaluate]);

  useEffect(() => {
    if (stage !== "enroll" || enroll) return;
    (async () => {
      const { data: f } = await supabase.auth.mfa.listFactors();
      for (const x of f?.all ?? []) if (x.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: x.id });
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "PPI Bursa " + Date.now() });
      if (error || !data || data.type !== "totp") { setErr(error?.message ?? "MFA"); return; }
      setEnroll({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    })();
  }, [stage, enroll]);

  const signOut = useCallback(async () => { await supabase.auth.signOut(); setEnroll(null); setInfo(null); setStage("login"); }, []);

  async function login(e: FormEvent) {
    e.preventDefault(); setErr(null); setBusy(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: pw });
    setBusy(false);
    if (error) { setErr(tr("Email atau kata sandi salah.", "Wrong email or password.")); return; }
    setPw(""); evaluate(data.session);
  }
  async function verify(e: FormEvent) {
    e.preventDefault(); setErr(null); setBusy(true);
    const id = stage === "enroll" ? enroll?.id : factorId;
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: id!, code: code.trim() });
    setBusy(false);
    if (error) { setErr(tr("Kode salah atau sudah kedaluwarsa. Coba kode terbaru.", "Wrong or expired code. Try the newest code.")); return; }
    setCode("");
    const { data } = await supabase.auth.getSession();
    evaluate(data.session);
  }

  if (stage === "ok" && info) return <>{children(info, signOut)}</>;
  if (stage === "loading") return <div className="login"><div className="spinner" /></div>;

  if (stage === "login") return (
    <Card>
      <h1>{tr("Masuk pengurus", "Board sign-in")}</h1>
      <p className="lede">{tr("Hanya untuk sekretaris, bendahara, dan pengurus PPI Bursa.", "For the PPI Bursa secretary, treasurer and board only.")}</p>
      <form onSubmit={login} className="stack">
        <div className="field"><label className="label" htmlFor="le">Email</label><input id="le" className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        <div className="field"><label className="label" htmlFor="lp">{tr("Kata sandi", "Password")}</label><input id="lp" className="input" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></div>
        {err && <p className="err"><Icon name="alert" size="s" />{err}</p>}
        <button className={"btn block" + (busy ? " loading" : "")} type="submit">{tr("Masuk", "Sign in")}<Icon name="arrowR" /></button>
      </form>
      <p className="hint">{tr("Setelah kata sandi, Anda diminta kode 6 angka dari aplikasi authenticator.", "After your password you'll be asked for a 6-digit code from an authenticator app.")}</p>
    </Card>
  );

  if (stage === "enroll") return (
    <Card>
      <h1>{tr("Pasang authenticator", "Set up your authenticator")}</h1>
      <p className="lede">{tr("Sekali saja: pindai kode QR dengan Google Authenticator, Microsoft Authenticator, atau aplikasi sejenis, lalu masukkan 6 angka yang muncul.", "One time only: scan the QR code with Google Authenticator, Microsoft Authenticator or similar, then enter the 6 digits it shows.")}</p>
      {enroll ? <div className="qr"><img src={enroll.qr} alt={tr("Kode QR authenticator", "Authenticator QR code")} /></div> : <div className="qr"><div className="spinner" /></div>}
      {enroll && <p className="hint">{tr("Tidak bisa memindai? Ketik kunci ini: ", "Can't scan? Type this key: ")}<span className="mono" style={{ overflowWrap: "anywhere" }}>{enroll.secret}</span></p>}
      <form onSubmit={verify} className="stack">
        <div className="field"><label className="label" htmlFor="code">{tr("Kode 6 angka", "6-digit code")}</label><input id="code" className="input big" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></div>
        {err && <p className="err"><Icon name="alert" size="s" />{err}</p>}
        <button className={"btn block" + (busy ? " loading" : "")} disabled={code.length !== 6 || !enroll}>{tr("Aktifkan & masuk", "Activate & sign in")}</button>
      </form>
      <button className="btn quiet" onClick={signOut}>{tr("Keluar", "Sign out")}</button>
    </Card>
  );

  if (stage === "challenge") return (
    <Card>
      <h1>{tr("Kode authenticator", "Authenticator code")}</h1>
      <p className="lede">{tr("Buka aplikasi authenticator dan masukkan 6 angka untuk PPI Bursa.", "Open your authenticator app and enter the 6 digits for PPI Bursa.")}</p>
      <form onSubmit={verify} className="stack">
        <div className="field"><label className="label" htmlFor="code2">{tr("Kode 6 angka", "6-digit code")}</label><input id="code2" className="input big" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></div>
        {err && <p className="err"><Icon name="alert" size="s" />{err}</p>}
        <button className={"btn block" + (busy ? " loading" : "")} disabled={code.length !== 6}><Icon name="shield" />{tr("Masuk", "Sign in")}</button>
      </form>
      <button className="btn quiet" onClick={signOut}>{tr("Pakai akun lain", "Use another account")}</button>
    </Card>
  );

  return (
    <Card>
      <h1>{tr("Akun belum punya akses pengurus", "This account has no board access yet")}</h1>
      <p className="lede">{tr("Minta pengurus yang sudah punya akses menambahkan akun ini, dengan ID pengguna berikut:", "Ask a board member who already has access to add this account, using this user ID:")}</p>
      <div className="link-out"><span>{session?.user.id}</span></div>
      <p className="hint">{tr("Pengurus menambahkannya di Supabase (tabel admin_users). Lihat README bagian Admin pertama.", "They add it in Supabase (table admin_users). See the README section First admin.")}</p>
      <button className="btn ghost block" onClick={signOut}>{tr("Keluar", "Sign out")}</button>
    </Card>
  );
}
