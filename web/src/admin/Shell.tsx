import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Lockup } from "../components/Brand";
import { Icon } from "../components/Icon";
import { LangToggle, useT } from "../lib/i18n";
import { supabase } from "../lib/supabase";
import type { AdminInfo } from "./Gate";

type Counts = { notif: number; regs: number; pays: number };
export function useCounts(tick: number) {
  const [c, setC] = useState<Counts>({ notif: 0, regs: 0, pays: 0 });
  useEffect(() => {
    (async () => {
      const [n, r, p] = await Promise.all([
        supabase.from("admin_notifications").select("id", { count: "exact", head: true }).is("resolved_at", null),
        supabase.from("registrations").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("v_payment_stats").select("n").eq("status", "pending"),
      ]);
      setC({ notif: n.count ?? 0, regs: r.count ?? 0, pays: (p.data?.[0] as { n: number } | undefined)?.n ?? 0 });
    })();
  }, [tick]);
  return c;
}

export function AdminShell({ info, signOut, title, sub, period, counts, children }: {
  info: AdminInfo; signOut: () => void; title: string; sub?: string; period?: string; counts: Counts; children: ReactNode;
}) {
  const tr = useT();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); document.title = `${title} · PPI Bursa Admin`; }, [loc.pathname, title]);
  const item = (to: string, icon: string, label: string, n?: number) => (
    <NavLink to={to} end={to === "/admin"} className={({ isActive }) => (isActive ? "active" : "")}>
      <Icon name={icon} /><span>{label}</span>{n ? <span className="n">{n}</span> : null}
    </NavLink>
  );
  return (
    <div className={"shell" + (open ? " nav-open" : "")}>
      <aside className="side">
        <div className="brand"><Lockup height={56} /><span className="tag plain">Admin</span></div>
        <nav aria-label="Admin">
          <h3>{tr("Kerja harian", "Daily work")}</h3>
          {item("/admin", "grid", tr("Dasbor", "Dashboard"))}
          {item("/admin/notifikasi", "bell", tr("Notifikasi", "Notifications"), counts.notif)}
          {item("/admin/pendaftaran", "user", tr("Pendaftaran", "Registrations"), counts.regs)}
          {item("/admin/pembayaran", "bank", tr("Pembayaran", "Payments"), counts.pays)}
          <h3>{tr("Data", "Data")}</h3>
          {item("/admin/status-cek", "check", tr("Status cek", "Check status"))}
          {item("/admin/anggota", "users", tr("Anggota", "Members"))}
          <h3>{tr("Tahunan", "Yearly")}</h3>
          {item("/admin/periode", "calendar", tr("Pergantian periode", "Period rollover"))}
          {item("/admin/pengingat", "send", tr("Pengingat", "Reminders"))}
          {item("/admin/pengaturan", "gear", tr("Pengaturan", "Settings"))}
        </nav>
        <div className="me">
          <span className="av">{info.name.slice(0, 2).toUpperCase()}</span>
          <span style={{ minWidth: 0 }}><span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis" }}>{info.name}</span><small>{info.role === "treasurer" ? tr("Bendahara", "Treasurer") : tr("Pengurus", "Board")} · MFA</small></span>
          <button onClick={signOut} aria-label={tr("Keluar", "Sign out")}><Icon name="logout" /></button>
        </div>
      </aside>
      <div>
        <header className="top"><div className="top-in">
          <button className="btn ghost sm menu-btn" onClick={() => setOpen(!open)} aria-label="Menu"><Icon name="menu" /></button>
          <div><h1>{title}</h1>{sub && <p className="sub">{sub}</p>}</div>
          <div className="right">{period && <span className="chip">{tr("PERIODE", "PERIOD")} {period}</span>}<LangToggle /></div>
        </div></header>
        <main className="page">{children}</main>
      </div>
    </div>
  );
}

export function PageNote({ children }: { children: ReactNode }) {
  return <p className="page-note"><Icon name="info" size="s" /><span>{children}</span></p>;
}
