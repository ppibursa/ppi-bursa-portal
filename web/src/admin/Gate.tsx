import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { Emblem } from "../components/Brand";
import { Icon } from "../components/Icon";
import { LangToggle, useT } from "../lib/i18n";
import { supabase } from "../lib/supabase";

type Stage = "loading" | "login" | "noaccess" | "ok";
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

/** Email + password. Only users listed in admin_users pass (no authenticator code since 7 Dec 2026). */
export function AdminGate({ children }: { children: (info: AdminInfo, signOut: () => void) => ReactNode }) {
  const tr = useT();
  const [stage, setStage] = useState<Stage>("loading");
  const [session, setSession] = useState<Session | null>(null);
  const [info, setInfo] = useState<AdminInfo | null>(null);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const evaluate = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s) { setStage("login"); return; }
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

  const signOut = useCallback(async () => { await supabase.auth.signOut(); setInfo(null); setStage("login"); }, []);

  async function login(e: FormEvent) {
    e.preventDefault(); setErr(null); setBusy(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: pw });
    setBusy(false);
    if (error) { setErr(tr("Email atau kata sandi salah.", "Wrong email or password.")); return; }
    setPw(""); evaluate(data.session);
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
