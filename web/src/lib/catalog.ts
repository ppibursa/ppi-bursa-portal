// Faculty and department dropdowns: lookups over catalog-data.ts. Lists are shown A–Z in Turkish order.
// An institution without a list keeps free-text fields; every list also offers "Lainnya" (own input).
import { DEPT_ALIASES, UNITS } from "./catalog-data";

/** `aliases`: other names members have used for this unit (abbreviations, Indonesian/English names, typos). */
export type Unit = { name: string; departments: string[]; aliases?: string[] };
export type InstitutionUnits = { institution: string; aliases: string[]; units: Unit[] };

const collator = new Intl.Collator("tr", { sensitivity: "base" });
export const az = (a: string, b: string) => collator.compare(a, b);

/** Case- and accent-insensitive key for matching names (handles Turkish İ/ı without the tr locale). */
export function key(s: string) {
  return s.replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase().replace(/ı/g, "i")
    .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
}

function find(institution: string | undefined): InstitutionUnits | undefined {
  if (!institution) return undefined;
  const k = key(institution);
  return UNITS.find((u) => key(u.institution) === k || u.aliases.some((a) => key(a) === k));
}

/** Matching key that also forgives punctuation, "Fakültesi"/"Bölümü"-type filler words and common word-ending
 *  variants ("mühendis/mühendisliği", "öğretmeni/öğretmenliği", "yüksek okulu/yüksekokulu"). */
const FILLER = new Set(["fakultesi", "fakulte", "fak", "fakultas", "faculty", "of", "the", "bolumu", "bolum", "bolumul", "department", "programi", "jurusan"]);
export function norm(s: string) {
  return key(s ?? "").replace(/[^a-z0-9 ]/g, " ")
    .replace(/\byuksek okul/g, "yuksekokul").replace(/\bmyo\b/g, "meslek yuksekokulu")
    .replace(/\benstitusu\b/g, "enstitu").replace(/\bmuhendis(ligi|lik|i)?\b/g, "muhendis")
    .replace(/\bogretmen(ligi|i)?\b/g, "ogretmen")
    .split(/\s+/).filter((w) => w && !FILLER.has(w)).join(" ");
}

/** The list entry a value stands for: same name ignoring case/accents/punctuation/filler words, or a known
 *  alternative name (abbreviation, Indonesian or English name, typo). Undefined when there is no safe match. */
export function match(list: string[], value: string, aliases?: (entry: string) => string[] | undefined) {
  if (!value?.trim()) return undefined;
  const k = key(value);
  const exact = list.find((x) => key(x) === k);
  if (exact) return exact;
  const n = norm(value);
  if (!n) return undefined;
  return list.find((x) => norm(x) === n) ?? (aliases ? list.find((x) => (aliases(x) ?? []).some((a) => norm(a) === n)) : undefined);
}

/** Faculty names for an institution, A–Z. Empty when the institution has no list. */
export function facultiesOf(institution: string | undefined): string[] {
  return [...new Set((find(institution)?.units ?? []).map((u) => u.name))].sort(az);
}

/** The catalog faculty a stored value stands for at this institution (aliases included). */
export function matchFaculty(institution: string | undefined, value: string | undefined) {
  const inst = find(institution);
  if (!inst || !value) return undefined;
  return match(facultiesOf(institution), value, (name) => inst.units.filter((u) => u.name === name).flatMap((u) => u.aliases ?? []));
}

/** Department names for a faculty, A–Z. Empty when the faculty is unknown or has no list (e.g. an Enstitü). */
export function departmentsOf(institution: string | undefined, faculty: string | undefined): string[] {
  const fac = matchFaculty(institution, faculty);
  const unit = fac ? find(institution)?.units.find((u) => u.name === fac) : undefined;
  return unit ? [...new Set(unit.departments)].sort(az) : [];
}

/** The catalog department a stored value stands for within its faculty (aliases included). */
export function matchDepartment(institution: string | undefined, faculty: string | undefined, value: string | undefined) {
  const deps = departmentsOf(institution, faculty);
  return deps.length && value ? match(deps, value, (name) => DEPT_ALIASES[name]) : undefined;
}

/** Faculty and department rewritten to their catalog names where they match safely; anything else is kept as
 *  typed. Used before saving, so "IIBF" or "HI" are stored as the full names. */
export function canonicalStudy(values: Record<string, string>, institutions: { id: string; name: string }[]) {
  const inst = institutions.find((i) => i.id === values.institution_id)?.name;
  const faculty = matchFaculty(inst, values.faculty) ?? values.faculty;
  const department = matchDepartment(inst, faculty, values.department) ?? values.department;
  return faculty === values.faculty && department === values.department ? values : { ...values, faculty, department };
}

/** Applies one change and clears answers that no longer fit: a new institution clears a faculty that is not
 *  in its list (and the department with it); a new faculty clears a department that is not in its list. */
export function cascade(values: Record<string, string>, k: string, v: string, institutions: { id: string; name: string }[]) {
  const next = { ...values, [k]: v };
  if (k !== "institution_id" && k !== "faculty") return next;
  const inst = institutions.find((i) => i.id === next.institution_id)?.name;
  if (k === "institution_id") {
    if (facultiesOf(inst).length && next.faculty && !matchFaculty(inst, next.faculty)) { next.faculty = ""; next.department = ""; }
  }
  const deps = departmentsOf(inst, next.faculty);
  if (next.department && (deps.length ? !matchDepartment(inst, next.faculty, next.department) : k === "faculty" && facultiesOf(inst).length > 0)) next.department = "";
  return next;
}
