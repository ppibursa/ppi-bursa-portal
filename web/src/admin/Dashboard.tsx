import { Link } from "react-router-dom";
import { Icon } from "../components/Icon";
import { daysBetween, fmtDate } from "../lib/format";
import { useLang, useT } from "../lib/i18n";
import { supabase } from "../lib/supabase";
import { useAdmin } from "./ctx";
import { PageNote } from "./Shell";
import { must, useLoad } from "./util";

type Cohort = { cohort: string; total: number; confirmed: number };
type PayStat = { status: string; n: number };

export default function Dashboard() {
  const tr = useT();
  const { lang } = useLang();
  const { cfg } = useAdmin();
  const { data } = useLoad(async () => {
    const [cohorts, pays, notif, regs, life] = await Promise.all([
      must(supabase.from("v_cohort_stats").select("*")),
      must(supabase.from("v_payment_stats").select("status,n")),
      must(supabase.from("admin_notifications").select("kind,created_at").is("resolved_at", null)),
      supabase.from("registrations").select("id", { count: "exact", head: true }).eq("status", "pending"),
      must(supabase.from("members").select("lifecycle,needs_admin_link")),
    ]);
    return { cohorts: cohorts as Cohort[], pays: pays as PayStat[], notif: notif as { kind: string; created_at: string }[], regs: regs.count ?? 0, life: life as { lifecycle: string; needs_admin_link: boolean }[] };
  });

  if (!data || !cfg) return <div className="center-load"><div className="spinner" /></div>;

  const order = (c: string) => (c === "<=2016" ? 0 : c === "unknown" ? 9999 : Number(c));
  const cohorts = [...data.cohorts].sort((a, b) => order(a.cohort) - order(b.cohort));
  const max = Math.max(1, ...cohorts.map((c) => c.total));
  const tot = cohorts.reduce((s, c) => ({ total: s.total + c.total, confirmed: s.confirmed + c.confirmed }), { total: 0, confirmed: 0 });
  const pc: Record<string, number> = { verified: 0, pending: 0, rejected: 0, unpaid: 0 };
  data.pays.forEach((p) => (pc[p.status] = p.n));
  const payTotal = Object.values(pc).reduce((a, b) => a + b, 0) || 1;
  const pop = { active: 0, alumni: 0, left: 0, link: 0 };
  data.life.forEach((m) => { (pop as Record<string, number>)[m.lifecycle]++; if (m.lifecycle === "active" && m.needs_admin_link) pop.link++; });
  const opened = new Date(cfg.period_opened + "T00:00:00"), due = new Date(cfg.deadline + "T00:00:00");
  const span = Math.max(1, daysBetween(opened, due)), day = Math.min(span, Math.max(0, daysBetween(opened, new Date())));

  const nk = (k: string) => data.notif.filter((n) => n.kind === k);
  const oldest = (arr: { created_at: string }[]) => arr.length ? Math.max(...arr.map((n) => Math.floor((Date.now() - new Date(n.created_at).getTime()) / 86400000))) : 0;
  const board: [string, string, string, number, number][] = [
    ["/admin/notifikasi?jenis=lookup_miss", "search", tr("Nomor tidak ditemukan", "Numbers not found"), nk("lookup_miss").length, oldest(nk("lookup_miss"))],
    ["/admin/pembayaran", "bank", tr("Pembayaran menunggu", "Payments waiting"), pc.pending, oldest(nk("payment"))],
    ["/admin/pendaftaran", "user", tr("Pendaftaran baru", "New registrations"), data.regs, oldest(nk("registration"))],
    ["/admin/notifikasi?jenis=identifier_change", "edit", tr("Perubahan data penting", "Important data changes"), nk("identifier_change").length, oldest(nk("identifier_change"))],
    ["/admin/notifikasi?jenis=lifecycle", "cap", tr("Lulus / pindah", "Graduated / moved"), nk("lifecycle").length, oldest(nk("lifecycle"))],
  ];
  const label = (c: string) => (c === "<=2016" ? "≤2016" : c === "unknown" ? "?" : c);

  return (
    <>
      <div className="grid-dash">
        <section className="panel">
          <div className="panel-h"><div><h2>{tr("Konfirmasi data per angkatan", "Data confirmation by cohort")}</h2><p className="sub">{tr(`Tahun kedatangan · anggota aktif · periode ${cfg.current_period}`, `Arrival year · active members · period ${cfg.current_period}`)}</p></div></div>
          <div className="panel-b">
            {cohorts.length === 0 ? <div className="empty"><Icon name="users" /><b>{tr("Belum ada anggota", "No members yet")}</b><span>{tr("Impor data lama atau tambah anggota di halaman Anggota.", "Import the legacy data or add members on the Members page.")}</span></div> : (
              <div className="cohort">
                {cohorts.map((c, i) => {
                  const w = (c.total / max) * 100, cw = (c.confirmed / max) * 100;
                  return (
                    <Link key={c.cohort} className="crow" to={`/admin/anggota?angkatan=${encodeURIComponent(c.cohort)}`}>
                      <span className="y">{label(c.cohort)}</span>
                      <span className="track"><span className="seg u" style={{ width: w + "%" }} /><span className="seg c" style={{ width: cw + "%", animationDelay: i * 40 + "ms" }} /></span>
                      <span className="cnt"><b>{c.confirmed}</b> / {c.total}</span><span className="pct">{Math.round((c.confirmed / c.total) * 100)}%</span>
                    </Link>
                  );
                })}
                <Link className="crow total" to="/admin/status-cek">
                  <span className="y">{tr("Semua", "All")}</span>
                  <span className="track"><span className="seg u" style={{ width: "100%" }} /><span className="seg c" style={{ width: (tot.confirmed / Math.max(1, tot.total)) * 100 + "%" }} /></span>
                  <span className="cnt"><b>{tot.confirmed}</b> / {tot.total}</span><span className="pct">{Math.round((tot.confirmed / Math.max(1, tot.total)) * 100)}%</span>
                </Link>
              </div>
            )}
            <div className="chart-legend"><span><i className="sw c" />{tr("Sudah konfirmasi", "Confirmed")}</span><span><i className="sw u" />{tr("Belum konfirmasi", "Not confirmed")}</span></div>
          </div>
        </section>
        <div style={{ display: "grid", gap: 24 }}>
          <section className="board" aria-label={tr("Perlu tindakan", "Needs action")}>
            <div className="board-h"><span>{tr("Perlu tindakan", "Needs action")}</span><span>{tr("menunggu", "waiting")}</span></div>
            {board.map(([to, ic, lab, n, old]) => (
              <Link key={to} to={to}><Icon name={ic} /><span className="q"><b>{lab}</b><small>{n ? tr(`Terlama ${old} hari`, `Oldest ${old} days`) : tr("Tidak ada", "Nothing waiting")}</small></span><span className={"n" + (n ? "" : " z")}>{n}</span><span className="chev"><Icon name="chevR" /></span></Link>
            ))}
          </section>
          <section className="panel">
            <div className="panel-h"><h2>{tr("Populasi anggota", "Member population")}</h2></div>
            <div className="panel-b" style={{ paddingTop: 6, paddingBottom: 6 }}>
              <table className="facts"><tbody>
                <tr><td>{tr("Aktif", "Active")}</td><td>{pop.active}</td></tr>
                <tr><td>{tr("Alumni", "Alumni")}</td><td>{pop.alumni}</td></tr>
                <tr><td>{tr("Pindah / keluar", "Moved / left")}</td><td>{pop.left}</td></tr>
                <tr><td><Link to="/admin/anggota?tautan=1">{tr("Butuh tautan admin", "Need an admin link")}</Link><br /><small style={{ color: "var(--ink-3)" }}>{tr("Tanpa nomor paspor maupun TC Kimlik", "No passport and no TC Kimlik")}</small></td><td style={{ color: "var(--wait-ink)" }}>{pop.link}</td></tr>
              </tbody></table>
            </div>
          </section>
        </div>
      </div>
      <section className="panel">
        <div className="panel-h">
          <div><h2>{tr(`Pembayaran Kas periode ${cfg.current_period}`, `Contributions, period ${cfg.current_period}`)}</h2><p className="sub">{tr(`Batas ${fmtDate(due, lang)}`, `Due ${fmtDate(due, lang)}`)}</p></div>
          <div className="right"><div className="period-line"><div className="tr"><i style={{ width: (day / span) * 100 + "%" }} /><b style={{ left: (day / span) * 100 + "%" }} /></div>
            <div className="ends"><span>{fmtDate(opened, lang, false)}</span><span>{tr(`Hari ke-${day} dari ${span}`, `Day ${day} of ${span}`)}</span><span>{fmtDate(due, lang, false)}</span></div></div></div>
        </div>
        <div className="panel-b">
          <div className="payline">{(["verified", "pending", "rejected"] as const).map((s, i) => <i key={s} className={s[0]} style={{ width: (pc[s] / payTotal) * 100 + "%", animationDelay: i * 120 + "ms" }} />)}</div>
          <div className="paylegend">
            {([["verified", "v", tr("Terverifikasi", "Verified")], ["pending", "p", tr("Menunggu", "Pending")], ["rejected", "r", tr("Ditolak", "Rejected")], ["unpaid", "u", tr("Belum bayar", "Unpaid")]] as const).map(([s, cls, lab]) => (
              <Link key={s} to={`/admin/pembayaran?status=${s}`}><span className="lbl"><i className={"sw " + cls} />{lab}</span><span className="num">{pc[s]}</span></Link>
            ))}
          </div>
        </div>
      </section>
      <PageNote>{tr("Semua angka dihitung langsung dari database; tidak ada yang diketik tangan. Klik baris angkatan atau status untuk membuka daftar anggotanya.", "Every number is computed from the database; nothing is typed by hand. Click a cohort row or a status to open that list of members.")}</PageNote>
    </>
  );
}
