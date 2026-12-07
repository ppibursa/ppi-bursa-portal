import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { ago, fmtDateTime } from "../lib/format";
import { useLang, useT } from "../lib/i18n";
import { supabase } from "../lib/supabase";
import { useAdmin } from "./ctx";
import { PageNote } from "./Shell";
import { downloadCsv, must, useLoad } from "./util";

type Row = { id: string; member_no: number; full_name: string; lifecycle: string; arrival_year: number | null; email: string | null; whatsapp: string | null;
  needs_admin_link: boolean; confirmed_at: string | null; confirmed_via: string | null; pay_status: string | null; reference_code: string | null;
  last_activity_at: string | null; last_opened_at: string | null; opens: number | null; saves: number | null; form_submissions: number | null };
type Act = { id: number; action: string; source: string; detail: Record<string, any>; created_at: string; members: { full_name: string; member_no: number } | null };

const ACTION: Record<string, [string, string, string]> = {
  opened: ["eye", "Membuka data", "Opened their record"],
  link_opened: ["link", "Membuka tautan pribadi", "Opened a personal link"],
  confirmed: ["check", "Mengonfirmasi data benar", "Confirmed data as correct"],
  saved: ["edit", "Memperbarui data", "Updated their data"],
  study: ["cap", "Memilih status studi", "Set study status"],
  payment_submitted: ["bank", "Mengirim pembayaran", "Submitted a payment"],
  imported: ["download", "Diimpor dari workbook", "Imported from the workbook"],
  form_submitted: ["file", "Mengisi formulir 2026", "Filled in the 2026 form"],
};

export default function CheckStatus() {
  const tr = useT();
  const { lang } = useLang();
  const { cfg } = useAdmin();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "log" ? "log" : "status";
  const [filter, setFilter] = useState<"all" | "checked" | "not" | "opened">("not");
  const [q, setQ] = useState("");

  const status = useLoad(async () => must(supabase.from("v_check_status").select("*").eq("lifecycle", "active").order("member_no").limit(5000)) as Promise<Row[]>, []);
  const log = useLoad(async () => tab === "log"
    ? must(supabase.from("member_activity").select("id,action,source,detail,created_at,members(full_name,member_no)").neq("action", "imported").order("created_at", { ascending: false }).limit(300)) as unknown as Promise<Act[]>
    : Promise.resolve([] as Act[]), [tab]);

  const rows = status.data ?? [];
  const counts = { all: rows.length, checked: rows.filter((r) => r.confirmed_at).length, not: rows.filter((r) => !r.confirmed_at).length, opened: rows.filter((r) => !r.confirmed_at && r.last_opened_at).length };
  const list = useMemo(() => {
    let r = rows;
    if (filter === "checked") r = r.filter((x) => x.confirmed_at);
    if (filter === "not") r = r.filter((x) => !x.confirmed_at);
    if (filter === "opened") r = r.filter((x) => !x.confirmed_at && x.last_opened_at);
    if (q.trim()) { const s = q.trim().toLocaleLowerCase("tr"); r = r.filter((x) => x.full_name.toLocaleLowerCase("tr").includes(s) || String(x.member_no) === s); }
    return r;
  }, [rows, filter, q]);

  const via = (v: string | null) => v === "form" ? tr("Formulir 2026", "2026 form") : v === "portal" ? tr("Portal", "Portal") : v === "admin" ? tr("Pengurus", "Board") : v === "import" ? tr("Impor", "Import") : "—";
  const pct = counts.all ? Math.round((counts.checked / counts.all) * 100) : 0;

  return (
    <>
      <section className="panel">
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === "status"} onClick={() => setParams({})}>{tr("Siapa yang sudah cek", "Who has checked")}<span className="c">{counts.checked}/{counts.all}</span></button>
          <button role="tab" aria-selected={tab === "log"} onClick={() => setParams({ tab: "log" })}>{tr("Log aktivitas", "Activity log")}</button>
        </div>
        {tab === "status" ? (
          <>
            <div className="panel-b" style={{ paddingBottom: 0 }}>
              <div className="payline" aria-label={`${pct}%`}><i className="v" style={{ width: pct + "%" }} /></div>
              <p className="hint" style={{ marginTop: 8 }}>{tr(`${counts.checked} dari ${counts.all} anggota aktif sudah mengecek data untuk periode ${cfg?.current_period} (${pct}%). ${counts.opened} membuka data tapi belum menekan Semua benar.`, `${counts.checked} of ${counts.all} active members have checked their data for period ${cfg?.current_period} (${pct}%). ${counts.opened} opened their record but didn't confirm yet.`)}</p>
            </div>
            <div className="filters">
              <div className="seg" role="group">
                {([["not", tr("Belum cek", "Not checked")], ["opened", tr("Dibuka, belum selesai", "Opened, not finished")], ["checked", tr("Sudah cek", "Checked")], ["all", tr("Semua", "All")]] as const).map(([k, l]) => (
                  <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{l} <span className="mono" style={{ opacity: .7 }}>{counts[k]}</span></button>
                ))}
              </div>
              <div className="search"><Icon name="search" /><input className="input" placeholder={tr("Cari nama atau no. anggota", "Search name or member no.")} value={q} onChange={(e) => setQ(e.target.value)} /></div>
              <button className="btn ghost sm" onClick={() => downloadCsv(`status-cek-${cfg?.current_period}-${filter}.csv`, [["member_no", "nama", "angkatan", "status_cek", "dicek_lewat", "dicek_pada", "terakhir_dibuka", "pembayaran_kas", "whatsapp", "email"], ...list.map((r) => [r.member_no, r.full_name, r.arrival_year, r.confirmed_at ? "Updated" : "Non Updated", r.confirmed_via, r.confirmed_at, r.last_opened_at, r.pay_status, r.whatsapp, r.email])])}><Icon name="download" size="s" />CSV</button>
            </div>
            {!status.data ? <div className="empty"><div className="spinner" /></div> : list.length === 0 ? <div className="empty"><Icon name="check" /><b>{tr("Tidak ada anggota di sini", "No members here")}</b></div> : (
              <div className="tbl-wrap"><table className="tbl">
                <thead><tr><th>{tr("No.", "No.")}</th><th>{tr("Nama", "Name")}</th><th>{tr("Angkatan", "Cohort")}</th><th>{tr("Status cek", "Checked")}</th><th>{tr("Lewat", "Via")}</th><th>{tr("Terakhir dibuka", "Last opened")}</th><th>{tr("Pembayaran Kas", "Fee")}</th></tr></thead>
                <tbody>{list.map((r) => (
                  <tr key={r.id} className="click" tabIndex={0} onClick={() => (location.hash = `#/admin/anggota?buka=${r.id}`)} onKeyDown={(e) => e.key === "Enter" && (location.hash = `#/admin/anggota?buka=${r.id}`)}>
                    <td className="mono">{String(r.member_no).padStart(4, "0")}</td>
                    <td className="nm"><b>{r.full_name}</b><small>{r.whatsapp ?? r.email ?? (r.needs_admin_link ? tr("butuh tautan admin", "needs admin link") : "")}</small></td>
                    <td className="mono">{r.arrival_year ?? "—"}</td>
                    <td>{r.confirmed_at ? <span className="tag ok">{tr("Sudah", "Yes")} · {fmtDateTime(r.confirmed_at, lang).split(",")[0]}</span> : <span className="tag hollow">{tr("Belum", "No")}</span>}</td>
                    <td>{via(r.confirmed_via)}</td>
                    <td>{r.last_opened_at ? ago(r.last_opened_at, lang) : "—"}</td>
                    <td>{r.pay_status === "verified" ? <span className="tag ok">{tr("Lunas", "Paid")}</span> : r.pay_status === "pending" ? <span className="tag wait">{tr("Menunggu", "Pending")}</span> : <span className="tag hollow">{tr("Belum", "No")}</span>}</td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </>
        ) : !log.data ? <div className="empty"><div className="spinner" /></div> : log.data.length === 0 ? <div className="empty"><Icon name="clock" /><b>{tr("Belum ada aktivitas", "No activity yet")}</b></div> : (
          log.data.map((a) => {
            const [ic, id, en] = ACTION[a.action] ?? ["info", a.action, a.action];
            return (
              <div className="notif" key={a.id}>
                <span className="ic"><Icon name={ic} /></span>
                <div><b>{a.members?.full_name ?? "—"} <span className="mono" style={{ fontWeight: 500, color: "var(--ink-3)" }}>No. {a.members?.member_no}</span></b>
                  <div className="meta">{tr(id, en)}{a.detail?.fields?.length ? ` · ${a.detail.fields.length} ${tr("kolom", "fields")}` : ""} · {fmtDateTime(a.created_at, lang)}</div></div>
                <div className="acts"><span className="tag plain">{a.source}</span></div>
              </div>
            );
          })
        )}
      </section>
      <PageNote>{tr("\"Sudah cek\" berarti anggota menekan Semua benar atau menyimpan perubahan di portal, atau mengisi formulir 2026. Unduh CSV \"Belum cek\" untuk pengingat lewat WhatsApp.", "\"Checked\" means the member pressed All correct or saved changes in the portal, or filled in the 2026 form. Download the \"Not checked\" CSV to send WhatsApp reminders.")}</PageNote>
    </>
  );
}
