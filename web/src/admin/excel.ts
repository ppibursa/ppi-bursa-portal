// "Unduh Excel": reads everything from Supabase and hands it to excel-build.ts.
// Loaded on demand (dynamic import) so the admin console doesn't carry the Excel library until it's used.
import { supabase } from "../lib/supabase";
import { buildWorkbook, type XRow } from "./excel-build";
export { readLegacyIds } from "./excel-build";

type Any = Record<string, any>;

async function all(table: string, select: string, filter?: (q: any) => any): Promise<Any[]> {
  const out: Any[] = [];
  for (let from = 0; ; from += 1000) {
    let q = supabase.from(table).select(select).range(from, from + 999);
    if (filter) q = filter(q);
    const { data, error } = await q;
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...(data as Any[]));
    if ((data as Any[]).length < 1000) return out;
  }
}

// values written the way the old workbook wrote them
const GENDER: Any = { male: "Laki-Laki", female: "Perempuan" };
const LEVEL: Any = { language_prep: "Persiapan Bahasa Turki", high_school: "SMA / Lise", d3: "D-3", s1: "S-1", s2: "S-2", s3: "S-3", other: "Lainnya" };
const BLOOD: Any = { unknown: "Tidak tahu" };
const ROUTE: Any = { mandiri_agen: "Mandiri agen", mandiri_tanpa_agen: "Mandiri tanpa agen", ytb: "YTB", tdv: "TDV", other_scholarship: "Beasiswa lain", studies_in_turkey: "Studies in Turkey", none: "Tidak ada" };
const KEMLU: Any = { yes: "sudah", no: "belum", unknown: "" };
const s = (v: unknown) => (v == null ? "" : String(v));

export type ExportResult = { file: Blob; name: string; members: number; maskedIds: number };

export async function exportWorkbook(period: string): Promise<ExportResult> {
  const [members, conf, pays, files, ids] = await Promise.all([
    all("members", "*, institutions(name)", (q) => q.order("member_no")),
    all("confirmations", "member_id", (q) => q.eq("period", period)),
    all("payments", "member_id, proof_file_id, payment_methods(label)", (q) => q.eq("period", period)),
    all("member_files", "id, member_id, kind, legacy_url, archive_url, uploaded_at", (q) => q.order("uploaded_at")),
    supabase.rpc("admin_export_ids"),
  ]);
  // full numbers; where none is on file yet, fall back to the last 4 characters
  const full = new Map<string, Any>(((ids.data ?? []) as Any[]).map((r) => [r.member_id, r]));
  let masked = 0;
  const idOf = (m: Any, k: "passport" | "tc_kimlik") => {
    const v = full.get(m.id)?.[k];
    if (v) return v;
    const last4 = m[k + "_last4"];
    if (last4) { masked++; return "••" + last4; }
    return "";
  };

  const confirmed = new Set(conf.map((c) => c.member_id));
  const payBy = new Map(pays.map((p) => [p.member_id, p]));
  const fileById = new Map(files.map((f) => [f.id, f]));
  const latest = new Map<string, Any>();   // `${member}:${kind}` -> newest file (files are ordered oldest first)
  for (const f of files) if (f.member_id) latest.set(`${f.member_id}:${f.kind}`, f);
  const admin = (id: string) => `${location.origin}${location.pathname}#/admin/anggota?buka=${id}`;
  const url = (f: Any | undefined, memberId: string) => (!f ? "" : f.legacy_url || f.archive_url || admin(memberId));

  const rows: XRow[] = members.map((m) => {
    const pay = payBy.get(m.id);
    return {
      id: m.id, no: m.member_no, lifecycle: m.lifecycle, status: confirmed.has(m.id) ? "Updated" : "Non Updated",
      name: s(m.full_name), gender: GENDER[m.gender] ?? "", birthCity: s(m.birth_city), birthDate: m.birth_date ?? null,
      religion: m.religion === "none" ? "Tidak ingin menjawab" : s(m.religion), arrivalYear: m.arrival_year ?? null,
      institution: s(m.institutions?.name ?? m.institution_other), faculty: s(m.faculty), department: s(m.department),
      level: LEVEL[m.education_level] ?? "", blood: BLOOD[m.blood_type] ?? s(m.blood_type),
      addressId: s(m.address_id), addressTr: s(m.address_tr), whatsapp: s(m.whatsapp), phone2: s(m.phone2), email: s(m.email),
      tc: idOf(m, "tc_kimlik"), passport: idOf(m, "passport"), route: ROUTE[m.arrival_route] ?? "",
      studentCard: url(latest.get(`${m.id}:student_card`), m.id), kemlu: KEMLU[m.kemlu_reported] ?? "", allergies: s(m.allergies),
      graduationYear: m.graduation_year ?? null, job: s(m.current_job), diploma: url(latest.get(`${m.id}:diploma`), m.id),
      proof: url(pay?.proof_file_id ? fileById.get(pay.proof_file_id) : undefined, m.id), method: s(pay?.payment_methods?.label),
    };
  });

  const bytes = await buildWorkbook(rows, period);
  const day = new Date().toISOString().slice(0, 10);
  return {
    file: new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    name: `DATABASE PUSAT ${day}.xlsx`, members: rows.length, maskedIds: masked,
  };
}

// ---- one-off: full numbers from the old workbook ----

export async function fillIds(values: string[]) {
  const { data, error } = await supabase.rpc("admin_fill_ids", { p_values: values });
  if (error) throw new Error(error.message);
  return data as { filled: number; already: number; unmatched: number; missing: number };
}
