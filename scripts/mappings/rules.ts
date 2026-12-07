// Cleaning rules from PRD section 5.2. Every function returns [value, problem?].
type R<T> = [T | null, string | null];

// Lowercase without the Turkish dotless-i trap: "I" must become "i", not "ı" (names and headers are mostly Indonesian).
const lower = (s: string) => (s ?? "").replace(/İ/g, "i").replace(/I/g, "i").toLowerCase().trim();
const empty = (s: string | undefined) => !s || ["-", "[-]", "—", "none", "tidak ada", "n/a", "na", "0"].includes(lower(s));

/** Find the header that matches. The importer maps by header name, never by position. */
export const HEADERS: Record<string, RegExp> = {
  full_name: /^nama( lengkap)?$|nama lengkap/,
  gender: /jenis kelamin|gender/,
  birth_city: /kota kelahiran|tempat lahir/,
  birth_date: /tanggal (kelahiran|lahir)/,
  religion: /^agama/,
  arrival_year: /tahun kedatangan/,
  institution: /institusi|universitas|kampus/,
  faculty: /fakultas/,
  department: /jurusan|program studi|bölüm/,
  education_level: /jenjang/,
  blood_type: /golongan darah/,
  allergies: /alergi/,
  address_id: /alamat.*indonesia/,
  address_tr: /alamat.*(turki|turkey|türkiye)/,
  whatsapp: /whats ?app|^no(mor)? wa/,
  phone2: /(hp|telepon|telp).*(ke-?2|kedua)|nomor hp ke/,
  email: /e-?mail/,
  tc_kimlik: /tc ?kimlik|kimlik/,
  passport: /pas(s)?por/,
  arrival_route: /jalur/,
  kemlu_reported: /peduli ?wni|lapor(kan)? diri/,
  legacy_status: /^status$/,
  student_card_url: /(öğrenci|ogrenci) belgesi|surat keterangan|student certificate/,
  graduation_year: /kelulusan|tahun lulus/,
  current_job: /pekerjaan/,
  proof_url: /bukti (pembayaran|transfer)|payment proof|dekont/,
  method_label: /metode pembayaran|payment method/,
  diploma_url: /ijazah/,
  timestamp: /^timestamp$|^cap waktu$/,
  notes: /^catatan$/,
};

export function mapHeaders(headers: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, re] of Object.entries(HEADERS)) {
    const h = headers.find((x) => re.test(lower(x)) && !Object.values(out).includes(x));
    if (h) out[key] = h;
  }
  // "No Whatsapp" can also match phone2's pattern; keep them distinct
  if (out.phone2 && out.phone2 === out.whatsapp) delete out.phone2;
  return out;
}

export function cleanTc(raw: string): R<string> {
  if (empty(raw)) return [null, null];
  const d = raw.replace(/\.0+$/, "").replace(/[\s.]/g, "");
  if (/^\d{11}$/.test(d)) return [d, null];
  return [null, "tc_malformed"];
}

export function cleanPassport(raw: string): R<string> {
  if (empty(raw)) return [null, null];
  const p = raw.toUpperCase().replace(/[\s\-.]/g, "");
  if (!/^[A-Z0-9]{6,9}$/.test(p)) return [null, "passport_invalid"];
  if (!/^[A-Z]\d{7}$/.test(p)) return [p, "passport_nonstandard"];
  return [p, null];
}

const EMAIL_TYPOS: [RegExp, string][] = [[/@gmail\.(con|cok|co|cm|om|comm)$/, "@gmail.com"], [/@gmial\.com$/, "@gmail.com"], [/@gamil\.com$/, "@gmail.com"], [/@yahoo\.(con|co)$/, "@yahoo.com"], [/@hotmail\.(con|co)$/, "@hotmail.com"]];
export function cleanEmail(raw: string): R<string> {
  if (empty(raw)) return [null, null];
  let e = raw.trim().toLowerCase().replace(/\s/g, "");
  let fixed = false;
  for (const [re, to] of EMAIL_TYPOS) if (re.test(e)) { e = e.replace(re, to); fixed = true; }
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(e)) return [null, "email_invalid"];
  return [e, fixed ? "email_typo_fixed" : null];
}

/** Normalize to E.164 (+90…, +62…). Unparseable values go to the report. */
export function cleanPhone(raw: string): R<string> {
  if (empty(raw)) return [null, null];
  let d = raw.replace(/[^\d+]/g, "");
  if (d.startsWith("00")) d = "+" + d.slice(2);
  if (d.startsWith("+")) { /* already international */ }
  else if (/^90\d{10}$/.test(d)) d = "+" + d;
  else if (/^0?5\d{9}$/.test(d)) d = "+90" + d.replace(/^0/, "");
  else if (/^62\d{8,12}$/.test(d)) d = "+" + d;
  else if (/^0?8\d{8,11}$/.test(d)) d = "+62" + d.replace(/^0/, "");
  else return [null, "phone_unparsed"];
  if (!/^\+\d{10,15}$/.test(d)) return [null, "phone_unparsed"];
  return [d, null];
}

export function cleanGender(raw: string): R<string> {
  const s = lower(raw);
  if (!s) return [null, null];
  if (/laki|pria|male|^l$/.test(s)) return ["male", null];
  if (/perempuan|wanita|female|^p$/.test(s)) return ["female", null];
  return [null, "gender_unknown"];
}

export function cleanLevel(raw: string): R<string> {
  const s = lower(raw).replace(/\s/g, "");
  if (!s) return [null, null];
  if (/tömer|tomer|bahasa|hazırlık|hazirlik|prep/.test(s)) return ["language_prep", null];
  if (/s-?3|doktora|phd|doktor/.test(s)) return ["s3", null];
  if (/s-?2|master|yükseklisans|yukseklisans|magister/.test(s)) return ["s2", null];
  if (/s-?1|sarjana|lisans|bachelor/.test(s) && !/yüksek/.test(s)) return ["s1", null];
  if (/d-?3|diploma|önlisans|onlisans/.test(s)) return ["d3", null];
  if (/lise|sma|imamhatip|highschool/.test(s)) return ["high_school", null];
  return ["other", "level_other"];
}

export function cleanRoute(raw: string): R<string> {
  const s = lower(raw);
  if (!s) return [null, null];
  if (/ytb|türkiye burs|turkiye burs|turkey burs/.test(s)) return ["ytb", null];
  if (/tdv|diyanet/.test(s)) return ["tdv", null];
  if (/stud(y|ies) in tur/.test(s)) return ["studies_in_turkey", null];
  if (/atk|education|edu/.test(s)) return ["mandiri_agen", null];
  if (/(m[an]{1,2}diri|sendiri).*(tanpa|tidak).*agen/.test(s)) return ["mandiri_tanpa_agen", null];
  if (/(m[an]{1,2}diri|sendiri).*agen|agen/.test(s)) return ["mandiri_agen", null];
  if (/m[an]{1,2}diri|sendiri/.test(s)) return ["mandiri_tanpa_agen", null];
  if (/beasiswa|burs|scholar/.test(s)) return ["other_scholarship", null];
  if (/tidak ada|none|^-$/.test(s)) return ["none", null];
  return [null, "route_unknown"];
}

export function cleanKemlu(raw: string): R<string> {
  const s = lower(raw);
  if (!s) return ["unknown", null];
  if (/belum/.test(s)) return ["no", null];
  if (/sudah|udah|ya|yes/.test(s)) return ["yes", null];
  return ["unknown", null];
}

export function cleanBlood(raw: string): R<string> {
  const s = raw.toUpperCase().replace(/[^ABO]/g, "");
  if (!s) return [empty(raw) ? null : "unknown", null];
  if (["A", "B", "AB", "O"].includes(s)) return [s, null];
  return ["unknown", null];
}

export function cleanYear(raw: string): R<number> {
  const m = /(19|20)\d{2}/.exec(raw ?? "");
  if (!m) return [null, raw && !empty(raw) ? "year_unparsed" : null];
  return [Number(m[0]), null];
}

/** Dates arrive as d/m/yyyy (Indonesian), yyyy-mm-dd, or an Excel serial number. */
export function cleanDate(raw: string): R<string> {
  if (empty(raw)) return [null, null];
  const s = raw.trim();
  let y: number, m: number, d: number;
  let mt;
  if ((mt = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) { y = +mt[1]; m = +mt[2]; d = +mt[3]; }
  else if ((mt = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})/.exec(s))) {
    d = +mt[1]; m = +mt[2]; y = +mt[3];
    if (m > 12 && d <= 12) [d, m] = [m, d];          // US-style m/d/yyyy
  } else if (/^\d{5}(\.\d+)?$/.test(s)) {
    const dt = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 86400000);
    y = dt.getUTCFullYear(); m = dt.getUTCMonth() + 1; d = dt.getUTCDate();
  } else return [null, "date_unparsed"];
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1950 || y > 2020) return [null, "date_unparsed"];
  return [`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, null];
}

/** Normalize casing of names typed in all capitals. */
export function cleanName(raw: string): string {
  const s = raw.trim().replace(/\s+/g, " ");
  if (s === s.toUpperCase() || s === s.toLowerCase()) {
    return lower(s).replace(/(^|[\s'-])(\p{L})/gu, (_m, a, b) => a + b.toUpperCase());
  }
  return s;
}

export function nameKey(s: string): string {
  return lower(s).normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i").replace(/[^a-z]/g, "");
}
