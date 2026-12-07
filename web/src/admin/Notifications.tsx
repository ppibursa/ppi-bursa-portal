import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import { fieldLabel } from "../lib/fields";
import { ago, fmtDateTime } from "../lib/format";
import { useLang, useT } from "../lib/i18n";
import { supabase } from "../lib/supabase";
import { useAdmin } from "./ctx";
import { PageNote } from "./Shell";
import { must, portalLink, useLoad, waLink } from "./util";

type N = {
  id: string; kind: string; title: string; data: Record<string, any>; created_at: string; resolved_at: string | null;
  member_id: string | null; registration_id: string | null; payment_id: string | null;
  members: { full_name: string; member_no: number; whatsapp: string | null } | null;
};
type Hit = { id: string; member_no: number; full_name: string; email: string | null; whatsapp: string | null; arrival_year: number | null; passport_last4: string | null; tc_kimlik_last4: string | null };

const KIND_ICON: Record<string, [string, string]> = {
  lookup_miss: ["search", "miss"], registration: ["user", "wait"], payment: ["bank", "wait"],
  lifecycle: ["cap", ""], identifier_change: ["edit", ""], data_change: ["edit", ""],
};

function MissResolver({ n, onDone }: { n: N; onDone: () => void }) {
  const tr = useT();
  const toast = useToast();
  const nav = useNavigate();
  const [q, setQ] = useState<string>(n.data.name ?? "");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [pick, setPick] = useState<Hit | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function search() {
    const s = q.trim();
    let qb = supabase.from("members").select("id,member_no,full_name,email,whatsapp,arrival_year,passport_last4,tc_kimlik_last4").limit(8);
    if (/^\d{1,5}$/.test(s)) qb = qb.eq("member_no", Number(s));
    else if (s) qb = qb.or(`full_name.ilike.%${s.replace(/[%,()]/g, " ")}%,email.ilike.%${s.replace(/[%,()]/g, " ")}%,whatsapp.ilike.%${s.replace(/[%,()]/g, " ")}%`);
    setHits(await must(qb) as Hit[]);
  }
  async function issue() {
    if (!pick) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("admin_issue_link", { p_member: pick.id });
    setBusy(false);
    if (error) { toast(error.message, "alert", true); return; }
    setLink(portalLink((data as { token: string }).token));
  }
  const contact: string = n.data.contact ?? "";
  const isPhone = /\d{6,}/.test(contact.replace(/\D/g, "")) && !contact.includes("@");
  const msg = (l: string) => tr(
    `Halo ${pick?.full_name.split(" ")[0] ?? ""}, ini pengurus PPI Bursa. Buka tautan pribadi ini untuk memeriksa dan memperbarui data keanggotaan Anda (berlaku 7 hari, sekali pakai): ${l}`,
    `Hi ${pick?.full_name.split(" ")[0] ?? ""}, this is the PPI Bursa board. Open this personal link to check and update your membership record (valid 7 days, single use): ${l}`);

  return (
    <div className="panel" style={{ marginTop: 12, background: "var(--ground)" }}>
      <div className="panel-b">
        <div className="filters" style={{ padding: 0, border: 0 }}>
          <div className="search"><Icon name="search" /><input className="input" placeholder={tr("Cari nama, email, WhatsApp, atau no. anggota", "Search name, email, WhatsApp or member no.")} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search()} /></div>
          <button className="btn sm ghost" onClick={search}>{tr("Cari", "Search")}</button>
        </div>
        {hits && (hits.length ? (
          <div className="choices">{hits.map((h) => (
            <label className="choice" key={h.id}><input type="radio" name={"m" + n.id} checked={pick?.id === h.id} onChange={() => { setPick(h); setLink(null); }} /><span className="mark" />
              <span><b style={{ fontSize: 15 }}>{h.full_name} <span className="mono" style={{ fontWeight: 500, color: "var(--ink-3)" }}>No. {h.member_no}</span></b>
                <span className="d">{[h.arrival_year, h.whatsapp, h.passport_last4 ? "P ••" + h.passport_last4 : null, h.tc_kimlik_last4 ? "TC ••" + h.tc_kimlik_last4 : null].filter(Boolean).join(" · ")}</span></span></label>
          ))}</div>
        ) : <p className="hint">{tr("Tidak ada yang cocok. Coba kata lain, atau tambah sebagai anggota baru.", "No match. Try other words, or add them as a new member.")}</p>)}
        <div className="btn-row">
          <button className="btn ghost sm" onClick={() => nav(`/admin/anggota?baru=1&nama=${encodeURIComponent(n.data.name ?? "")}&kontak=${encodeURIComponent(contact)}`)}><Icon name="plus" size="s" />{tr("Tambah anggota baru", "Add as new member")}</button>
          {pick && <Link className="btn ghost sm" to={`/admin/anggota?buka=${pick.id}`}><Icon name="edit" size="s" />{tr("Perbaiki data anggota ini", "Fix this member's record")}</Link>}
          {pick && !link && <button className={"btn sm" + (busy ? " loading" : "")} onClick={issue}><Icon name="link" size="s" />{tr("Buat tautan pribadi", "Create personal link")}</button>}
        </div>
        {link && (
          <>
            <div className="link-out"><Icon name="link" size="s" /><span>{link}</span><button className="btn quiet sm" onClick={() => { navigator.clipboard?.writeText(link); toast(tr("Tautan disalin", "Link copied"), "copy"); }}><Icon name="copy" size="s" /></button></div>
            <div className="btn-row">
              {isPhone && <a className="btn ok sm" href={waLink(contact, msg(link))} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" size="s" />{tr("Kirim via WhatsApp", "Send via WhatsApp")}</a>}
              {!isPhone && contact.includes("@") && <a className="btn ok sm" href={`mailto:${contact}?subject=${encodeURIComponent("PPI Bursa")}&body=${encodeURIComponent(msg(link))}`}><Icon name="mail" size="s" />{tr("Kirim via email", "Send via email")}</a>}
              <button className="btn sm" onClick={onDone}><Icon name="check" size="s" />{tr("Tandai selesai", "Mark resolved")}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function Notifications() {
  const tr = useT();
  const { lang } = useLang();
  const { bump } = useAdmin();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const kind = params.get("jenis") ?? "";
  const [showResolved, setShowResolved] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const { data, reload } = useLoad(async () => {
    let q = supabase.from("admin_notifications").select("*, members(full_name,member_no,whatsapp)").order("created_at", { ascending: false }).limit(200);
    q = showResolved ? q.not("resolved_at", "is", null) : q.is("resolved_at", null);
    if (kind) q = q.eq("kind", kind);
    return (await must(q)) as N[];
  }, [kind, showResolved]);

  async function resolve(id: string, undo = false) {
    const { error } = await supabase.from("admin_notifications").update(undo ? { resolved_at: null, resolved_by: null } : { resolved_at: new Date().toISOString() }).eq("id", id);
    if (error) { toast(error.message, "alert", true); return; }
    toast(undo ? tr("Dibuka kembali", "Reopened") : tr("Ditandai selesai", "Marked resolved"));
    setOpen(null); reload(); bump();
  }

  const kinds: [string, string][] = [["", tr("Semua", "All")], ["lookup_miss", tr("Tidak ditemukan", "Not found")], ["registration", tr("Pendaftaran", "Registrations")], ["payment", tr("Pembayaran", "Payments")], ["identifier_change", tr("Data penting", "Important data")], ["lifecycle", tr("Lulus / pindah", "Graduated / moved")]];

  return (
    <>
      <section className="panel">
        <div className="filters">
          <div className="seg" role="group">{kinds.map(([k, l]) => <button key={k} aria-pressed={kind === k} onClick={() => setParams(k ? { jenis: k } : {})}>{l}</button>)}</div>
          <label className="check-inline" style={{ marginLeft: "auto" }}><span className="switch"><input type="checkbox" checked={showResolved} onChange={(e) => setShowResolved(e.target.checked)} /><span /></span>{tr("Tampilkan yang selesai", "Show resolved")}</label>
        </div>
        {!data ? <div className="empty"><div className="spinner" /></div> : data.length === 0 ? (
          <div className="empty"><Icon name="check" /><b>{showResolved ? tr("Belum ada yang selesai", "Nothing resolved yet") : tr("Semua beres", "All clear")}</b><span>{tr("Tidak ada notifikasi di sini.", "No notifications here.")}</span></div>
        ) : data.map((n) => {
          const [ic, tone] = KIND_ICON[n.kind] ?? ["bell", ""];
          const d = n.data ?? {};
          return (
            <div key={n.id} className={"notif" + (n.resolved_at ? " resolved" : "")}>
              <span className={"ic " + tone}><Icon name={ic} /></span>
              <div style={{ minWidth: 0 }}>
                <b>{n.members ? `${n.title.split(":")[0]}: ${n.members.full_name}` : n.title}</b>
                <div className="meta">{ago(n.created_at, lang)} · {fmtDateTime(n.created_at, lang)}{d.repeat ? ` · ${tr("dicoba", "tried")} ${d.repeat}×` : ""}</div>
                <div className="body">
                  {n.kind === "lookup_miss" && <>
                    {d.last4 && <span>{tr("Nomor yang diketik berakhiran", "Number typed ends in")} <b className="mono">{d.last4}</b> ({d.looks_like === "tc" ? "TC Kimlik" : tr("paspor", "passport")})</span>}
                    {d.name ? <span>{tr("Nama", "Name")}: <b>{d.name}</b> · {tr("Kontak", "Contact")}: <b className="mono">{d.contact}</b></span> : <span>{tr("Belum meninggalkan kontak.", "Left no contact yet.")}</span>}
                    {d.message && <span>“{d.message}”</span>}
                  </>}
                  {n.kind === "identifier_change" && <span>{tr("Kolom", "Fields")}: {(d.fields as string[] ?? []).map((f) => fieldLabel(f, lang)).join(", ")}</span>}
                  {n.kind === "lifecycle" && <span>{[d.graduation_year, d.current_job, d.left_city, d.left_reason].filter(Boolean).join(" · ")}</span>}
                  {n.kind === "registration" && d.possible_duplicate && <span className="tag bad">{tr("Kemungkinan duplikat", "Possible duplicate")}</span>}
                </div>
                {open === n.id && n.kind === "lookup_miss" && <MissResolver n={n} onDone={() => resolve(n.id)} />}
              </div>
              <div className="acts">
                {n.kind === "lookup_miss" && !n.resolved_at && <button className="btn sm" onClick={() => setOpen(open === n.id ? null : n.id)}><Icon name="search" size="s" />{tr("Tangani", "Handle")}</button>}
                {n.kind === "registration" && <Link className="btn sm" to={`/admin/pendaftaran?id=${n.registration_id}`}>{tr("Periksa", "Review")}</Link>}
                {n.kind === "payment" && <Link className="btn sm" to={`/admin/pembayaran?id=${n.payment_id}`}>{tr("Periksa", "Review")}</Link>}
                {n.member_id && <Link className="btn ghost sm" to={`/admin/anggota?buka=${n.member_id}`}>{tr("Buka anggota", "Open member")}</Link>}
                {n.resolved_at ? <button className="btn quiet sm" onClick={() => resolve(n.id, true)}>{tr("Buka lagi", "Reopen")}</button>
                  : <button className="btn ghost sm" onClick={() => resolve(n.id)}><Icon name="check" size="s" />{tr("Selesai", "Resolve")}</button>}
              </div>
            </div>
          );
        })}
      </section>
      <PageNote>{tr("Nomor tidak ditemukan: tekan Tangani, cari anggotanya, lalu perbaiki nomornya atau kirim tautan pribadi lewat WhatsApp. Jika orangnya belum terdaftar, tambahkan sebagai anggota baru. Tandai selesai setelah ditangani.", "Number not found: press Handle, find the member, then fix their number or send a personal link by WhatsApp. If they aren't registered, add them as a new member. Mark resolved when done.")}</PageNote>
    </>
  );
}
