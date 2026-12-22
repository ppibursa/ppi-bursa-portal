# Handover: PPI Bursa portal

Paste this file into a new session (or tell it to read `handover.md`) to continue the work. It covers who the user is, every decision made, what has been built and verified, where things live, how to work safely with this project, and what is left to do.

Last updated: 6 December 2026 (logo, form wording, payment details).

---

## 1. Who and what

- **User:** Faris, a university student in Türkiye and a board member of **PPI Bursa** (Perhimpunan Pelajar Indonesia di Bursa, the Indonesian students' association in Bursa). They work on Windows 11, in the Claude desktop app (Code tab), in Indonesian and English.
- **Project:** a portal that replaces the board's hand-kept Google Sheets workbook and Google Form.
  - **Members:** once a year, members check and update their own record and pay the yearly contribution (*iuran*).
  - **Board:** the board manages members, payments, registrations and statistics.
- **Folder:** `C:\Users\faris\Documents\Uni\5.dönem\PPI\Database App`. Note the `ö` in the path: quote it in shell commands.
- **Spec:** `prd (2).md` (PRD v2). Decisions below override it in several places.
- **Product context:** `PRODUCT.md`. Design direction: `.impeccable/surfaces/member-html.md`.
- **Handover guide for the board:** `README.md`.

---

## 2. Decisions the user made (they override the PRD)

| Date | Decision |
|---|---|
| 3 Dec | Org name is **PPI Bursa**. Bahasa Indonesia first, English optional (ID/EN toggle on every screen). |
| 4 Dec | **No email codes.** A passport **or** TC Kimlik number alone opens the member's own record (30-minute sliding session). The user chose this knowing the risk; see section 8. |
| 4 Dec | **When a number isn't found, the admins get a notification** instead of the member getting a code. The member can add their name and WhatsApp; the board fixes the record or sends a personal link. |
| 4 Dec | **Every member field is editable by the member and applied immediately.** No approval queue. Every change goes to `change_log`; changes to name, birth date, email, WhatsApp, passport and TC Kimlik also notify the admins. Study status (graduated / moved) applies immediately too. |
| 4 Dec | **Every screen ends with a clear instruction line**, and buttons say exactly what they do (e.g. "Simpan & lanjut ke pembayaran"). |
| 4 Dec | Backend: **real Supabase cloud project** (Frankfurt). |
| 4–5 Dec | Look: **dark reds only.** Every accent and state is a shade of red (no green, amber or blue); states are told apart by lightness, icon and text label. **Not a metro/subway map**, but keep the modular, procedural, step-by-step guidance: numbered step modules and a segmented progress bar. |
| 5 Dec | Import: the 28 form respondents who already existed got the **form's newer answers** and are **marked checked for 2026**. The 18 new respondents became **active members immediately**. The 31 uploaded transfer proofs count as **verified** payments. |
| 5 Dec | Hosting: **GitHub Pages**. |
| 5 Dec | The legacy workbook `Status = Updated` is **not** counted as checked for 2026; it is stored as `legacy_status` only. Only the 2026 form counts. |
| 6 Dec | **Official PPI Bursa logo** on every page (`web/public/brand`, `components/Brand.tsx`); accent shifted to the logo red `#C3131A`. |
| 6 Dec | Member questions use the **Google Form wording and order** ("Nama Lengkap", "Nomor TC KIMLIK", "Nomor Whatsapp Aktif", …) in `lib/fields.ts`. |
| 6 Dec | **Payment details filled in** from the form: Rp60.000 per person; lira at the Xe rate. |
| 7 Dec | **Required fields follow the form's starred questions** (marked `*` + "Wajib"); optional only: TC Kimlik, HP ke-2, other institution, alergi. Agama and golongan darah are required but have "prefer not to say" / "don't know". |
| 7 Dec | **One editable data page** (`/m/data`): no separate edit screen, rows highlight on hover; the continue button stays grey until every required field is filled; a **confirmation sheet** reads all data back before saving (also on registration). |
| 7 Dec | **No "Bayar nanti"**: the transfer proof is required to submit a payment. |
| 7 Dec | **Registration requires payment too**: the files step always shows the account and a required dekont upload (no "Saya sudah transfer" checkbox); submit stays locked until card + proof are uploaded. Server side, migration `20261207090000_register_requires_payment.sql` makes `portal_register` raise `invalid_method` (no active method) / `proof_required` (no `registrations/<draft>/payment_proof/` file) and always stores `pay_now: true`. |
| 7 Dec | **Deleting a member also removes their uploads**: `admin/Members.tsx` reads the member's `member_files` paths, deletes the member (rows cascade), then removes the objects through the Storage API (SQL deletes on `storage.objects` are blocked). |
| 7 Dec | **First admin set up and live test data removed.** Faris's confirmed account is in `admin_users` (role admin). Test member 9999, the test registration and the test help notification were deleted (391 members). The four test images were removed from the `files` bucket through the Storage API after the first admin sign-in (TOTP set up). |
| 7 Dec | **Shared admin account ADK**: Supabase user `ppibursa@gmail.com` (created by the board on the dashboard), `admin_users` role `admin`, display name "ADK". Signs in at `#/admin` with email + password. The password is kept by the board, never in the repo. |
| 7 Dec | **No reference code for members.** `payments.reference_code` stays as an internal ID for admins only. |
| 7 Dec | **Fakultas / Jurusan are A–Z dropdowns** per institution (`lib/catalog-data.ts`, from unitercih.com / YÖK Atlas) with "Lainnya (tulis sendiri)" as a free-text fallback. Enstitü and TÖMER entries are hand-added without department lists. Mudanya Üniversitesi added to `institutions`. İmam Hatip has no list yet. |
| 7 Dec | **Unduh Excel** on Anggota: one .xlsx in the old DATABASE PUSAT layout (DIAGRAM chart, BırakPindah Kota, DATABASE, Alumni, one tab per arrival year, Total), same column names and order, full TC Kimlik and passport numbers. Built in the browser (`admin/excel.ts`, `admin/excel-build.ts`; exceljs is loaded only on click). |
| 7 Dec | **Old faculty/department values are matched by alias**, not shown as Lainnya. `catalog.ts` `norm()` ignores case, accents, punctuation, filler words (Fakültesi, Bölümü) and endings (-liği); `catalog-data.ts` holds per-faculty `aliases` (IIBF, ITBF, Kehutanan…) and `DEPT_ALIASES` (HI, PDR, BÖTE, Teknik Mesin…). Saving writes the catalog name (`canonicalStudy`). Matching is on the exact list only, never fuzzy, in the UI. | Free-text Google Form answers: only 48 of 243 active members matched the lists. |
| 7 Dec | **One-time faculty clean-up is a dry run first**: `import-review/faculty-dryrun.csv` (values + counts only) and `import-review/faculty-apply.sql`, generated by a script that imports `catalog.ts`. Applies through `private.apply_changes(..., 'system', null)` so `change_log` keeps every old value; members are matched on exact stored values. Master's/PhD under a faculty move to their Enstitü (rows marked `check`). **Auto rows applied 7 Dec: 278 members, 465 fields** (change_log, actor 'system'). The `check`/`review` rows (24 members) are left for the board to fix by hand in Admin → Anggota. | Live member data; reversible through change_log. |
| 7 Dec | **Start page is a 3-path chooser** (`member/Home.tsx` at `/`): Sudah terdaftar → `/masuk` (sign-in, was `/`), Mahasiswa baru → `/daftar`, Butuh bantuan → `/bantuan`. Session expiry now returns to `/masuk`. |
| 7 Dec | **Green is allowed in one place only: the finish-line check** (`components/SuccessMark.tsx`, tokens `--go*`), a big animated check on Done (when data is confirmed and payment sent/verified), registration sent and help sent. Everything else stays red. Micro-interactions: button press scale, arrow nudge on hover, radio/checkbox pop, copy-button check, upload card pop-in, input shake on lookup errors, progress segment fill. All respect reduced motion. |
| 7 Dec | **Font changed to Plus Jakarta Sans** (Overpass was tiring to read). Calmer type: lighter weights, sentence-case labels, more line height. **Admin keeps the dark-red sidebar**, refined: lighter active state, white top bar, 12px-radius panels, sentence-case table headers, more padding. No eyebrow labels or 01/02/03 numbering on cards. |
| 22 Dec | **Anggota is the DATABASE PUSAT sheet:** every workbook column in order (`admin/sheet.ts`, shared by the table, CSV and Excel), then portal-only columns; full TC Kimlik and passport numbers on screen; filter and sort on every column head (`admin/ColumnMenu.tsx`, with "(Kosong)" for blanks); rows per page typed in, or Semua; one Ekspor menu (whole workbook, this table as .xlsx, this table as CSV). The page reads the numbers through `admin_export_ids()`, so `private.id_access_log` now has an `export` row for each time the page loads as well as for each export. |
| 22 Dec | **Mascot "Timsa" and a start-page tutorial.** A PPI-red crocodile (Bursa's *timsah*) with a merah-putih scarf, drawn as an SVG rig in code (`components/Mascot.tsx`, `styles/mascot.css`; no library, no image files). `components/Guide.tsx` (`styles/guide.css`) asks "Pernah mengisi database PPI Bursa?" and, if not, "Apakah kamu warga baru?", then opens a window in a translucent red overlay and points an arrow at the right card: Sudah terdaftar, Mahasiswa baru or Butuh bantuan. It never links to the old spreadsheet, which holds ID numbers. It opens by itself once per calendar year per device (`localStorage["ppi.guide"]`); "Lewati →" or Esc sends Timsa to the bottom-right corner, and a tap replays it. Timsa says *kamu*; the rest of the portal says *Anda*. The motion approach follows github.com/lucazolvr/animationengine, but none of its code or art is used (it has no licence). |
| 22 Dec | **Tutorial reworked (overrides the row above where they differ).** No yes/no answers: four steps with one "Lanjut" button, so everyone sees all three paths. The opening question is "Apakah kamu pernah mengisi data PPI Bursa beberapa tahun ke belakang?". The first run can't be skipped (no Lewati, Esc off, the lit card can't be tapped, a reload starts over); once finished, replays show "Lewati". Only finishing counts (`localStorage["ppi.guide.done"]`, holds the year). In the corner, Timsa's eyes follow the mouse or last touch (`watch` on `Mascot`). |
| 22 Dec | **Promo video** (20 s, 9:16 and 16:9) made outside the repository; the board has the MP4 files. The voice is AI (Supertonic 3, preset 4, OpenRAIL-M licence: say it is AI-made, the end card does). Sound effects: Pixabay licence, plus some generated in code. |

Earlier history: a static HTML prototype (navy "Jalur" transit world) was built on 3 Dec and **deleted at the user's request** on 4 Dec. Do not bring it back.

---

## 3. Architecture

```
web/        Vite + React 18 + TypeScript, HashRouter, static build (GitHub Pages)
supabase/   migrations (SQL), functions/files (edge function), config.toml
scripts/    Node 22+ .ts scripts (run directly, no build): import, mirror, archive, backup
.github/    workflows: deploy-web, deploy-supabase, mirror-sheet, backup, archive-files, keep-alive
import-review/  import report + conflicts (contains names, git-ignored, never commit)
```

**Supabase project:** `ppi-bursa-portal`, ref **`vpgvwwtqmotjbzfwksho`**, region eu-central-1, free plan, organization "Sanyo" (`tcmcuwuaavelwjcatehr`). The Supabase MCP connector in Claude is linked to this account.
- URL: `https://vpgvwwtqmotjbzfwksho.supabase.co`
- The publishable key (public by design) is in `web/.env.production` and `web/.env.local`.
- The service role key is not in the repo. Never put it in `web/`.

**How members are served (no sign-in):**
- The browser calls `security definer` RPCs with a random session token (stored hashed in `member_sessions`, sessionStorage on the client). The RPCs are `portal_lookup`, `portal_me`, `portal_save`, `portal_confirm`, `portal_study`, `portal_submit_payment`, `portal_open_link`, `portal_report`, `portal_register`, `portal_options` and `portal_end`.
- Passport and TC Kimlik numbers are matched by **HMAC-SHA256** and shown as **last 4**. The pepper is in `private.secrets` (key `id_hash_pepper`), and `private` is not exposed by the API. All hashing happens in Postgres (`private.hash_id`, `private.norm_id`).
- Since 7 Dec the full numbers are also kept in `private.id_vault` (keyed by the HMAC), because the board wants them in its Excel export. Triggers on `members` / `registrations` fill it whenever a row takes a fingerprint that `hash_id` computed in the same transaction, so lookups never store anything. Only `admin_export_ids()` (admin + MFA) reads it, and every export is logged in `private.id_access_log`. Older numbers are loaded once from the old workbook via **Pengaturan → Nomor TC & paspor lengkap** (`admin_fill_ids`, only numbers that match an existing member are kept).
- All field writes go through `private.apply_changes(member, changes jsonb, actor_type, actor)`, which whitelists columns, validates, hashes identifiers and logs.
- Rate limits live in `private.hit`: lookups 15 per IP and 8 per number per hour; reports 6/h; registrations 5/h.

**Admins:**
- Supabase Auth with email + **password only**. TOTP was required until 7 Dec 2026; the board asked to remove it (migration `20261207200000_admin_password_only.sql`, `admin/Gate.tsx`). Faris's old authenticator factor still exists in `auth.mfa_factors` but is never asked for.
- Read access goes through RLS: `public.is_admin()` means a row in `admin_users` (the `aal2` condition was dropped 7 Dec 2026). Risk accepted by the board: a leaked admin password alone opens all member data, so admin passwords must be long and private.
- Privileged actions are RPCs: `admin_update_member`, `admin_create_member`, `admin_set_confirmed`, `admin_approve_registration`, `admin_reject_registration`, `admin_review_payment`, `admin_issue_link` (7-day single-use personal link), `admin_rollover`, `admin_member` and `admin_whoami`.

**Files:**
- Private bucket `files` (2 MB, pdf/jpg/png).
- Uploads go through the `files` edge function (verify_jwt off; it checks the member session or registration draft UUID): signed upload URL, then a magic-byte check that deletes fakes, then a `member_files` row.
- Images are compressed in the browser (`browser-image-compression`).
- Admins view files through 10-minute signed URLs. Imported Google Drive links are stored as `legacy_url`.

**Main tables:**
- Members and status: `members`, `confirmations` (unique member+period; `via` is portal / admin / import / form), `payments` (unique member+period; `reference_code` = `IURAN<period>-<member_no padded 4>`).
- Records and requests: `member_files`, `registrations`, `change_log`, `admin_notifications` (kinds: lookup_miss, registration, payment, lifecycle, identifier_change).
- Activity: `member_activity` (opened, link_opened, confirmed, saved, study, payment_submitted, imported, form_submitted).
- Support tables: `member_sessions`, `personal_links`, `rate_limits`, `payment_methods`, `institutions` (with aliases), `config`, `admin_users`.

**Views** (`security_invoker`):
- `v_cohort_stats`: dashboard chart.
- `v_payment_stats`
- `v_members`: members list.
- `v_check_status`: "who has checked", one row per member with confirmation, payment and activity counts.

**Config keys:**
- `current_period` = `2026`
- `period_opened` = `2026-05-01`
- `deadline` = `2027-01-15`
- `privacy_notice_version` = `1`
- `student_card_required` = `false`
- `contact_whatsapp` = the secretary's number (set 7 Dec); shown as a wa.me link on the help-sent page (`member/Help.tsx`)

**Payment methods:**
- "Indonesia Rupiah · Bank Mandiri" (IDR)
- "Turkish Lira · Ziraat Bankası" (TRY)

Filled in on 6 Dec from the Google Form: Mandiri account + holder, amount Rp60.000; Ziraat IBAN + holder, amount empty (pay the Xe equivalent of Rp60.000; the screen links to xe.com). Unpaid IDR rows got amount 60000. Shown by `components/PayAccount.tsx`.

**Migrations** (local file names match the cloud versions, so `supabase db push` won't re-apply them):
`20261204183051_schema`, `…183200_helpers_and_member_rpcs`, `…183239_admin_rpcs_rls_storage`, `…185044_trigger_search_path`, `…185201_import_registration`, `20261205170820_activity_and_form_import`.

**Edge functions:**
- `files`: active, the upload function.
- `import-once`: **disabled** (returns 410, verify_jwt on). It was the one-time import bridge. Its token is dead; it can be deleted in the dashboard.

---

## 4. Front end map (`web/src`)

**Routes:**

- **Member side (Bahasa Indonesia paths):**
  - `/` — start page: three paths (registered, new student, help)
  - `/masuk` — lookup (sign in with passport or TC Kimlik)
  - `/tidak-ditemukan` — number not found; the admins are already notified
  - `/bantuan` and `/bantuan/terkirim` — help request form and its "sent" screen
  - `/m/data` — own record as editable fields + confirmation sheet (`/m/ubah` and `/m/tersimpan` redirect here)
  - `/m/status` — study status
  - `/m/bayar` — payment
  - `/m/selesai` — done
  - `/daftar`, `/daftar/berkas`, `/daftar/terkirim` — new-member registration: form, files, sent
  - `/link/:token` — personal link from an admin
- **Admin side (`/admin/*`):**
  - `/admin` — dashboard
  - `/admin/notifikasi` — notifications
  - `/admin/pendaftaran` — registrations
  - `/admin/pembayaran` — payments
  - `/admin/status-cek` — who has checked
  - `/admin/anggota` — members (with `?buka=<id>`, `?baru=1`, `?angkatan=`, `?tautan=1`)
  - `/admin/periode` — period rollover
  - `/admin/pengingat` — reminders (BCC list, WhatsApp links, CSV; no email provider)
  - `/admin/pengaturan` — settings: payment methods, institutions/aliases, general options

**Key files:**
- `lib/fields.ts`: the single list of member fields, groups and options.
- `lib/api.ts`: RPC wrappers, `uploadFile`, error texts.
- `lib/i18n.tsx`: `useT()` returns `tr("Indonesian", "English")`.
- `components/MemberShell.tsx`: header, segmented progress and numbered step modules.
- `components/NextStep.tsx`: the closing "Langkah berikutnya" box.
- `components/ConfirmSheet.tsx`: the read-back popup; `lib/fields.ts` has `missingRequired` / `isAnswered` / `formDisplay`.
- Admin screens: `admin/Gate.tsx` (email + password login), `admin/Shell.tsx`, `admin/CheckStatus.tsx`.

**Styles:**
- `styles/app.css`: tokens. `--wine #4B0F1B`, `--wine-2`, `--wine-3`, `--accent #B3122B`, `--ok`/`--wait`/`--bad-*` (all reds), `--note-tint`.
- `styles/member.css` and `styles/admin.css`.
- Font: **Plus Jakarta Sans** (variable 200–800), self-hosted in `public/fonts`, one family for everything; `--mono` points at it too, with tabular figures on by default (`html { font-feature-settings: "tnum" }`).

**Run locally:**
- `.claude/launch.json` has config "portal" (`npm --prefix web run dev`, port 5173).
- Type-check: `npx tsc -b --noEmit` in `web/`.
- Build: `npx vite build`.

---

## 5. What has been done and verified

**Done:**
- [x] PRD read, product context recorded (`PRODUCT.md`), design direction chosen and later revised to the dark-red step-module look.
- [x] Supabase project created, 6 migrations applied, `files` function deployed, security advisor checked (only intentional warnings remain; trigger search_path fixed).
- [x] Full member flow and admin console built. Type-check and production build pass.
- [x] Tested against the live DB:
  - lookup by passport / TC, edit including identifiers, study status, payment screen, not-found notification;
  - upload plus fake-file rejection;
  - anon cannot read tables or call admin RPCs (also re-checked after the import: anon sees 0 rows of members, activity and check status).
- [x] **Real data imported (5 Dec)** from `C:\Users\faris\Downloads\DATABASE PUSAT (1).xlsx` and `Update Database PPI Bursa 2026 (Responses) (1).xlsx`.
  - **Population:** 391 people (250 active, 102 alumni, 39 moved). 276 can sign in. 18 active members need an admin link (no usable ID).
  - **2026 form:** 44 confirmed for 2026 (via `form`). 30 payments verified (16 Mandiri, 14 Ziraat). 297 file rows, as legacy Drive links.
  - **Clean-up:** 22 shifted Alumni rows were realigned; unplaceable values went to each member's `notes`. Conflicts used the PRD defaults: DATABASE + BırakPindah Kota became *left* (26); DATABASE + Alumni became *alumni* (7).
  - **Review files** are in `import-review/` (git-ignored, contains names).
  - **Privacy:** raw IDs never entered the conversation (hashing happened server-side via the temporary function). The temporary CSVs were deleted.
  - **Verified:** one real lookup was checked end to end (found, checked, payment verified), then its log row was removed.
- [x] `member_activity` + `v_check_status` + admin **Status cek** page ("who has checked").
- [x] Scripts:
  - `scripts/import.ts` (dry run by default, `--apply`; accepts `IMPORT_FN_URL` + `IMPORT_TOKEN` or the service role key);
  - `mirror-sheet.ts`, `archive-files.ts`, `backup-upload.ts`;
  - cleaning rules in `scripts/mappings/rules.ts`, with a Turkish dotless-ı fix.
- [x] GitHub Actions workflows. The optional jobs skip themselves until their `vars.*` exist. `deploy-web.yml` builds from `web/.env.production`.
- [x] Project is its own git repo (`main`, one commit `16d38cb`). Nothing is pushed yet; there is no remote.
- [x] `README.md` covers: first admin, import, deploy, secrets, yearly cycle, and the decisions that override the PRD.

**Not verified:**
- **Admin UI after login.** No admin account exists yet, and Claude must not enter passwords on the hosted Supabase project. Only the login screen was seen. Embedded PostgREST relations used in admin pages (`dup:members!registrations_duplicate_of_fkey`, `member_files!payments_proof_file_id_fkey`, `members!inner`) were not exercised.
- **Google Sheet mirror, Drive backup and archive.** These need a Google service account.
- ~~GitHub Pages deploy~~ Done 7 Dec: live at https://ppibursa.github.io/ppi-bursa-portal/ (admin: add `#/admin`). Repo `ppibursa/ppi-bursa-portal` (public), pushed with the PPI Bursa GitHub account; commits are authored `PPI Bursa <ppibursa@gmail.com>` (repo-local git config). The live site loads the institution list from Supabase with no console errors.

---

## 6. Future tasks

**User actions (Claude cannot do these):**
1. **Create the first admin.** Done 7 Dec for Faris. Still check:
   - Supabase dashboard → Authentication → Users → Add user (auto-confirm).
   - Run the SQL below.
   - Sign in at `#/admin` with email + password.
   - Turn **off** "Allow new users to sign up".

   ```sql
   insert into public.admin_users (user_id, role, display_name)
   select id, 'admin', 'Nama' from auth.users where email = '...';
   ```
2. ~~**Push to GitHub.**~~ Done 7 Dec (see above).
   - Create an empty **public** repo, then run `git remote add origin …` and `git push -u origin main`.
   - Settings → Pages → Source: GitHub Actions.
   - The site will be at `https://<account>.github.io/<repo>/`.
3. **Back up the hash pepper** to a password manager held by two board members:
   ```sql
   select value from private.secrets where key = 'id_hash_pepper';
   ```
   If it's lost, every lookup breaks.
4. ~~Fill in the payment methods~~ (done 6 Dec). Secretary's WhatsApp (`contact_whatsapp`) set 7 Dec.
5. **Review `import-review/`** (conflicts, about 30 unclean values) and fix records in the admin Members page.
6. **Test member:** passport `TEST0001`, member no. 9999, "TEST Dummy (hapus)", on the live DB; delete it when testing is over.
7. **Delete or restrict the original workbooks** in `Downloads` (they hold full ID numbers).
8. **Remove the leftover test PDF** in Storage → `files` → `members/2cd4…/student_card/…` (1 KB dummy from testing; direct SQL deletes are blocked).

**Next for Claude, once the user is ready:**
- After the first admin exists, have the user sign in and walk through **every admin page with real data**. Fix any PostgREST embedding or RLS issue (admin_users row required).
- After the GitHub push, check the Pages build and test on a phone. Set the Supabase Auth Site URL to the Pages URL. Optionally restrict `files` CORS with the `ALLOWED_ORIGINS` function secret.
- Decide whether to delete the `import-once` function, and save its stub in the repo or note it.
- **Optional security upgrade:** add a second check to sign-in (e.g. birth date) in `portal_lookup` if passport-only login is abused. The user deliberately chose passport-only, so only do this if they ask.
- Google integration: service account, Sheets/Drive API, `MIRROR_SHEET_ID`, `DRIVE_BACKUP_FOLDER_ID`, `DRIVE_ARCHIVE_FOLDER_ID`, `SUPABASE_DB_URL`, `BACKUP_AGE_PUBLIC_KEY` and the secrets listed in README. Then run the workflows once manually.
- `deploy-supabase.yml` needs `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` and the variable `SUPABASE_PROJECT_REF`.
- Open PRD questions still unanswered: fee amounts; whether the student certificate is required yearly (`config.student_card_required`); retention periods; who holds the pepper and the backup key; which law applies (KVKK / Indonesian PDP). Consider writing `DESIGN.md` from the finished red design.
- Each new period: admin → Pergantian periode (creates unpaid rows), then reminders.

---

## 7. How to work on this project (lessons learned)

- **Personal data:**
  - Never print names, passport or TC numbers, phones or addresses into the conversation.
  - Inspect spreadsheets with counts and patterns only.
  - Keep exports in the scratchpad and delete them afterwards.
  - Run lookups from local scripts that print only the status.
  - `import-review/` and `*.csv`/`*.xlsx` are git-ignored; keep it that way.
- **Never enter passwords or create accounts** on the hosted Supabase. The user does that.
- **Supabase MCP:**
  - Use `apply_migration` for DDL, then rename the local migration file to the version `list_migrations` reports.
  - Test with `begin … rollback` where possible.
  - Storage objects can't be deleted via SQL.
  - Clean up test rows, `member_activity` entries, `rate_limits` and the `member_no_seq` sequence after tests.
- **Windows quirks:**
  - `npm install` fails in Git Bash ("node not recognized" in postinstall); use the PowerShell tool for npm, `npx tsc` and `npx vite`.
  - Python output needs `PYTHONIOENCODING=utf-8` (Turkish characters).
  - `openpyxl` is installed.
  - `rm` with shell-variable paths is blocked by a safety check; use literal paths.
  - The home folder `C:\Users\faris` is itself a git repo; this project is a nested repo.
- **Design rules:**
  - Reds only.
  - No metro-line or dot motifs.
  - Numbered step modules and segmented progress.
  - Section cards numbered "1/5".
  - Each screen ends with `<NextStep>`; buttons say what they do.
  - Plus Jakarta Sans only (no second family). Bold is 700, never 800; buttons 650; body 16px/1.6; hints 14px. Few all-caps labels: only tags, the PERIODE chip and sidebar group headings.
  - Tags and status markers are small squares.
  - Turkish-safe lowercasing: replace `I`/`İ` before `toLowerCase`; never use the `tr` locale for Indonesian names.
- **Commits:** only when the user asks, and end commit messages with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

## 8. Known risks to keep visible

- **Passport-only login:** anyone who knows a member's passport or TC number can see and change that member's address, phone and other data. What limits it: rate limits, a full `change_log`, and admin notifications for important-field changes. The user accepted this; mention it whenever security comes up.
- **Losing the pepper** breaks every lookup.
- **The free Supabase project pauses after a week of inactivity.** The `keep-alive.yml` workflow pings it every 3 days, but only once the repo is on GitHub.
- **No automatic backups** on the free tier until `backup.yml` is configured.

---

## 9. Claude's saved memory (copied here)

- *ppi-bursa-portal*: PPI Bursa member data and yearly contribution portal.
  - The app is in this folder; Supabase project `vpgvwwtqmotjbzfwksho`.
  - The 4 Dec decisions: no email codes, a lookup miss notifies the admins, every field editable immediately, red palette, instruction line on every screen.
  - Dark reds only (5 Dec). UI uses numbered step modules, not a metro line.
  - The static HTML prototype was deleted at the user's request.
- *water-autonomy-twin*: an unrelated earlier project (hackathon app in `Downloads/water-autonomy-twin/demo-2`, using the user's own XGBoost model). Not part of this work.
