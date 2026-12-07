// Nightly one-way mirror: Supabase -> the board's Google Sheet (PRD section 12).
// Tabs keep the legacy names. Identifiers appear as last 4 only. Nothing is ever read back.
// The sheet must already have the tabs below; values are overwritten, tabs and charts (DIAGRAM) are kept.
import { admin, need } from "./lib/env.ts";
import { writeTab } from "./lib/google.ts";

const sb = admin();
const sheet = need("MIRROR_SHEET_ID");

async function all<T>(table: string, select: string, filter?: (q: any) => any): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    let q = sb.from(table).select(select).range(from, from + 999);
    if (filter) q = filter(q);
    const { data, error } = await q;
    if (error) throw error;
    out.push(...(data as T[]));
    if ((data as T[]).length < 1000) return out;
  }
}

const { data: cfgRows } = await sb.from("config").select("key,value");
const cfg = Object.fromEntries((cfgRows ?? []).map((r: any) => [r.key, r.value]));
const period = cfg.current_period;

type M = Record<string, any>;
const members = await all<M>("members", "*, institutions(name)", (q) => q.order("member_no"));
const conf = new Set((await all<M>("confirmations", "member_id", (q) => q.eq("period", period))).map((c) => c.member_id));
const pays = new Map((await all<M>("payments", "member_id,reference_code,status,amount,currency,submitted_at,verified_at", (q) => q.eq("period", period))).map((p) => [p.member_id, p]));

const head = ["No", "Nama Lengkap", "Jenis Kelamin", "Kota Kelahiran", "Tanggal Kelahiran", "Tahun Kedatangan ke Turki", "Institusi Pendidikan", "Fakultas", "Jurusan",
  "Jenjang Pendidikan", "Alamat Lengkap di Indonesia", "Alamat Lengkap di Turki", "No Whatsapp", "Nomor HP ke-2", "Email Anggota", "Nomor TC KIMLIK (4 akhir)", "Nomor passport (4 akhir)",
  "Jalur kedatangan ke Turki", "Lapor diri PeduliWNI", "Status", "Iuran " + period, "Kode referensi"];
const row = (m: M) => [m.member_no, m.full_name, m.gender, m.birth_city, m.birth_date, m.arrival_year, m.institutions?.name ?? m.institution_other, m.faculty, m.department,
  m.education_level, m.address_id, m.address_tr, m.whatsapp, m.phone2, m.email, m.tc_kimlik_last4 ? "••" + m.tc_kimlik_last4 : "", m.passport_last4 ? "••" + m.passport_last4 : "",
  m.arrival_route, m.kemlu_reported, conf.has(m.id) ? "Updated" : "Non Updated", pays.get(m.id)?.status ?? "", pays.get(m.id)?.reference_code ?? ""];

await writeTab(sheet, "DATABASE", [head, ...members.filter((m) => m.lifecycle === "active").map(row)]);
await writeTab(sheet, "Alumni", [["No", "Nama Lengkap", "KELULUSAN", "PEKERJAAN SEKARANG", "Institusi", "Email", "No Whatsapp"],
  ...members.filter((m) => m.lifecycle === "alumni").map((m) => [m.member_no, m.full_name, m.graduation_year, m.current_job, m.institutions?.name ?? m.institution_other, m.email, m.whatsapp])]);
await writeTab(sheet, "BırakPindah Kota", [[...head, "Kota baru", "Alasan"], ...members.filter((m) => m.lifecycle === "left").map((m) => [...row(m), m.left_city, m.left_reason])]);

const active = members.filter((m) => m.lifecycle === "active");
await writeTab(sheet, "Payments", [["Kode referensi", "No", "Nama", "Status", "Jumlah", "Mata uang", "Dikirim", "Diverifikasi"],
  ...active.map((m) => { const p = pays.get(m.id); return [p?.reference_code ?? "", m.member_no, m.full_name, p?.status ?? "unpaid", p?.amount, p?.currency, p?.submitted_at, p?.verified_at]; })]);

// Total tab: same layout as the legacy one (TAHUN, UPDATED, NON UPDATED, TOTAL ANGGOTA)
const buckets = new Map<string, { u: number; n: number }>();
for (const m of active) {
  const k = m.arrival_year == null ? "?" : m.arrival_year <= 2016 ? "2016 dan sebelumnya" : String(m.arrival_year);
  const b = buckets.get(k) ?? { u: 0, n: 0 };
  conf.has(m.id) ? b.u++ : b.n++;
  buckets.set(k, b);
}
const keys = [...buckets.keys()].sort();
await writeTab(sheet, "Total", [["TAHUN", "UPDATED", "NON UPDATED", "TOTAL ANGGOTA"],
  ...keys.map((k) => [k, buckets.get(k)!.u, buckets.get(k)!.n, buckets.get(k)!.u + buckets.get(k)!.n]),
  ["TOTAL", active.filter((m) => conf.has(m.id)).length, active.filter((m) => !conf.has(m.id)).length, active.length],
  [], ["Periode", period], ["Diperbarui", new Date().toISOString()]]);

console.log(`Mirror done: ${active.length} active, period ${period}.`);
