import { useMemo, useState } from "react";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import { fmtDate } from "../lib/format";
import { useLang, useT } from "../lib/i18n";
import { supabase } from "../lib/supabase";
import { useAdmin } from "./ctx";
import { PageNote } from "./Shell";
import { downloadCsv, must, useLoad, waLink } from "./util";

type Row = { id: string; member_no: number; full_name: string; email: string | null; whatsapp: string | null; confirmed_at: string | null; pay_status: string | null; reference_code: string | null; lifecycle: string };

export default function Reminders() {
  const tr = useT();
  const { lang } = useLang();
  const toast = useToast();
  const { cfg } = useAdmin();
  const [who, setWho] = useState<"unconf" | "unpaid" | "both">("unconf");
  const { data } = useLoad(async () => must(supabase.from("v_members").select("id,member_no,full_name,email,whatsapp,confirmed_at,pay_status,reference_code,lifecycle").eq("lifecycle", "active")) as Promise<Row[]>, []);
  const portal = `${location.origin}${location.pathname}`;

  const list = useMemo(() => (data ?? []).filter((m) => who === "unconf" ? !m.confirmed_at : who === "unpaid" ? (m.pay_status ?? "unpaid") === "unpaid" : !m.confirmed_at || (m.pay_status ?? "unpaid") === "unpaid"), [data, who]);
  const emails = list.map((m) => m.email).filter(Boolean) as string[];
  const p = cfg?.current_period ?? "";
  const subject = tr(`Pengingat Pendataan Pelajar PPI Bursa ${p}`, `Reminder: PPI Bursa student data collection (Pendataan Pelajar) ${p}`);
  // "teman-teman PPI Bursa" / "PPI Bursa members" is swapped for the member's first name in the WhatsApp links below.
  const body = tr(
    `Halo teman-teman PPI Bursa,

` +
    `Ini pengingat Pendataan Pelajar PPI Bursa periode ${p}. Data keanggotaan Anda belum dikonfirmasi, atau Pembayaran Kas Tahunan Anda belum kami terima.

` +
    `Caranya mudah, kurang dari 3 menit:
` +
    `1. Buka ${portal}
` +
    `2. Pilih "Sudah terdaftar", lalu masukkan nomor paspor atau TC Kimlik
` +
    `3. Periksa dan perbarui data Anda
` +
    `4. Lakukan Pembayaran Kas Tahunan, lalu unggah bukti transfernya

` +
    `Batas Pembayaran Kas Tahunan: ${cfg ? fmtDate(cfg.deadline, "id") : ""}.

` +
    `Terima kasih atas partisipasinya!

` +
    `Salam,
Pengurus PPI Bursa`,
    `Hello PPI Bursa members,

` +
    `This is a reminder about the PPI Bursa student data collection (Pendataan Pelajar) for period ${p}. Your membership data isn't confirmed yet, or we haven't received your yearly fund payment (Pembayaran Kas Tahunan).

` +
    `It takes under 3 minutes:
` +
    `1. Open ${portal}
` +
    `2. Choose "Already a member", then enter your passport or TC Kimlik number
` +
    `3. Check and update your data
` +
    `4. Make the yearly fund payment, then upload the transfer proof

` +
    `Deadline: ${cfg ? fmtDate(cfg.deadline, "en") : ""}.

` +
    `Thank you for taking part!

` +
    `Regards,
The PPI Bursa board`);
  const copy = (s: string, msg: string) => { navigator.clipboard?.writeText(s); toast(msg, "copy"); };

  return (
    <>
      <div className="grid-2">
        <section className="panel">
          <div className="panel-h"><h2>{tr("Penerima", "Recipients")}</h2></div>
          <div className="panel-b">
            <div className="choices">
              {([["unconf", tr("Belum konfirmasi data", "Data not confirmed")], ["unpaid", tr("Belum melakukan Pembayaran Kas", "Fund payment not made")], ["both", tr("Belum konfirmasi atau belum bayar", "Not confirmed or unpaid")]] as const).map(([k, l]) => (
                <label className="choice" key={k}><input type="radio" name="who" checked={who === k} onChange={() => setWho(k)} /><span className="mark" /><span><b>{l}</b></span></label>
              ))}
            </div>
            <p className="hint">{tr(`${list.length} anggota · ${emails.length} punya email · ${list.length - emails.length} tanpa email (hubungi lewat WhatsApp)`, `${list.length} members · ${emails.length} with email · ${list.length - emails.length} without email (contact by WhatsApp)`)}</p>
            <div className="btn-row">
              <button className="btn" disabled={!emails.length} onClick={() => copy(emails.join(", "), tr(`${emails.length} email disalin. Tempel di kolom BCC.`, `${emails.length} emails copied. Paste into BCC.`))}><Icon name="copy" size="s" />{tr("Salin email untuk BCC", "Copy emails for BCC")}</button>
              <button className="btn ghost" onClick={() => downloadCsv(`pengingat-${who}.csv`, [["member_no", "nama", "email", "whatsapp", "kode_referensi"], ...list.map((m) => [m.member_no, m.full_name, m.email, m.whatsapp, m.reference_code])])}><Icon name="download" size="s" />CSV</button>
            </div>
            <div className="tbl-wrap" style={{ maxHeight: 420 }}>
              <table className="tbl"><thead><tr><th>{tr("Nama", "Name")}</th><th>WhatsApp</th><th /></tr></thead>
                <tbody>{list.slice(0, 300).map((m) => (
                  <tr key={m.id}><td className="nm"><b>{m.full_name}</b><small>{m.email ?? tr("tanpa email", "no email")}</small></td><td className="mono">{m.whatsapp ?? "—"}</td>
                    <td className="r">{m.whatsapp && <a className="btn ghost sm" href={waLink(m.whatsapp, body.replace(/teman-teman PPI Bursa|PPI Bursa members/, m.full_name.split(" ")[0]))} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" size="s" /></a>}</td></tr>
                ))}</tbody></table>
            </div>
          </div>
        </section>
        <section className="panel">
          <div className="panel-h"><h2>{tr("Pesan", "Message")}</h2><div className="right"><button className="btn ghost sm" onClick={() => copy(body, tr("Pesan disalin", "Message copied"))}><Icon name="copy" size="s" />{tr("Salin pesan", "Copy message")}</button></div></div>
          <div className="panel-b">
            <dl className="dl"><dt>{tr("Subjek", "Subject")}</dt><dd>{subject}</dd></dl>
            <pre style={{ whiteSpace: "pre-wrap", font: "inherit", fontSize: 15, lineHeight: 1.6, margin: 0 }}>{body}</pre>
            <a className="btn block" href={`mailto:?bcc=${encodeURIComponent(emails.slice(0, 50).join(","))}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}><Icon name="mail" />{tr(`Buka di aplikasi email (${Math.min(50, emails.length)} pertama)`, `Open in your email app (first ${Math.min(50, emails.length)})`)}</a>
            <p className="hint">{lang === "en" ? "Gmail allows about 500 recipients a day; send in batches of 50." : "Gmail membatasi sekitar 500 penerima per hari; kirim per 50 orang."}</p>
          </div>
        </section>
      </div>
      <PageNote>{tr("Pengingat dikirim dari email atau WhatsApp pengurus sendiri. Salin email ke BCC (jangan ke Kepada, supaya alamat anggota tidak terlihat satu sama lain), atau kirim per orang lewat tombol WhatsApp.", "Reminders go out from the board's own email or WhatsApp. Paste emails into BCC (not To, so members can't see each other's addresses), or message each person with the WhatsApp button.")}</PageNote>
    </>
  );
}
