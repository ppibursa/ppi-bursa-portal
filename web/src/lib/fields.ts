// Every member field, in the order members see them. All are editable (decision of 4 Dec 2026).
import type { Lang } from "./i18n";

export type Bi = { id: string; en: string };
export type Opt = { v: string; l: Bi };
export type FieldType = "text" | "area" | "date" | "select" | "email" | "tel" | "year" | "identifier" | "institution";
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
  { v: "male", l: { id: "Laki-laki", en: "Male" } },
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

export const FIELDS: FieldDef[] = [
  { key: "full_name", group: "identity", type: "text", label: { id: "Nama lengkap", en: "Full name" }, hint: { id: "Sesuai paspor.", en: "As in your passport." }, important: true, notifies: true, required: true },
  { key: "gender", group: "identity", type: "select", opts: GENDER, label: { id: "Jenis kelamin", en: "Gender" }, required: true },
  { key: "birth_city", group: "identity", type: "text", label: { id: "Kota kelahiran", en: "City of birth" }, required: true },
  { key: "birth_date", group: "identity", type: "date", label: { id: "Tanggal lahir", en: "Date of birth" }, important: true, notifies: true, required: true },
  { key: "religion", group: "identity", type: "select", opts: RELIGION, label: { id: "Agama", en: "Religion" }, sensitive: true },
  { key: "passport", group: "identity", type: "identifier", label: { id: "Nomor paspor", en: "Passport number" }, hint: { id: "Satu huruf dan 7 angka, misalnya B1234567.", en: "One letter and 7 digits, e.g. B1234567." }, important: true, notifies: true },
  { key: "tc_kimlik", group: "identity", type: "identifier", label: { id: "Nomor TC Kimlik", en: "TC Kimlik number" }, hint: { id: "11 angka dari kartu ikamet (izin tinggal).", en: "11 digits from your residence permit card." }, important: true, notifies: true },
  { key: "email", group: "contact", type: "email", label: { id: "Email", en: "Email" }, important: true, notifies: true, required: true },
  { key: "whatsapp", group: "contact", type: "tel", label: { id: "WhatsApp", en: "WhatsApp" }, hint: { id: "Dengan kode negara, misalnya +90 532 123 45 67.", en: "With country code, e.g. +90 532 123 45 67." }, important: true, notifies: true, required: true },
  { key: "phone2", group: "contact", type: "tel", label: { id: "Nomor HP ke-2", en: "Second phone" } },
  { key: "address_tr", group: "address", type: "area", label: { id: "Alamat lengkap di Turki", en: "Full address in Türkiye" }, important: true, required: true },
  { key: "address_id", group: "address", type: "area", label: { id: "Alamat lengkap di Indonesia", en: "Full address in Indonesia" } },
  { key: "institution_id", group: "study", type: "institution", label: { id: "Institusi pendidikan", en: "Institution" }, required: true },
  { key: "institution_other", group: "study", type: "text", label: { id: "Institusi lain (jika tidak ada di daftar)", en: "Other institution (if not listed)" } },
  { key: "faculty", group: "study", type: "text", label: { id: "Fakultas", en: "Faculty" }, required: true },
  { key: "department", group: "study", type: "text", label: { id: "Jurusan", en: "Department" }, required: true },
  { key: "education_level", group: "study", type: "select", opts: LEVELS, label: { id: "Jenjang pendidikan", en: "Level of study" }, required: true },
  { key: "arrival_year", group: "study", type: "year", label: { id: "Tahun kedatangan ke Turki", en: "Year you arrived in Türkiye" }, required: true },
  { key: "arrival_route", group: "study", type: "select", opts: ROUTES, label: { id: "Jalur kedatangan", en: "Arrival route" }, required: true },
  { key: "blood_type", group: "other", type: "select", opts: BLOOD, label: { id: "Golongan darah", en: "Blood type" }, sensitive: true },
  { key: "allergies", group: "other", type: "text", label: { id: "Alergi", en: "Allergies" }, sensitive: true },
  { key: "kemlu_reported", group: "other", type: "select", opts: KEMLU, label: { id: "Sudah lapor diri di Peduli WNI?", en: "Reported to Peduli WNI?" }, required: true },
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
