// One-time import of the legacy workbook (PRD section 13).
//
// 1. Export these tabs of the restricted copy of DATABASE_PUSAT_1.xlsx to CSV (File > Download > CSV, one tab at a time):
//      DATABASE, Alumni, BırakPindah Kota, 2026
// 2. Run a dry run first (writes the report and conflicts.csv, changes nothing):
//      cd scripts && npm install
//      SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node import.ts --database DATABASE.csv --alumni Alumni.csv --left Pindah.csv --form2026 2026.csv
//    The 2026 Google Form export goes in --form2026: each response updates (or creates) the member,
//    marks them checked for the current period, and records an uploaded transfer proof as a verified payment.
//    Instead of the service role key you may set IMPORT_FN_URL + IMPORT_TOKEN (temporary import-once function).
// 3. Two admins review import-report.txt and conflicts.csv, then run again with --apply.
//    Add --legacy-updated-confirms to count the old "Updated" status as confirmed for the current period (open question 1).
// 4. Delete the CSV files. Passport and TC Kimlik numbers are matched by hash; the full numbers are kept only in private.id_vault for the admin Excel export.
import { readFileSync, writeFileSync } from "node:fs";
import { backend } from "./lib/env.ts";
import { readTable, toCsv } from "./lib/csv.ts";
import {
  cleanBlood, cleanDate, cleanEmail, cleanGender, cleanKemlu, cleanLevel, cleanName, cleanPassport, cleanPhone,
  cleanRoute, cleanTc, cleanYear, mapHeaders, nameKey,
} from "./mappings/rules.ts";

type Args = { database?: string; alumni?: string; left?: string; form2026?: string; apply: boolean; legacyConfirms: boolean };
function args(): Args {
  const a = process.argv.slice(2);
  const get = (k: string) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  return { database: get("--database"), alumni: get("--alumni"), left: get("--left"), form2026: get("--form2026"), apply: a.includes("--apply"), legacyConfirms: a.includes("--legacy-updated-confirms") };
}

type Clean = { data: Record<string, unknown>; passport: string | null; tc: string | null; name: string; problems: string[]; source: string; row: number };
const report: Record<string, number> = {};
const issues: (string | number | null)[][] = [["source", "row", "name", "issue", "detail"]];
const conflicts: (string | number | null)[][] = [["kind", "name", "source_a_row", "source_b_row", "default_decision", "detail"]];
const bump = (k: string, n = 1) => (report[k] = (report[k] ?? 0) + n);

function clean(row: Record<string, string>, map: Record<string, string>, source: string, rowNo: number, institutions: { id: string; name: string; aliases: string[] }[]): Clean {
  const g = (k: string) => (map[k] ? row[map[k]] ?? "" : "");
  const problems: string[] = [];
  const take = <T>(k: string, [v, p]: [T | null, string | null]) => { if (p) { problems.push(p); issues.push([source, rowNo, g("full_name"), p, g(k)]); bump(p); } return v; };
  const name = cleanName(g("full_name"));
  const passport = take("passport", cleanPassport(g("passport")));
  const tc = take("tc_kimlik", cleanTc(g("tc_kimlik")));
  const data: Record<string, unknown> = {
    full_name: name,
    gender: take("gender", cleanGender(g("gender"))),
    birth_city: cleanName(g("birth_city")) || null,
    birth_date: take("birth_date", cleanDate(g("birth_date"))),
    religion: g("religion") && !/^-$/.test(g("religion")) ? g("religion").trim() : null,
    arrival_year: take("arrival_year", cleanYear(g("arrival_year"))),
    faculty: g("faculty") || null,
    department: g("department") || null,
    education_level: take("education_level", cleanLevel(g("education_level"))),
    blood_type: take("blood_type", cleanBlood(g("blood_type"))),
    allergies: g("allergies") && !/^-+$|^tidak( ada)?$/i.test(g("allergies")) ? g("allergies") : null,
    address_id: g("address_id") || null,
    address_tr: g("address_tr") || null,
    whatsapp: take("whatsapp", cleanPhone(g("whatsapp"))),
    phone2: take("phone2", cleanPhone(g("phone2"))),
    email: take("email", cleanEmail(g("email"))),
    arrival_route: take("arrival_route", cleanRoute(g("arrival_route"))),
    kemlu_reported: take("kemlu_reported", cleanKemlu(g("kemlu_reported"))),
    legacy_status: g("legacy_status") || null,
    notes: g("notes") || undefined,
    student_card_url: /^https?:\/\//.test(g("student_card_url")) ? g("student_card_url").split(/[\s,]+/)[0] : null,
    graduation_year: map.graduation_year ? take("graduation_year", cleanYear(g("graduation_year"))) : undefined,
    current_job: g("current_job") || undefined,
    proof_url: /^https?:\/\//.test(g("proof_url")) ? g("proof_url").split(/[\s,]+/)[0] : undefined,
    diploma_url: /^https?:\/\//.test(g("diploma_url")) ? g("diploma_url").split(/[\s,]+/)[0] : undefined,
    method_label: g("method_label") || undefined,
    timestamp: g("timestamp") || undefined,
  };
  // institution: match the reference list and its aliases (Turkish-aware), else keep the original text
  const inst = g("institution");
  if (inst) {
    const k = nameKey(inst);
    const guess = /uludag/.test(k) ? "uludag" : /teknik|technical|btu/.test(k) ? "teknik" : /imamhatip/.test(k) ? "imamhatip" : null;
    const hit = institutions.find((i) => [i.name, ...i.aliases].some((a) => nameKey(a) === k || k.includes(nameKey(a))))
      ?? (guess ? institutions.find((i) => nameKey(i.name).includes(guess)) : undefined);
    if (hit) data.institution_id = hit.id; else { data.institution_other = inst; bump("institution_unmatched"); issues.push([source, rowNo, name, "institution_unmatched", inst]); }
  }
  if (!passport && !tc) bump("no_identifier");
  if (!data.email) bump("no_email");
  return { data, passport, tc, name, problems, source, row: rowNo };
}

function load(path: string | undefined, source: string, institutions: { id: string; name: string; aliases: string[] }[]): Clean[] {
  if (!path) return [];
  const { headers, rows } = readTable(readFileSync(path, "utf8"));
  const map = mapHeaders(headers);
  console.log(`\n${source}: ${rows.length} rows. Columns matched: ${Object.keys(map).join(", ")}`);
  const unmatched = headers.filter((h) => h && !Object.values(map).includes(h) && !/^no$|timestamp|cap waktu|^$/i.test(h));
  if (unmatched.length) console.log(`  not imported: ${unmatched.join(" | ")}`);
  if (!map.full_name) { console.error(`  ${source}: no name column found, skipped.`); return []; }
  return rows.map((r, i) => clean(r, map, source, i + 2, institutions)).filter((c) => c.name);
}

async function main() {
  const a = args();
  const db = backend();
  const institutions = await db.institutions();

  const active = load(a.database, "DATABASE", institutions);
  const alumni = load(a.alumni, "Alumni", institutions);
  const left = load(a.left, "BırakPindah Kota", institutions);
  const form = load(a.form2026, "2026", institutions);

  // ---- reconcile populations ----
  const byPass = (list: Clean[]) => new Map(list.filter((c) => c.passport).map((c) => [c.passport!, c]));
  const byName = (list: Clean[]) => new Map(list.map((c) => [nameKey(c.name), c]));
  const activePass = byPass(active), activeName = byName(active);
  const drop = new Set<Clean>();

  for (const l of left) {
    const hit = (l.passport && activePass.get(l.passport)) || activeName.get(nameKey(l.name));
    if (hit) { drop.add(hit); conflicts.push(["left_vs_database", l.name, `DATABASE:${hit.row}`, `Pindah:${l.row}`, "lifecycle=left (DATABASE row skipped)", l.passport ? "same passport" : "same name"]); bump("conflict_left_vs_database"); }
  }
  for (const al of alumni) {
    const hit = activeName.get(nameKey(al.name));
    if (hit && !drop.has(hit)) { drop.add(hit); conflicts.push(["alumni_vs_database", al.name, `DATABASE:${hit.row}`, `Alumni:${al.row}`, "lifecycle=alumni (DATABASE row skipped; identifiers copied)", "same name"]);
      al.passport ??= hit.passport; al.tc ??= hit.tc; bump("conflict_alumni_vs_database"); }
  }
  const seenPass = new Set<string>(), seenTc = new Set<string>();
  const dupCheck = (c: Clean) => {
    if (c.passport && seenPass.has(c.passport)) { conflicts.push(["duplicate_passport", c.name, `${c.source}:${c.row}`, "", "identifier dropped", ""]); c.passport = null; bump("duplicate_passport"); }
    if (c.tc && seenTc.has(c.tc)) { conflicts.push(["duplicate_tc", c.name, `${c.source}:${c.row}`, "", "identifier dropped", ""]); c.tc = null; bump("duplicate_tc"); }
    if (c.passport) seenPass.add(c.passport); if (c.tc) seenTc.add(c.tc);
  };
  const members = [
    ...active.filter((c) => !drop.has(c)).map((c) => ({ ...c, lifecycle: "active" })),
    ...alumni.map((c) => ({ ...c, lifecycle: "alumni" })),
    ...left.map((c) => ({ ...c, lifecycle: "left" })),
  ];
  members.forEach(dupCheck);
  // 2026 form responses: applied after the members, oldest first, so the newest answer wins
  const responses = [...form].sort((x, y) => String(x.data.timestamp ?? "").localeCompare(String(y.data.timestamp ?? "")));
  for (const f of responses) {
    const hit = (f.passport && seenPass.has(f.passport)) || (f.tc && seenTc.has(f.tc));
    bump(hit ? "form2026_existing_member" : "form2026_new_member_or_repeat");
    if (f.data.proof_url) bump("form2026_with_proof");
  }

  bump("members_active", members.filter((m) => m.lifecycle === "active").length);
  bump("members_alumni", members.filter((m) => m.lifecycle === "alumni").length);
  bump("members_left", members.filter((m) => m.lifecycle === "left").length);
  bump("form2026_responses", responses.length);

  // ---- write ----
  if (a.apply) {
    const count = await db.memberCount();
    if (count > 0) { console.error(`
The members table already has ${count} rows. Refusing to import twice. Empty it first if you really want to re-run.`); process.exit(1); }
    let ok = 0, forms = 0;
    const clean = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== ""));
    for (const m of members) {
      const payload = clean(m.data);
      delete payload.proof_url; delete payload.method_label; delete payload.timestamp;
      payload.lifecycle = m.lifecycle;
      if (m.passport) payload.passport = m.passport;
      if (m.tc) payload.tc_kimlik = m.tc;
      payload.confirmed = a.legacyConfirms && m.lifecycle === "active" && /^updated$/i.test(String(m.data.legacy_status ?? ""));
      const { error: e } = await db.rpc("import_member", { p_data: payload });
      if (e) { issues.push([m.source, m.row, m.name, "import_failed", e]); bump("import_failed"); } else ok++;
      if (ok % 50 === 0) process.stdout.write(`  ${ok} members imported
`);
    }
    for (const f of responses) {
      const payload = clean(f.data);
      delete payload.legacy_status; delete payload.diploma_url;
      if (f.passport) payload.passport = f.passport;
      if (f.tc) payload.tc_kimlik = f.tc;
      const { error: e } = await db.rpc("import_form_response", { p_data: payload });
      if (e) { issues.push([f.source, f.row, f.name, "form_import_failed", e]); bump("import_failed"); } else forms++;
    }
    console.log(`
Imported ${ok} members and applied ${forms} form responses.`);
  }

  writeFileSync("conflicts.csv", toCsv(conflicts));
  writeFileSync("import-issues.csv", toCsv(issues));
  const lines = [
    `PPI Bursa import report · ${new Date().toISOString()} · ${a.apply ? "APPLIED" : "DRY RUN (nothing written)"}`,
    "",
    ...Object.entries(report).sort().map(([k, v]) => `${k.padEnd(32)} ${v}`),
    "",
    "Files: conflicts.csv (population decisions to confirm), import-issues.csv (values that need a manual look).",
    "Raw passport and TC Kimlik numbers are not written to these files. Delete the source CSVs when done.",
  ];
  writeFileSync("import-report.txt", lines.join("\n") + "\n");
  console.log("\n" + lines.join("\n"));
}

main().catch((e) => { console.error(e); process.exit(1); });
