// The columns of the board's "DATABASE PUSAT" workbook, in its own order and wording.
// One definition for the members table, the CSV and the Excel file, so the three cannot drift apart.

export type XRow = {
  id: string; no: number; lifecycle: "active" | "alumni" | "left"; status: "Updated" | "Non Updated";
  name: string; gender: string; birthCity: string; birthDate: string | null; religion: string; arrivalYear: number | null;
  institution: string; faculty: string; department: string; level: string; blood: string;
  addressId: string; addressTr: string; whatsapp: string; phone2: string; email: string;
  tc: string; passport: string; route: string; studentCard: string; kemlu: string; allergies: string;
  graduationYear: number | null; job: string; diploma: string; proof: string; method: string;
  // portal only, not columns of the workbook
  payStatus: "unpaid" | "pending" | "verified" | "rejected"; needsLink: boolean; leftCity: string; leftReason: string; notes: string;
};

type Cell = string | number | Date | null | { formula: string; result: number | string } | { text: string; hyperlink: string };
export type Col = { k: keyof XRow; h: string; w: number; v: (r: XRow, i: number) => Cell };

const date = (s: string | null) => { if (!s) return null; const [y, m, d] = s.split("-").map(Number); return y ? new Date(Date.UTC(y, (m || 1) - 1, d || 1)) : null; };
const link = (u: string): Cell => (/^https?:\/\//.test(u) ? { text: u, hyperlink: u } : u || null);
const no: Col = { k: "no", h: "No", w: 8.7, v: (_r, i) => ({ formula: "ROW()-ROW($A$1)", result: i + 1 }) };
const KEMLU = "Apakah Anda sudah melaporkan diri ke https://peduliwni.kemlu.go.id ?";

// DATABASE and BırakPindah Kota (the legacy tabs)
export const DB: Col[] = [
  no,
  { k: "status", h: "Status", w: 15, v: (r) => r.status },
  { k: "name", h: "Nama Lengkap", w: 36, v: (r) => r.name },
  { k: "gender", h: "Jenis Kelamin", w: 15, v: (r) => r.gender },
  { k: "birthCity", h: "Kota Kelahiran", w: 22, v: (r) => r.birthCity },
  { k: "birthDate", h: "Tanggal Kelahiran", w: 18, v: (r) => date(r.birthDate) },
  { k: "religion", h: "Agama", w: 12, v: (r) => r.religion },
  { k: "arrivalYear", h: "Tahun Kedatangan ke Turki", w: 26, v: (r) => r.arrivalYear },
  { k: "institution", h: "Institusi Pendidikan", w: 28, v: (r) => r.institution },
  { k: "faculty", h: "Fakultas", w: 34, v: (r) => r.faculty },
  { k: "department", h: "Jurusan", w: 32, v: (r) => r.department },
  { k: "level", h: "Apa jenjang pendidikan yang ditempuh sekarang?", w: 44, v: (r) => r.level },
  { k: "blood", h: "Golongan Darah Anggota", w: 23, v: (r) => r.blood },
  { k: "addressId", h: "Alamat Lengkap di Indonesia", w: 60, v: (r) => r.addressId },
  { k: "addressTr", h: "Alamat Lengkap di Turki", w: 60, v: (r) => r.addressTr },
  { k: "whatsapp", h: "No Whatsapp", w: 20, v: (r) => r.whatsapp },
  { k: "phone2", h: "Nomor HP ke-2", w: 20, v: (r) => r.phone2 },
  { k: "email", h: "Email Anggota", w: 32, v: (r) => r.email },
  { k: "tc", h: "Nomor TC KIMLIK", w: 18, v: (r) => r.tc },
  { k: "passport", h: "Nomor passport", w: 16, v: (r) => r.passport },
  { k: "route", h: "Jalur kedatangan ke Turki", w: 24, v: (r) => r.route },
  { k: "studentCard", h: "Kartu Pelajar/Öğrenci Belgesi", w: 38, v: (r) => link(r.studentCard) },
  { k: "kemlu", h: KEMLU, w: 30, v: (r) => r.kemlu },
  { k: "allergies", h: "Alergi", w: 20, v: (r) => r.allergies },
];

// 2017 … 2025: the per-year form tabs (no Status column; "Kota  Kelahiran" has two spaces in the original)
export const YEAR: Col[] = DB.filter((c) => c.h !== "Status").map((c) => (c.h === "Kota Kelahiran" ? { ...c, h: "Kota  Kelahiran" } : c));

// 2026 onward: the current form's own column order, with the payment columns
export const FORM: Col[] = [
  { k: "name", h: "Nama Lengkap", w: 33, v: (r) => r.name },
  { k: "gender", h: "Jenis Kelamin", w: 15, v: (r) => r.gender },
  { k: "birthDate", h: "Tanggal Kelahiran", w: 18, v: (r) => date(r.birthDate) },
  { k: "religion", h: "Agama", w: 12, v: (r) => r.religion },
  { k: "birthCity", h: "Kota Kelahiran", w: 22, v: (r) => r.birthCity },
  { k: "email", h: "Email Anggota", w: 32, v: (r) => r.email },
  { k: "tc", h: "Nomor TC KIMLIK", w: 18, v: (r) => r.tc },
  { k: "passport", h: "Nomor Passport", w: 16, v: (r) => r.passport },
  { k: "whatsapp", h: "Nomor Whatsapp Aktif", w: 22, v: (r) => r.whatsapp },
  { k: "phone2", h: "Nomor HP ke-2", w: 20, v: (r) => r.phone2 },
  { k: "addressId", h: "Alamat Lengkap di Indonesia ", w: 60, v: (r) => r.addressId },
  { k: "addressTr", h: "Alamat Lengkap di Turki", w: 60, v: (r) => r.addressTr },
  { k: "blood", h: "Golongan Darah Anggota?", w: 23, v: (r) => r.blood },
  { k: "arrivalYear", h: "Tahun Kedatangan", w: 18, v: (r) => r.arrivalYear },
  { k: "institution", h: "Institusi Pendidikan", w: 28, v: (r) => r.institution },
  { k: "faculty", h: "Fakultas", w: 34, v: (r) => r.faculty },
  { k: "department", h: "Jurusan", w: 32, v: (r) => r.department },
  { k: "level", h: "Jenjang pendidikan yang sedang ditempuh?", w: 40, v: (r) => r.level },
  { k: "route", h: "Jalur Kedatangan ke Turki", w: 24, v: (r) => r.route },
  { k: "studentCard", h: "Kartu Pelajar/Öğrenci Belgesi", w: 38, v: (r) => link(r.studentCard) },
  { k: "kemlu", h: KEMLU, w: 30, v: (r) => r.kemlu },
  { k: "allergies", h: "Alergi", w: 20, v: (r) => r.allergies },
  { k: "proof", h: "Upload Bukti Transfer/Dekont", w: 38, v: (r) => link(r.proof) },
  { k: "method", h: "Metode Pembayaran", w: 30, v: (r) => r.method },
];

export const ALUMNI: Col[] = [
  { k: "no", h: "NO", w: 6, v: (_r, i) => i + 1 },
  { k: "name", h: "NAMA LENGKAP", w: 36, v: (r) => r.name },
  { k: "gender", h: "JENIS KELAMIN", w: 15, v: (r) => r.gender },
  { k: "birthCity", h: "TEMPAT LAHIR", w: 18, v: (r) => r.birthCity },
  { k: "birthDate", h: "TANGGAL LAHIR", w: 15, v: (r) => date(r.birthDate) },
  { k: "religion", h: "AGAMA", w: 10, v: (r) => r.religion },
  { k: "graduationYear", h: "KELULUSAN", w: 12, v: (r) => r.graduationYear },
  { k: "institution", h: "UNIVERSITAS / SEKOLAH", w: 28, v: (r) => r.institution },
  { k: "faculty", h: "FAKULTAS", w: 28, v: (r) => r.faculty },
  { k: "department", h: "JURUSAN", w: 24, v: (r) => r.department },
  { k: "addressId", h: "ALAMAT DI INDONESIA", w: 50, v: (r) => r.addressId },
  { k: "whatsapp", h: "NOMOR WHATSAPP", w: 18, v: (r) => r.whatsapp },
  { k: "email", h: "EMAIL", w: 32, v: (r) => r.email },
  { k: "job", h: "PEKERJAAN SEKARANG", w: 30, v: (r) => r.job },
  { k: "diploma", h: "LINK IJAZAH / BUKTI KELULUSAN LAINNYA", w: 44, v: (r) => link(r.diploma) },
];

/** Which tab of the workbook each membership status lives on. */
export const SHEET: Record<XRow["lifecycle"], { tab: string; cols: Col[] }> = {
  active: { tab: "DATABASE", cols: DB },
  alumni: { tab: "Alumni", cols: ALUMNI },
  left: { tab: "BırakPindah Kota", cols: DB },
};

/** A cell as the workbook displays it, for CSV. */
export function cellText(v: Cell): string | number {
  if (v == null) return "";
  if (v instanceof Date) return `${String(v.getUTCMonth() + 1).padStart(2, "0")}/${String(v.getUTCDate()).padStart(2, "0")}/${v.getUTCFullYear()}`;
  if (typeof v === "object") return "formula" in v ? v.result : v.text;
  return v;
}

export function csvRows(rows: XRow[], lifecycle: XRow["lifecycle"]): (string | number)[][] {
  const { cols } = SHEET[lifecycle];
  return [cols.map((c) => c.h), ...rows.map((r, i) => cols.map((c) => cellText(c.v(r, i))))];
}
