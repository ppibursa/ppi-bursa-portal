// Every member field, in the order members see them. All are editable (decision of 4 Dec 2026).
import type { Lang } from "./i18n";

export type Bi = { id: string; en: string };
export type Opt = { v: string; l: Bi };
export type FieldType = "text" | "area" | "date" | "select" | "email" | "tel" | "year" | "identifier" | "institution" | "faculty" | "department";
export type Group = "identity" | "contact" | "address" | "study" | "other";

export type FieldDef = {
  key: string;                 // column name (identifiers: passport | tc_kimlik)
  group: Group;
  type: FieldType;
  label: Bi;
  hint?: Bi;
  opts?: Opt[];
  important?: boolean;         // highlighted when empty
  sensitive?: boolean;         // optional, board-only
  notifies?: boolean;          // board is told when the member changes it
  required?: boolean;          // for registration
};

export const GROUPS: { key: Group; label: Bi }[] = [
  { key: "identity", label: { id: "Identitas", en: "Identity" } },
  { key: "contact", label: { id: "Kontak", en: "Contact" } },
  { key: "address", label: { id: "Alamat", en: "Address" } },
  { key: "study", label: { id: "Studi", en: "Study" } },
  { key: "other", label: { id: "Kesehatan & lainnya", en: "Health & other" } },
];

export const GENDER: Opt[] = [
  { v: "male", l: { id: "Laki-Laki", en: "Male" } },
  { v: "female", l: { id: "Perempuan", en: "Female" } },
];
export const RELIGION: Opt[] = [
  { v: "Islam", l: { id: "Islam", en: "Islam" } },
  { v: "Kristen Protestan", l: { id: "Kristen Protestan", en: "Protestant Christian" } },
  { v: "Katolik", l: { id: "Katolik", en: "Catholic" } },
  { v: "Hindu", l: { id: "Hindu", en: "Hindu" } },
  { v: "Buddha", l: { id: "Buddha", en: "Buddhist" } },
  { v: "Konghucu", l: { id: "Konghucu", en: "Confucian" } },
  { v: "none", l: { id: "Tidak ingin menjawab", en: "Prefer not to say" } },
];
export const LEVELS: Opt[] = [
  { v: "language_prep", l: { id: "Persiapan bahasa (TÖMER)", en: "Language prep (TÖMER)" } },
  { v: "high_school", l: { id: "SMA / Lise", en: "High school / Lise" } },
  { v: "d3", l: { id: "D3", en: "Diploma (D3)" } },
  { v: "s1", l: { id: "S-1", en: "Bachelor (S-1)" } },
  { v: "s2", l: { id: "S-2", en: "Master (S-2)" } },
  { v: "s3", l: { id: "S-3 / Doktora", en: "Doctorate (S-3)" } },
  { v: "other", l: { id: "Lainnya", en: "Other" } },
];
export const ROUTES: Opt[] = [
  { v: "mandiri_agen", l: { id: "Mandiri, lewat agen", en: "Self-funded, via an agent" } },
  { v: "mandiri_tanpa_agen", l: { id: "Mandiri, tanpa agen", en: "Self-funded, no agent" } },
  { v: "ytb", l: { id: "Beasiswa YTB (Türkiye Bursları)", en: "YTB scholarship (Türkiye Bursları)" } },
  { v: "tdv", l: { id: "Beasiswa TDV", en: "TDV scholarship" } },
  { v: "other_scholarship", l: { id: "Beasiswa lain", en: "Other scholarship" } },
  { v: "studies_in_turkey", l: { id: "Studies in Turkey", en: "Studies in Turkey" } },
  { v: "none", l: { id: "Tidak ada", en: "None" } },
];
export const BLOOD: Opt[] = ["A", "B", "AB", "O"].map((b) => ({ v: b, l: { id: b, en: b } }))
  .concat([{ v: "unknown", l: { id: "Tidak tahu", en: "Don't know" } }]);
export const KEMLU: Opt[] = [
  { v: "yes", l: { id: "Sudah", en: "Yes" } },
  { v: "no", l: { id: "Belum", en: "Not yet" } },
  { v: "unknown", l: { id: "Tidak tahu", en: "Don't know" } },
];
export const LIFECYCLE: Opt[] = [
  { v: "active", l: { id: "Aktif", en: "Active" } },
  { v: "alumni", l: { id: "Alumni", en: "Alumni" } },
  { v: "left", l: { id: "Pindah / keluar", en: "Moved / left" } },
];

// Wording, order and required (starred) questions follow the "Update Database PPI Bursa 2026" Google Form.
// Optional: TC Kimlik (not starred in the form), second phone, other institution, allergies.
export const FIELDS: FieldDef[] = [
  { key: "full_name", group: "identity", type: "text", label: { id: "Nama Lengkap", en: "Full name" }, hint: { id: "Contoh: Aulia Pratama Islah. Sesuai paspor.", en: "Example: Aulia Pratama Islah. As in your passport." }, important: true, notifies: true, required: true },
  { key: "gender", group: "identity", type: "select", opts: GENDER, label: { id: "Jenis Kelamin", en: "Gender" }, required: true },
  { key: "birth_date", group: "identity", type: "date", label: { id: "Tanggal Kelahiran", en: "Date of birth" }, hint: { id: "Contoh: 1 Desember 2000 → 01/12/2000 (hari/bulan/tahun).", en: "Example: 1 December 2000 → 01/12/2000 (day/month/year)." }, important: true, notifies: true, required: true },
  { key: "religion", group: "identity", type: "select", opts: RELIGION, label: { id: "Agama", en: "Religion" }, hint: { id: "Contoh: Islam", en: "Example: Islam" }, sensitive: true, required: true },
  { key: "birth_city", group: "identity", type: "text", label: { id: "Kota Kelahiran", en: "City of birth" }, hint: { id: "Contoh: Jakarta", en: "Example: Jakarta" }, required: true },
  { key: "tc_kimlik", group: "identity", type: "identifier", label: { id: "Nomor TC KIMLIK", en: "TC Kimlik number" }, hint: { id: "Contoh: 9xxxxxxxxxx (11 angka dari kartu ikamet). Kosongkan jika belum ada.", en: "Example: 9xxxxxxxxxx (11 digits from your residence permit). Leave empty if you don't have one yet." }, important: true, notifies: true },
  { key: "passport", group: "identity", type: "identifier", label: { id: "Nomor Passport", en: "Passport number" }, hint: { id: "Contoh: A12345678", en: "Example: A12345678" }, important: true, notifies: true, required: true },
  { key: "email", group: "contact", type: "email", label: { id: "Email Anggota", en: "Member email" }, important: true, notifies: true, required: true },
  { key: "whatsapp", group: "contact", type: "tel", label: { id: "Nomor Whatsapp Aktif", en: "Active WhatsApp number" }, hint: { id: "Dengan kode negara, contoh: +90 532 123 45 67.", en: "With country code, e.g. +90 532 123 45 67." }, important: true, notifies: true, required: true },
  { key: "phone2", group: "contact", type: "tel", label: { id: "Nomor HP ke-2", en: "Second phone number" } },
  { key: "address_id", group: "address", type: "area", label: { id: "Alamat Lengkap di Indonesia", en: "Full address in Indonesia" }, required: true },
  { key: "address_tr", group: "address", type: "area", label: { id: "Alamat Lengkap di Turki", en: "Full address in Türkiye" }, important: true, required: true },
  { key: "arrival_year", group: "study", type: "year", label: { id: "Tahun Kedatangan", en: "Year you arrived in Türkiye" }, required: true },
  { key: "institution_id", group: "study", type: "institution", label: { id: "Institusi Pendidikan", en: "Institution" }, required: true },
  { key: "institution_other", group: "study", type: "text", label: { id: "Institusi lain (jika tidak ada di daftar)", en: "Other institution (if not listed)" }, hint: { id: "Isi hanya jika institusi Anda tidak ada di daftar di atas.", en: "Only if your institution is not in the list above." } },
  { key: "faculty", group: "study", type: "faculty", label: { id: "Fakultas", en: "Faculty" }, hint: { id: "Pilih dari daftar (A–Z). Tidak ada? Pilih Lainnya lalu tulis sendiri.", en: "Pick from the A–Z list. Not there? Choose Other and type it." }, required: true },
  { key: "department", group: "study", type: "department", label: { id: "Jurusan", en: "Department" }, hint: { id: "Pilih dari daftar (A–Z). Tidak ada? Pilih Lainnya lalu tulis sendiri.", en: "Pick from the A–Z list. Not there? Choose Other and type it." }, required: true },
  { key: "education_level", group: "study", type: "select", opts: LEVELS, label: { id: "Jenjang pendidikan yang sedang ditempuh?", en: "Which level are you studying at?" }, required: true },
  { key: "arrival_route", group: "study", type: "select", opts: ROUTES, label: { id: "Jalur Kedatangan ke Turki", en: "How did you come to Türkiye?" }, required: true },
  { key: "blood_type", group: "other", type: "select", opts: BLOOD, label: { id: "Golongan Darah Anggota?", en: "Your blood type?" }, sensitive: true, required: true },
  { key: "allergies", group: "other", type: "text", label: { id: "Alergi", en: "Allergies" }, sensitive: true },
  { key: "kemlu_reported", group: "other", type: "select", opts: KEMLU, label: { id: "Apakah Anda sudah melaporkan diri ke peduliwni.kemlu.go.id?", en: "Have you reported yourself at peduliwni.kemlu.go.id?" }, required: true },
];

export const FIELD_BY_KEY = Object.fromEntries(FIELDS.map((f) => [f.key, f]));

export function optLabel(opts: Opt[] | undefined, v: string | null | undefined, lang: Lang) {
  if (v == null || v === "") return "";
  const o = opts?.find((x) => x.v === v);
  return o ? o.l[lang] : v;
}

export function fieldLabel(key: string, lang: Lang) {
  const f = FIELD_BY_KEY[key];
  if (f) return f.label[lang];
  const extra: Record<string, Bi> = {
    lifecycle: { id: "Status keanggotaan", en: "Membership status" },
    graduation_year: { id: "Tahun lulus", en: "Graduation year" },
    current_job: { id: "Pekerjaan sekarang", en: "Current job" },
    left_city: { id: "Kota baru", en: "New city" },
    left_reason: { id: "Alasan pindah", en: "Reason for leaving" },
    needs_admin_link: { id: "Butuh tautan admin", en: "Needs admin link" },
    notes: { id: "Catatan pengurus", en: "Board notes" },
    created: { id: "Dibuat", en: "Created" },
  };
  return extra[key]?.[lang] ?? key;
}

/** Value of a field from the record (identifiers come back as last 4 only). */
export function recordValue(rec: Record<string, any>, key: string): string {
  if (key === "passport") return rec.passport_last4 ?? "";
  if (key === "tc_kimlik") return rec.tc_kimlik_last4 ?? "";
  const v = rec[key];
  return v == null ? "" : String(v);
}

export function displayValue(rec: Record<string, any>, f: FieldDef, lang: Lang, institutions: { id: string; name: string }[]): string {
  const v = recordValue(rec, f.key);
  if (!v) return "";
  if (f.type === "identifier") return "•••• " + v;
  if (f.type === "institution") return institutions.find((i) => i.id === v)?.name ?? rec.institution_name ?? "";
  if (f.type === "date") {
    const [y, m, d] = v.slice(0, 10).split("-");
    return `${d}/${m}/${y}`;
  }
  return f.opts ? optLabel(f.opts, v, lang) : v;
}

/** Is a required field answered? Identifiers count as answered when one is already on file;
 *  the institution counts when either the list or the "other" box is filled. */
export function isAnswered(f: FieldDef, values: Record<string, string>, onFile?: Record<string, any>): boolean {
  const v = (values[f.key] ?? "").trim();
  if (f.type === "identifier") return !!v || (!!onFile && !!recordValue(onFile, f.key));
  if (f.type === "institution") return !!v || !!(values.institution_other ?? "").trim();
  return !!v;
}

export function missingRequired(values: Record<string, string>, onFile?: Record<string, any>): FieldDef[] {
  return FIELDS.filter((f) => f.required && !isAnswered(f, values, onFile));
}

/** How a form value reads in the confirmation summary. */
export function formDisplay(f: FieldDef, values: Record<string, string>, lang: Lang,
  institutions: { id: string; name: string }[], onFile?: Record<string, any>): string {
  const v = (values[f.key] ?? "").trim();
  if (f.type === "identifier") {
    const n = v.toUpperCase().replace(/[^0-9A-Z]/g, "");
    if (n) return "•••• " + n.slice(-4);
    const old = onFile ? recordValue(onFile, f.key) : "";
    return old ? "•••• " + old : "";
  }
  if (!v) return "";
  if (f.type === "institution") return institutions.find((i) => i.id === v)?.name ?? "";
  return f.opts ? optLabel(f.opts, v, lang) : v;
}
