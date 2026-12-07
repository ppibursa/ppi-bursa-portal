# PRD: Member Data Check and Yearly Contribution Portal

| | |
|---|---|
| **Owner** | Secretary / Treasurer, Student Organization |
| **Status** | Draft v3 (every member data column editable; aligned to the existing workbook `DATABASE_PUSAT_1.xlsx`) |
| **Date** | 4 December 2026 |
| **Scope** | Application structure, tech stack, data model, flows, migration. Visual design is out of scope. |

## What changed from v2

Every data column of a member's record can now be changed by that member (section 9.2). Arrival year and arrival route are no longer admin-only, and study status, graduation, job and leaving fields can be edited too. Sensitive columns still wait for admin approval. Only system-generated columns (internal ID, member number, timestamps and derived values) cannot be typed.

## What changed from v1

| Area | v1 assumption | v2 (based on the real workbook) |
|---|---|---|
| "ID number" | Unknown second identifier | **Nomor TC Kimlik** (Turkish 11-digit foreigner ID). Passport first, TC Kimlik as fallback |
| Language | Not specified | **Bahasa Indonesia first**, English optional. Turkish characters (ğ, ı, İ, ş) must work everywhere |
| Member lifecycle | `studying / graduated / left` field | Three populations: **active** (DATABASE), **alumni** (Alumni tab), **left or moved city** (BırakPindah Kota tab) |
| Yearly status | `last_confirmed_at` | Replaces the manual `Status = Updated / Non Updated` flag with a `confirmations` table per period |
| Statistics | Dashboard counts | Replaces the hand-typed `Total` tab and `DIAGRAM` chart with a computed view |
| New members | Not covered | **New-member registration flow** (the 2026 form already collects new members plus payment proof) |
| Payment | IBAN, single account | **Payment methods table** (the 2026 form offers "Indonesia Rupiah - Bank Mandiri"); account numbers, not IBAN |
| Files | Payment proof only | Student certificate (Öğrenci Belgesi), payment proof, diploma |
| Import | Generic CSV | Cleaning rules and conflict report built from the audit in section 5 |
| Sensitive data | Identifiers only | Also religion, blood type and allergies (special-category data) |

---

## 1. Summary

Once a year, members open a website, identify themselves with their passport or TC Kimlik number, prove it with a one-time code sent to the email on file, review their stored data, correct only what has changed, and then pay the yearly contribution and upload proof. New members register through the same site. Members who have graduated or left Bursa can report it there. The board verifies payments, approves registrations and sensitive changes in an admin area. Supabase is the source of truth; a mirror Google Sheet and Google Drive hold a read-only copy and backups.

## 2. Goals

1. A returning member can confirm or correct their data in under 3 minutes, without a Google account.
2. A member can change any data column of their own record; only fields that actually changed are updated, and every change is logged.
3. A member can never see another member's data.
4. The yearly "Updated / Non Updated" status and the cohort statistics are computed, never typed.
5. New members register on the same site, including student certificate and payment proof, and the board approves them.
6. Each member gets a unique payment reference code; the treasurer verifies payments against the bank statement.
7. The board keeps reporting in Google Sheets, and backups land in Google Drive.
8. Runs on free tiers and can be handed over with a README.

## 3. Non-goals

- No online card payments or payment gateway (bank transfer only).
- No member directory, search, or social features.
- No two-way sync from Google Sheets back into the database.
- No self-service for alumni in v1 (the Alumni tab holds no passport or TC Kimlik numbers, so alumni cannot be looked up; the admin can issue personal links).
- No visual design system or UI style guide in this document.

## 4. Users and roles

| Role | How they authenticate | Can do |
|---|---|---|
| **Member (active)** | Passport or TC Kimlik number, then a 6-digit code to the email on file, or a personal link issued by an admin | View their own record and edit every data column in it (section 9.2), confirm data, report graduation or leaving, upload student certificate, pay and upload proof |
| **New applicant** | Email code (proves they own the email they typed) | Submit a registration with files and optional payment proof |
| **Admin** (secretary, treasurer, board) | Supabase Auth email + password with TOTP | Everything in section 8 |
| **System jobs** | Service keys stored as secrets | Mirror to Google Sheets, backups, file archiving, reminders, keep-alive |

## 5. Audit of the existing workbook

Audit date: 3 December 2026. Only counts are recorded here; no member data is in this document.

### 5.1 Tabs and their roles

| Tab | Rows | Role today | Consequence for the portal |
|---|---|---|---|
| `DATABASE` | 266 | Master list of active members. 24 data columns. Column `No` is a formula (`=ROW()-ROW($A$1)`), so it changes whenever rows move | Primary import source. `No` cannot be used as a member ID; assign permanent IDs at import |
| `Alumni` | 103 | Graduates. Different, shorter columns (graduation year, current job, diploma link). No passport or TC Kimlik. Only 58 rows have contact details | Import as `lifecycle = alumni`. No self-service lookup in v1 |
| `BırakPindah Kota` | 39 | Members who left or moved city. Same columns as `DATABASE`. 25 share a passport with a row in `DATABASE` (26 share a name) | Import as `lifecycle = left`. Resolve the overlap with `DATABASE` in the conflict report |
| `2017` to `2025` | 237 | One tab per **arrival year**, Google Form responses | Not the source of truth (31 passports in `DATABASE` do not appear in any of them). Keep as archive; use only to fill gaps |
| `2026` | 15 | Current form. New column order, plus **payment proof upload** and **payment method**. 14 of 15 passports are not in `DATABASE` | Import as pending registrations. Shows the form already mixes new registration with payment |
| `Total` | 12 | Hand-typed counts per arrival year (formulas only for `NON UPDATED`) | Replace with a computed view |
| `DIAGRAM` | n/a | One chart over `Total` | Recreate on the mirror sheet over the computed `Total` |

Counts on the `Total` tab do not agree with each other or with `DATABASE`: `DATABASE` has 219 Updated and 47 Non Updated, the live block of `Total` says 210 and 56, and the period block says 217 and 49. This is the main reason statistics become a database view.

### 5.2 Data quality of `DATABASE` (266 rows)

| Field | Finding | Import rule |
|---|---|---|
| TC Kimlik | 234 valid 11-digit; 29 blank or "-" (recent arrivals who have no number yet); 3 malformed (wrong length or a word). 198 cells stored as numbers (Excel) | Strip decimals and spaces; accept exactly 11 digits; everything else becomes empty and is listed in the report |
| Passport | 239 in standard shape (one letter + 7 digits); 19 blank; 8 non-standard (short, placeholder, digits only) | Uppercase, strip spaces and hyphens; accept 6 to 9 alphanumerics; flag non-standard ones |
| Identifier coverage | 226 have both; 8 TC only; 13 passport only; **19 have neither** | The 19 are marked `needs_admin_link` |
| Email | 14 blank; 3 domain typos (`gmail.con`, `gmail.cok`); 73 contain capitals; 245 of 252 valid addresses are Gmail | Lowercase; fix known typos in the report for admin review; blank stays blank |
| Email and ID overlap | All 14 members without email are among the 19 without any ID. 13 of the 14 have a WhatsApp number | The WhatsApp number is the realistic fallback: admin sends a personal link |
| WhatsApp | 1 blank; 139 start `+90`; 79 start `+62`; **47 in other formats** (no plus sign, text such as "Indonesia : +62...") | Normalize to E.164; unparseable values go to the report |
| Second phone | 113 blank or "-" (also `[-]`) | Treat `-`, `[-]` and blank as empty |
| Institution | 188 rows for Uludağ University in three spellings (`Uludağ Üniversitesi`, `Uludağ University`, `Bursa Uludağ Üniversitesi`); 66 rows for Bursa Technical University in two spellings; 2 high schools (Imam Hatip); 1 blank | Map to a reference list with aliases; keep the original text as `institution_other` when unmatched |
| Education level | About 14 spellings: S-1 (195), language prep (33 across two spellings), S-2, S-3, Doktora, D3, Lise, SMA, "Lulus", "Untuk lanjut S2" | Map to enum (section 9) |
| Arrival route | About 10 spellings incl. typos (`mnadiri tanpa agen`) | Map to enum: `mandiri_agen`, `mandiri_tanpa_agen`, `ytb`, `tdv`, `other_scholarship`, `studies_in_turkey`, `none` |
| PeduliWNI report | `sudah` 162, `belum` 87, blank 10, plus `udah`, `belum mengerti`, `none` | Map to yes / no / unknown |
| Gender | 2 spelling variants of "Laki-Laki" | Map to enum |
| Birth date | 265 valid dates, 1 missing | Required on next confirmation |
| Student certificate | Google Drive link; 5 rows missing | Keep as legacy link (`legacy_url`) |
| Allergies | 182 blank or "-" | Treat as empty |
| Arrival year | Mixed numbers and text | Integer |
| Duplicates | None by TC Kimlik, passport, email or name inside `DATABASE` | Unique constraints are safe |
| Columns `Y` to `AA` | Empty | Ignore |

Other tab-specific issues: in `Alumni`, 22 rows have a university name in the graduation-year column (columns shifted) and some years are stored as `2024.0`. Column order differs between tabs, so the importer **maps by header name, never by position**.

## 6. Architecture decision

### 6.1 Chosen stack

| Layer | Choice | Reason |
|---|---|---|
| Front end | **Vite + React + TypeScript**, static build, **hash-based routing** | No server needed; GitHub Pages cannot rewrite URLs, so hash routes avoid 404s on refresh |
| Internationalization | `id` (default) and `en` message files; Unicode-aware, `tr` locale for case-insensitive matching | Members and data are Indonesian; Turkish text (İ/ı) must compare correctly |
| Hosting | **GitHub Pages** (alternative: Cloudflare Pages) | Free; deploys from the repo with Actions |
| Backend logic | **Supabase Edge Functions** (Deno, TypeScript) | Holds all secrets; runs lookup, codes, sessions, saving, registration, payments |
| Database | **Supabase Postgres** with Row Level Security | The whole dataset is about 410 people, far below the 500 MB free limit |
| File storage | **Supabase Storage**, private bucket, client-side compression to about 500 KB | Student certificates, payment proofs, diplomas. Files are archived to Drive and purged (section 12) |
| Admin login | **Supabase Auth** with TOTP MFA | Built in |
| Email | Transactional email API (for example Resend or Brevo) called from Edge Functions | Sends codes, confirmations, reminders. Needs a sender domain (see open questions) |
| Bot protection | **Cloudflare Turnstile** on lookup, registration and access-request forms | Free; slows ID guessing and spam |
| Scheduled jobs | **GitHub Actions** (cron, UTC) | Sheet mirror, Drive backup, archiving, reminders, keep-alive |
| Google integration | **Google Cloud service account** with Sheets and Drive APIs | Writes to the mirror workbook and backup folder |
| Local development | **Supabase CLI** (local stack in Docker) | Same database and functions locally as in production |

### 6.2 What is not used, and why

- **Vercel:** the free Hobby plan is limited to non-commercial personal use; collecting membership fees is a gray area, and this design does not need it.
- **Docker in production:** nothing is self-hosted; Docker is only used on a developer's machine through the Supabase CLI.
- **Separate Node/Express server:** Edge Functions cover the backend and remove server maintenance.
- **Google Apps Script on the existing workbook:** simpler, but weaker for per-member isolation, rate limiting and hashing of identifiers.
- **Keeping the Google Form:** it cannot show a member's current data or update only changed fields. It stays as an emergency fallback only.

### 6.3 Architecture diagram

```mermaid
flowchart LR
    subgraph Client["Member / Admin browser"]
        UI["Static web app<br/>Vite + React + TS<br/>Bahasa Indonesia / English"]
    end

    subgraph GH["GitHub"]
        Repo["Repository<br/>no secrets, no real data"]
        Pages["GitHub Pages<br/>static hosting"]
        Actions["GitHub Actions<br/>deploy + cron jobs"]
    end

    subgraph SB["Supabase"]
        EF["Edge Functions<br/>all secrets live here"]
        DB[("Postgres<br/>RLS: deny public")]
        ST[("Storage<br/>private files bucket")]
        AUTH["Auth<br/>admins only, TOTP"]
    end

    subgraph EXT["External services"]
        MAIL["Email API"]
        TS["Cloudflare Turnstile"]
    end

    subgraph G["Google"]
        SHEET["Mirror workbook<br/>read-only copy"]
        DRIVE["Google Drive<br/>backups + file archive"]
        LEGACY["Legacy workbook<br/>restricted archive"]
    end

    Repo -->|build and deploy| Pages
    Pages -->|serves| UI
    UI -->|HTTPS calls only to functions| EF
    UI -->|admin login| AUTH
    UI -->|captcha token| TS
    EF -->|verify captcha| TS
    EF -->|service role| DB
    EF -->|signed upload URLs| ST
    EF -->|codes and reminders| MAIL
    AUTH --> DB
    Actions -->|nightly mirror| SHEET
    Actions -->|weekly backup| DRIVE
    Actions -->|archive files| DRIVE
    Actions -->|read data| DB
    Actions -->|keep-alive ping| EF
```

## 7. Member flows

### 7.1 Returning member

1. **Lookup.** One field: "Nomor paspor atau nomor TC Kimlik", plus Turnstile. The server normalizes the input, computes an HMAC with a server secret, and searches `passport_hash` and `tc_kimlik_hash`. The member never learns which one matched.
2. **"Apakah ini Anda?"** Shows only a masked email (for example `a•••@gmail.com`) and a "Send code" button. No name, university or phone before verification.
3. **Code.** 6 digits, valid 10 minutes, single use, 5 attempts.
4. **Session.** Token valid 30 minutes, bound to one member.
5. **Passport update prompt.** If the match came from the TC Kimlik (passport probably renewed), ask for the current passport number; the new hash replaces the old one after admin approval.
6. **Missing-information prompt.** Blank important fields are highlighted. Typical case: recent arrivals with no TC Kimlik number yet, or no birth date. Filling them creates pending changes.
7. **Review.** Every data column is shown and has an edit control. Fields are grouped: identity, contact, addresses, study, work, other. Actions: "Semua data benar" (confirms for the current period) or edit individual fields. The PeduliWNI question links to the Ministry site when the answer is "belum".
8. **Study status.** Choose one: still studying (default), **graduated**, or **moved city / left Bursa**. The last two ask for graduation year, current job and diploma (optional), or the new city, and create a lifecycle request for the admin.
9. **Save.** The server diffs submitted values against stored values and writes only differences. Fields marked "instant" in section 9.2 are applied; fields marked "approval" become pending changes. Optional fields can also be cleared; required fields can be changed but not left blank. Every difference goes to `change_log`.
10. **Student certificate.** Optional or required upload of the current Öğrenci Belgesi (board decides; open question).
11. **Payment.** Choose a payment method; see amount, account number, account holder, deadline and the reference code (for example `IURAN2026-0042`). Upload proof or press "Sudah bayar". Status becomes Pending. Skipped when a graduation or leaving request is pending (assumption: admin decides on fees for them).
12. **Done.** Confirmation screen and email.

**Fallbacks**
- Number not found, no email on file, or a mistyped email: "Tidak bisa masuk" opens an access request. The admin sends a **personal link** (random token, 7 days, single use) via WhatsApp or email. Expected volume in the first cycle: about 19 members (7%) who have no usable identifier.
- Already paid this year: the payment step shows the current status.

### 7.2 Returning member flowchart

```mermaid
flowchart TD
    A([Member opens website]) --> B["Enter passport or TC Kimlik<br/>+ captcha"]
    B --> C{"Rate limit OK?"}
    C -- No --> C1["Try again later"] --> Z([End])
    C -- Yes --> D["Server: normalize + HMAC"]
    D --> E{"Match on passport hash?"}
    E -- Yes --> G["match_source = passport"]
    E -- No --> F{"Match on TC Kimlik hash?"}
    F -- Yes --> G2["match_source = tc"]
    F -- No --> NF["Neutral message<br/>+ I can't get in<br/>+ I'm a new member"]
    G --> H["Is this you?<br/>masked email only"]
    G2 --> H
    H -- Not me --> NF
    H -- Send code --> I{"Valid email on file?"}
    I -- No --> NF
    I -- Yes --> I2["Send 6-digit code"]
    I2 --> J["Enter code"]
    J --> K{"Code valid and attempts left?"}
    K -- No, attempts left --> J
    K -- No, locked --> NF
    K -- Yes --> L["Issue 30-min session token"]

    NF --> R["Access request form"]
    R --> R1["Admin identifies member<br/>sends personal link by WhatsApp"]
    R1 --> R3["Member opens link"]
    R3 --> R4{"Token valid and unused?"}
    R4 -- No --> NF
    R4 -- Yes --> L

    L --> M{"match_source = tc?"}
    M -- Yes --> M1["Ask for current passport"] --> M2["Pending change: passport"]
    M -- No --> N
    M2 --> N["Review screen: own record<br/>missing fields highlighted"]
    N --> O{"Anything changed?"}
    O -- No --> P0["Stamp confirmation for period"]
    O -- Yes --> Q["Edit any field and save"]
    Q --> Q1["Server diffs old vs new"]
    Q1 --> Q2{"Field needs approval?"}
    Q2 -- No --> Q3["Update field now"]
    Q2 -- Yes --> Q4["Create pending change"]
    Q3 --> Q5["Write change_log"]
    Q4 --> Q5
    Q5 --> P0
    P0 --> SS{"Study status"}
    SS -- Still studying --> CERT["Student certificate upload"]
    SS -- Graduated or left --> LC["Lifecycle request:<br/>graduation year, job, diploma<br/>or new city"]
    LC --> LCQ["Admin approves later"] --> Y
    CERT --> S{"Paid for current period?"}
    S -- Yes --> S1["Show status: Pending or Verified"] --> Y
    S -- No --> T["Choose method:<br/>amount, account, reference code"]
    T --> U{"Proof available?"}
    U -- Upload --> U1["Signed upload URL<br/>to private bucket"] --> V
    U -- Sudah bayar --> V["Payment status = Pending"]
    V --> W["Confirmation email"]
    W --> Y([Done])
```

### 7.3 New member registration

The 2026 form shows the real process: a new student fills the full form, uploads the student certificate, and may attach a payment proof. The portal keeps this, with an email check.

1. On the lookup screen, **"Belum terdaftar? Daftar sebagai anggota baru"**.
2. Enter email and pass Turnstile; a 6-digit code is sent to that email (proves ownership).
3. Fill the form: all fields from the current form, with dropdowns instead of free text where the audit found inconsistent spelling (gender, institution, education level, arrival route, PeduliWNI). Faculty and department stay free text with suggestions from existing values.
4. Upload the student certificate. Optionally choose a payment method and upload proof.
5. Submit. Passport and TC Kimlik are hashed on the server immediately; only hashes and the last 4 characters are stored. The member sees a neutral confirmation ("Pendaftaran diterima, pengurus akan memeriksa").
6. If a hash already exists in `members`, the registration is flagged "possible duplicate" in the admin queue; the applicant is **not** told.
7. The admin approves (creating the member, a permanent `member_no`, a payment row and the confirmation for the period) or rejects with a note. A rejected registration is deleted after 30 days.

```mermaid
flowchart TD
    A([Applicant clicks I'm a new member]) --> B["Enter email + captcha"]
    B --> C["Send 6-digit code"]
    C --> D{"Code OK?"}
    D -- No --> C
    D -- Yes --> E["Registration session"]
    E --> F["Fill form fields<br/>dropdowns where possible"]
    F --> G["Upload student certificate"]
    G --> H{"Pay now?"}
    H -- Yes --> I["Choose method + upload proof"]
    H -- No --> J
    I --> J["Submit"]
    J --> K["Server hashes passport and TC<br/>stores hash + last 4 only"]
    K --> L{"Hash already in members?"}
    L -- Yes --> M["Flag possible duplicate"]
    L -- No --> N["Registration = pending"]
    M --> N
    N --> O["Neutral confirmation + email"]
    O --> P["Admin reviews registration"]
    P --> Q{"Approve?"}
    Q -- Yes --> R["Create member, member_no,<br/>payment row, confirmation"]
    Q -- No --> S["Reject with note,<br/>delete after 30 days"]
    R --> T([Member can log in next time])
```

## 8. Admin flow

### 8.1 Functions

- **Dashboard** (replaces the `Total` tab and the `DIAGRAM` chart): per arrival year and for the whole organization, counts of confirmed / not confirmed for the current period, and counts of paid / pending / unpaid; active, alumni and left totals.
- **Registrations queue:** approve or reject new members; shows duplicate flags and uploaded files.
- **Payments queue:** list Pending payments with reference code, method and proof link (signed URL, 10 minutes). Verify, or reject with a note.
- **Pending changes queue:** approve or reject identity and contact changes (name, birth date, email, WhatsApp, TC Kimlik, passport). A new passport or TC Kimlik that already belongs to another member is flagged here as a possible duplicate.
- **Lifecycle queue:** approve graduation or leaving requests; moves the member to alumni or left.
- **Access requests:** identify the member and issue a personal link.
- **Members:** view and edit any record; all edits are logged with the admin ID. The needs-admin-link list (about 19 at launch) is a saved filter.
- **Period rollover:** set new `current_period`, fees per payment method, deadline; create `unpaid` payment rows for active members.
- **Reminders:** email unpaid or unconfirmed members.
- **Settings:** payment methods, institutions list and aliases, privacy notice version.

### 8.2 Admin flowchart

```mermaid
flowchart TD
    A([Admin opens /admin]) --> B["Email + password"]
    B --> C["TOTP code"]
    C --> D{"In admin_users<br/>and MFA level aal2?"}
    D -- No --> X([Denied])
    D -- Yes --> E["Admin dashboard<br/>cohort table + payment counts"]

    E --> G1["Registrations queue"]
    G1 --> G2{"Approve?"}
    G2 -- Yes --> G3["Create member + payment row"]
    G2 -- No --> G4["Reject with note"]

    E --> P1["Payments queue"]
    P1 --> P2["Open proof via signed URL"]
    P2 --> P3["Match reference code<br/>with bank statement"]
    P3 --> P4{"Found?"}
    P4 -- Yes --> P5["Verified: who and when"]
    P4 -- No --> P6["Rejected + note, email member"]

    E --> C1["Pending changes queue"]
    C1 --> C2{"Approve?"}
    C2 -- Yes --> C3["Apply to members, write change_log"]
    C2 -- No --> C4["Mark rejected"]

    E --> L1["Lifecycle queue"]
    L1 --> L2{"Graduated or left?"}
    L2 -- Graduated --> L3["lifecycle = alumni<br/>store graduation year, job"]
    L2 -- Left --> L4["lifecycle = left<br/>store reason and city"]

    E --> R1["Access requests"]
    R1 --> R2["Identify member"]
    R2 --> R3["Generate personal link<br/>7-day expiry"]
    R3 --> R4["Send via WhatsApp or email"]

    E --> Y1["Period rollover"]
    Y1 --> Y2["Update config, fees, deadline"]
    Y2 --> Y3["Create unpaid rows for active members"]

    E --> M1["Send reminders"]
    M1 --> M2["Email unpaid or unconfirmed members"]
```

## 9. Data model (Supabase Postgres)

All tables have RLS enabled and the `anon` role has no access. Members never query tables directly; they call Edge Functions, which use the service role. Admins read through RLS policies that require membership in `admin_users` and MFA level `aal2`. All text is UTF-8.

### 9.1 Tables

**members**
| Column | Type | Source (workbook column) | Notes |
|---|---|---|---|
| id | uuid PK | n/a | |
| member_no | int unique | n/a (the `No` column is a row formula and is **not** used) | Permanent, never reused; appears in the reference code |
| lifecycle | enum | tab it came from | `active`, `alumni`, `left` |
| full_name | text | Nama Lengkap | Normalized casing (some rows are all capitals) |
| gender | enum | Jenis Kelamin | `male`, `female` |
| birth_city | text | Kota Kelahiran | |
| birth_date | date null | Tanggal Kelahiran | |
| religion | text null | Agama | Special category, optional (section 11) |
| arrival_year | int | Tahun Kedatangan ke Turki | Member-editable; used for cohort statistics, so a change moves the member to another cohort |
| institution_id | fk null | Institusi Pendidikan | Reference list |
| institution_other | text null | same | Original text if unmatched |
| faculty | text | Fakultas | Free text with suggestions |
| department | text | Jurusan | Free text with suggestions |
| education_level | enum | Apa jenjang pendidikan... | `language_prep`, `high_school`, `d3`, `s1`, `s2`, `s3`, `other` |
| blood_type | enum null | Golongan Darah Anggota | Special category, optional |
| allergies | text null | Alergi | Special category, optional |
| address_id | text | Alamat Lengkap di Indonesia | |
| address_tr | text | Alamat Lengkap di Turki | |
| whatsapp | text | No Whatsapp | E.164 |
| phone2 | text null | Nomor HP ke-2 | E.164 |
| email | text null | Email Anggota | Lowercase; contact for codes |
| tc_kimlik_hash | text unique null | Nomor TC KIMLIK | HMAC of 11 digits |
| tc_kimlik_last4 | text null | same | Display only |
| passport_hash | text unique null | Nomor passport | HMAC of normalized value |
| passport_last4 | text null | same | Display only |
| arrival_route | enum | Jalur kedatangan ke Turki | `mandiri_agen`, `mandiri_tanpa_agen`, `ytb`, `tdv`, `other_scholarship`, `studies_in_turkey`, `none` |
| kemlu_reported | bool null | Apakah Anda sudah melaporkan diri ke peduliwni... | yes / no / unknown |
| graduation_year | int null | Alumni: KELULUSAN | |
| current_job | text null | Alumni: PEKERJAAN SEKARANG | |
| left_reason | text null | n/a (new) | Moved city, dropped out, returned to Indonesia |
| needs_admin_link | bool | derived at import | True when no usable identifier or email |
| legacy_status | text null | Status | Original `Updated` / `Non Updated`, kept for reference |
| created_at, updated_at | timestamptz | | |

Raw passport and TC Kimlik numbers are **never** stored in Supabase.

**confirmations**: member_id, period, confirmed_at, via (`portal`, `admin`, `import`). Unique on (member_id, period). A member is "Updated" for a period when a row exists; this replaces the manual `Status` column.

**member_files**: id, member_id, kind (`student_card`, `payment_proof`, `diploma`), period, storage_path null, legacy_url null (existing Google Drive links), uploaded_at, archived_at, archive_url. Student card links from the workbook are imported as `legacy_url`.

**payment_methods**: id, label (for example "Indonesia Rupiah - Bank Mandiri"), currency, bank_name, account_number, account_holder, amount, instructions, active, sort_order. Replaces the single IBAN in v1.

**payments**: id, member_id, period, method_id, amount, currency, reference_code (unique, for example `IURAN2026-0042`), status (`unpaid`, `pending`, `verified`, `rejected`), proof_file_id null, submitted_at, verified_at, verified_by, note. Unique on (member_id, period).

**registrations**: id, email, payload jsonb (all form fields; identifiers stored only as hash and last 4), file ids, method_id null, status (`pending`, `approved`, `rejected`), duplicate_of null, reviewed_by, reviewed_at, note, created_at.

**pending_changes**: id, member_id, field, old_value jsonb, new_value jsonb, kind (`field`, `passport_update`, `lifecycle`), status (`pending`, `approved`, `rejected`), requested_at, reviewed_by, reviewed_at.

**change_log**: id, member_id, field, old_value, new_value, changed_by_type (`member`, `admin`, `system`), changed_by, changed_at. Insert-only. Identifier fields are logged as last 4 only.

**institutions**: id, name, aliases text[] (for example the three Uludağ spellings), active.

**otp_codes**: id, subject (member id or registration email), code_hash, expires_at, attempts, used_at.

**member_sessions**: id, member_id, token_hash, match_source (`passport`, `tc`, `link`), expires_at, created_at.

**personal_links**: id, member_id, token_hash, expires_at, used_at, created_by.

**access_requests**: id, name, contact, message, status (`open`, `resolved`), resolved_by, created_at.

**rate_limits**: key (`ip:...`, `num:...`, `email:...`), window_start, count.

**config**: key, value. Keys: `current_period`, `deadline`, `privacy_notice_version`, `student_card_required`.

**admin_users**: user_id (FK to auth.users), role (`admin`, `treasurer`), created_at.

**Views**
- `v_period_stats`: per arrival year (with a "2016 and earlier" bucket): active members, confirmed for the current period, not confirmed. Replaces the `Total` tab.
- `v_payment_stats`: counts per status and method for the current period.
- `v_unconfirmed`, `v_unpaid`: lists for reminders.

### 9.2 Field edit policy

**Every data column of a member's record is editable by that member.** The rule below only decides whether a change applies at once or waits for an admin. Admins can edit any record directly. Every change is written to `change_log`.

| Column | Workbook column | Member edit rule | Notes |
|---|---|---|---|
| full_name | Nama Lengkap | **Needs approval** | Identity |
| birth_date | Tanggal Kelahiran | **Needs approval** | Identity |
| email | Email Anggota | **Needs approval** | A change could redirect login codes to someone else |
| whatsapp | No Whatsapp | **Needs approval** | A change could redirect the admin's personal link |
| tc_kimlik_hash, tc_kimlik_last4 | Nomor TC KIMLIK | **Needs approval** | Member types the full number; the server hashes it and sets the last 4 |
| passport_hash, passport_last4 | Nomor passport | **Needs approval** | Same as TC Kimlik |
| lifecycle | tab it came from | **Needs approval** | Chosen as study status: still studying, graduated, or moved city / left; changes fee obligations |
| gender | Jenis Kelamin | Instant | |
| birth_city | Kota Kelahiran | Instant | |
| religion | Agama | Instant | Optional; can be cleared |
| arrival_year | Tahun Kedatangan ke Turki | Instant | Cohort statistics update from the new value |
| arrival_route | Jalur kedatangan ke Turki | Instant | |
| institution_id, institution_other | Institusi Pendidikan | Instant | Pick from the list, or type a name that is not on it |
| faculty | Fakultas | Instant | |
| department | Jurusan | Instant | |
| education_level | Apa jenjang pendidikan... | Instant | |
| blood_type | Golongan Darah Anggota | Instant | Optional; can be cleared |
| allergies | Alergi | Instant | Optional; can be cleared |
| address_id | Alamat Lengkap di Indonesia | Instant | |
| address_tr | Alamat Lengkap di Turki | Instant | |
| phone2 | Nomor HP ke-2 | Instant | Optional; can be cleared |
| kemlu_reported | PeduliWNI question | Instant | |
| graduation_year | Alumni: KELULUSAN | Instant | First entered with the graduation request, editable afterwards |
| current_job | Alumni: PEKERJAAN SEKARANG | Instant | |
| left_reason | n/a (new) | Instant | |

Student certificate, payment proof and diploma files are uploaded or replaced at any time; the admin can view them.

**Not typed by anyone in the portal**, because the system generates them: `id`, `member_no` (permanent, used in the reference code), `created_at`, `updated_at`, `needs_admin_link` (recalculated when email or identifiers change) and `legacy_status` (import history). The workbook's `No` and `Status` columns are replaced by `member_no` and the `confirmations` table.

### 9.3 Entity diagram

```mermaid
flowchart LR
    MEM["members"] -->|1 to many| CONF["confirmations"]
    MEM -->|1 to many| PAY["payments"]
    MEM -->|1 to many| FILES["member_files"]
    MEM -->|1 to many| PC["pending_changes"]
    MEM -->|1 to many| CL["change_log"]
    MEM -->|1 to many| SES["member_sessions"]
    MEM -->|1 to many| PL["personal_links"]
    INST["institutions"] -->|referenced by| MEM
    PM["payment_methods"] -->|used by| PAY
    PAY -->|proof| FILES
    REG["registrations"] -->|approved into| MEM
    ADM["admin_users"] -->|verifies| PAY
    ADM -->|reviews| PC
    ADM -->|reviews| REG
    ADM -->|creates| PL
    ADM -->|resolves| AR["access_requests"]
    CFG["config"] -.->|period, deadline| PAY
    MEM -.->|feeds| VS["v_period_stats"]
    CONF -.->|feeds| VS
```

## 10. Edge Functions (API)

All member endpoints are `POST`, return JSON, and accept only the site origin (CORS). Session token goes in the `Authorization` header.

| Function | Input | Output | Notes |
|---|---|---|---|
| `lookup` | number, captcha | lookup_id + masked email, or neutral reply | Limits per IP and per number hash |
| `send-code` | lookup_id | neutral reply | Max 3 sends per 15 min; refuses silently if no valid email |
| `verify-code` | lookup_id, code | session token, match_source | 5 attempts per code |
| `redeem-link` | link token | session token | Single use |
| `me` | session | own record (masked IDs), confirmation, current payment | Only the session's member |
| `save-changes` | session, changed fields | applied and pending lists | Server-side diff; accepts every column listed in section 9.2 (identifiers are hashed server-side) and rejects system columns; applies the instant or approval rule |
| `confirm` | session | ok | Creates the confirmation for the period |
| `update-passport` | session, new number | pending change | Prompted when match_source = tc |
| `lifecycle-request` | session, type, details | pending change | Graduated or left |
| `file-upload-url` | session, kind, type, size | signed upload URL | jpg, png, pdf; max 1 MB after client compression |
| `payment-info` | session | methods with amount, account, deadline, reference | |
| `submit-payment` | session, method_id, file id or none | status | Sets `pending` |
| `register-start` | email, captcha | neutral reply | Sends code |
| `register-verify` | email, code | registration session | |
| `register-upload-url` | registration session, kind, type, size | signed upload URL | |
| `register-submit` | registration session, form payload | neutral reply | Hashes identifiers; flags duplicates |
| `request-access` | name, contact, message, captcha | ok | Creates access request |
| `admin-issue-link` | admin JWT, member_id | link URL | |
| `admin-approve-registration` | admin JWT, registration_id | member id | Creates member, number, payment row, confirmation |
| `admin-period-rollover` | admin JWT, period, deadline | count created | |
| `admin-send-reminders` | admin JWT, filter | count sent | |
| `health` | none | ok | Used by keep-alive |

Simple admin reads and updates (verify a payment, approve a pending change) go through the Supabase client with admin RLS policies.

## 11. Security and privacy requirements

1. **Identifiers:** passport and TC Kimlik numbers are normalized and stored only as HMAC-SHA256 with a secret pepper. Display only the last 4 characters.
2. **Pepper backup:** stored in Supabase function secrets, GitHub Secrets (for import), and a password manager held by two board members. Losing it breaks all lookups.
3. **Neutral responses:** lookup, send-code, registration and access requests never reveal whether a number is registered beyond the masked-email screen. Accepted risk: that screen confirms a number exists; mitigated by captcha and rate limits.
4. **Rate limits:** lookup 10 per IP per hour and 5 per number per hour; code sends 3 per 15 minutes; 5 attempts per code; 30-minute lockout; registration 3 per IP per hour.
5. **Sessions:** random 32-byte tokens, stored hashed, 30 minutes, one member.
6. **Approval rules:** section 9.2.
7. **Database:** RLS everywhere; no `anon` access; service role key only in Edge Functions and GitHub Secrets.
8. **Files:** private bucket; type and size checked on the server (magic bytes, not just extension); signed URLs for upload and admin viewing.
9. **Admin:** MFA required; admin actions logged.
10. **Repository:** public repo with no secrets, no real data, and no real identifiers in tests or seed data.
11. **Special-category data:** the workbook holds **religion, blood type and allergies**, which are typically treated as sensitive (belief and health data) under data-protection laws. Recommendation: keep each field optional, explain its purpose on the form, show it only to admins, and drop any field the board cannot justify. Confirm which law applies (KVKK in Turkey, and possibly Indonesia's personal data protection law) and who the data controller is.
12. **Privacy notice** in Bahasa Indonesia on the first screen: what is stored, why, retention, contact; the version is stored in `config` and acceptance is logged.
13. **Retention (proposal, board to confirm):** OTP codes and sessions 7 days; rejected registrations 30 days; access requests 1 year; change log while active plus 2 years; payment proofs per the treasurer's accounting obligations.
14. **Legacy workbook:** restrict to the secretary and treasurer, remove link sharing, and stop using it after migration. It currently holds full ID numbers, so it is the largest exposure today.

## 12. Google Sheets, Drive and statistics

- **One-way only:** Supabase to Google. Nothing is read back.
- A Google Cloud service account is created; the Sheets and Drive APIs are enabled; the mirror workbook and the Drive folders are shared with the service account's email.
- **Mirror workbook** (a new file, not the legacy one). Tabs and their columns keep the **same Indonesian names and order as the legacy `DATABASE` tab**, so the board's habits and filters still work:
  - `DATABASE` (active members), `Alumni`, `BırakPindah Kota`: identifiers appear as last 4 only; mirrors never contain raw ID numbers.
  - `Payments` (new): reference code, method, amount, status, proof link for the treasurer.
  - `PendingChanges` (new): what awaits approval.
  - `Total`: filled from `v_period_stats`, same layout as today (TAHUN, UPDATED, NON UPDATED, TOTAL ANGGOTA).
  - `DIAGRAM`: the chart is built once in the template over `Total`; the sync overwrites cell values only and never recreates tabs, so the chart survives.
- **Nightly mirror** (02:00 Istanbul, 23:00 UTC) overwrites the tabs above.
- **Weekly backup:** `pg_dump` through the Supabase CLI, encrypted with `age`, uploaded to a Drive folder; keep the last 12.
- **File archive** (monthly): verified payment proofs and student certificates older than 60 days are copied to a Drive folder and removed from Supabase Storage. This keeps the free 1 GB sufficient: roughly 266 members x 2 files x 0.5 MB is about 270 MB per year.
- **Legacy file links:** existing Drive links stay valid for admins; they are not migrated.

```mermaid
flowchart TD
    subgraph Jobs["GitHub Actions cron"]
        J1["Nightly 02:00 Istanbul<br/>mirror-sheet"]
        J2["Weekly Sun 03:00<br/>backup"]
        J3["Every 3 days<br/>keep-alive"]
        J4["Monthly<br/>archive files"]
    end

    DB[("Supabase Postgres")]
    ST[("Supabase Storage")]
    EF["Edge Function health"]
    SA["Google service account"]
    SHEET["Mirror workbook<br/>DATABASE, Alumni, BırakPindah Kota,<br/>Payments, PendingChanges, Total, DIAGRAM"]
    DRIVE["Drive: backups folder"]
    ARCH["Drive: file archive"]

    J1 -->|read via service key| DB
    J1 --> SA --> SHEET
    J2 -->|pg_dump + age| DB
    J2 --> SA
    SA --> DRIVE
    J3 -->|ping| EF
    J4 -->|copy then purge| ST
    J4 --> SA
    SA --> ARCH
```

## 13. Migration and import

The importer is a local script. It reads the legacy workbook (a restricted copy) and never commits files or identifiers.

### 13.1 Steps

1. Freeze the workbook. Save a dated copy in a restricted Drive folder.
2. Export `DATABASE`, `Alumni`, `BırakPindah Kota` and `2026` to CSV on the treasurer's computer.
3. Run `scripts/import.ts` with the pepper in an environment variable. The importer maps columns **by header name**.
4. Apply the cleaning rules in section 5.2 (identifier normalization, E.164 phones, lowercase email, enum mapping, institution aliases).
5. Assign permanent `member_no` values; set `needs_admin_link` where there is no usable identifier or email.
6. **Reconcile populations**, writing every decision to `conflicts.csv` for the admin:
   - Person in `BırakPindah Kota` and in `DATABASE` (about 25 by passport): default `lifecycle = left`, the admin confirms each.
   - Person in `Alumni` and in `DATABASE` (about 7 by name): default `alumni`, the admin confirms each.
   - `2026` rows whose passport already exists (1 of 14): treated as a returning member, not a new registration.
   - Remaining `2026` rows: created as pending registrations (about 14), with their payment proof links if present.
7. Create the period's `confirmations`: the legacy `Status` is imported as `legacy_status`. Whether `Updated` counts as confirmed for the current period is decided at import time with a `--period` flag (open question 1).
8. Create `unpaid` payment rows for active members for the current period, with reference codes.
9. Print the report (counts below), have two admins review it, then delete the CSVs.

### 13.2 Expected report (from the audit)

| Item | Expected |
|---|---|
| Active members imported | about 266, minus those moved to left |
| Alumni imported | about 103, with 22 rows needing a column fix |
| Left or moved imported | 39 |
| Members with neither passport nor TC Kimlik | 19 (`needs_admin_link`) |
| Members without email | 14 |
| Email domain typos to review | 3 |
| WhatsApp numbers needing manual review | up to 47 (most normalize automatically) |
| Non-standard passports | 8 |
| Malformed TC Kimlik values | 3 |
| Population conflicts for admin decision | about 25 + 7 |
| Pending registrations from `2026` | about 14 |

```mermaid
flowchart TD
    A["Legacy workbook<br/>restricted copy"] --> B["Export CSVs locally<br/>DATABASE, Alumni,<br/>BırakPindah Kota, 2026"]
    B --> C["Map columns by header name"]
    C --> D["Clean and normalize<br/>IDs, phones, email, enums"]
    D --> E["Hash passport and TC<br/>keep last 4 only"]
    E --> F["Assign permanent member_no"]
    F --> G{"Same person in<br/>several tabs?"}
    G -- Yes --> H["Write conflicts.csv<br/>admin decides"]
    G -- No --> I["Insert members"]
    H --> I
    I --> J["2026 rows:<br/>new = pending registration<br/>existing = returning member"]
    J --> K["Create confirmations<br/>and unpaid payment rows"]
    K --> L["Print report<br/>two admins review"]
    L --> M["Delete CSVs<br/>archive legacy workbook"]
```

## 14. Repository structure

```
/
├─ web/                         static front end (Vite + React + TS)
│  ├─ src/
│  │  ├─ pages/                 Lookup, Verify, Review, Study, Payment, Done, Register, RequestAccess
│  │  ├─ admin/                 Login, Dashboard, Registrations, Payments, Changes, Lifecycle, Requests, Members, Settings
│  │  ├─ i18n/                  id.json, en.json
│  │  ├─ lib/api.ts             calls to Edge Functions
│  │  └─ lib/supabase.ts        admin-only client
│  └─ vite.config.ts            base path for GitHub Pages
├─ supabase/
│  ├─ migrations/               tables, enums, views, RLS policies, indexes
│  ├─ functions/                one folder per Edge Function
│  │  └─ _shared/               hashing, normalization, rate limit, session, email, file checks
│  ├─ seed.sql                  fake data for local development
│  └─ config.toml
├─ scripts/
│  ├─ import.ts                 one-time legacy import with cleaning and conflict report
│  ├─ mappings/                 institution aliases, enum mappings, email typo list
│  ├─ mirror-sheet.ts           Supabase to mirror workbook
│  ├─ archive-files.ts          Storage to Drive, then purge
│  └─ backup.sh                 pg_dump + encrypt + upload
├─ .github/workflows/
│  ├─ deploy-web.yml            build and publish to GitHub Pages
│  ├─ deploy-supabase.yml       migrations and functions on push to main
│  ├─ mirror-sheet.yml          nightly
│  ├─ archive-files.yml         monthly
│  ├─ backup.yml                weekly
│  └─ keep-alive.yml            every 3 days
├─ .env.example                 names of variables, no values
└─ README.md                    setup and handover guide
```

## 15. Environments, secrets, deployment

| Environment | Database | Front end | Purpose |
|---|---|---|---|
| Local | Supabase CLI (Docker) | `vite dev` | Development with fake seed data |
| Production | Supabase free project | GitHub Pages | Live |

Optional: a second free Supabase project as staging.

| Secret | Stored in |
|---|---|
| `ID_HASH_PEPPER` | Supabase function secrets, GitHub Secrets, password manager |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase (built in), GitHub Secrets |
| `EMAIL_API_KEY` | Supabase function secrets |
| `TURNSTILE_SECRET` | Supabase function secrets |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | GitHub Secrets |
| `BACKUP_AGE_PUBLIC_KEY` | GitHub Secrets (private key offline with the treasurer) |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `TURNSTILE_SITE_KEY` | Public; front-end build variables |

```mermaid
flowchart LR
    DEV["Developer laptop<br/>Supabase CLI in Docker"] -->|git push| MAIN["main branch"]
    MAIN --> W1["deploy-web.yml"]
    MAIN --> W2["deploy-supabase.yml"]
    W1 -->|vite build| PAGES["GitHub Pages"]
    W2 -->|db push| DB[("Supabase Postgres")]
    W2 -->|functions deploy| EF["Edge Functions"]
```

## 16. Complete system flowchart

```mermaid
flowchart TD
    START([Yearly cycle starts]) --> ROLL["Admin: period rollover<br/>fees, deadline, unpaid rows"]
    ROLL --> ANN["Announce link<br/>WhatsApp groups, email"]
    ANN --> VISIT["Visit GitHub Pages site"]

    VISIT --> WHO{"Existing or new?"}
    WHO -- New --> REGF["Register: email code,<br/>form, certificate, optional proof"]
    REGF --> REGQ["Registrations queue"]
    REGQ --> REGOK{"Approve?"}
    REGOK -- Yes --> MEMBER["Member created"]
    REGOK -- No --> REJR["Rejected, deleted after 30 days"]
    MEMBER --> PAYS

    WHO -- Existing --> LOOK["Lookup: passport or TC Kimlik + captcha"]
    LOOK --> FN1["lookup function<br/>HMAC, rate limit"]
    FN1 --> FOUND{"Found with valid email?"}
    FOUND -- No --> REQ["Access request"] --> ADMQ["Admin queue"] --> LINK["Personal link"] --> SESS
    FOUND -- Yes --> CODE["Code to email"] --> VER{"Code OK?"}
    VER -- No --> REQ
    VER -- Yes --> SESS["Session token"]

    SESS --> REVIEW["Review own data<br/>missing fields highlighted"]
    REVIEW --> CHG{"Changes?"}
    CHG -- No --> CONF["Confirmation for period"]
    CHG -- Yes --> SAVE["Save diff"]
    SAVE --> SENS{"Needs approval?"}
    SENS -- No --> APPLY["Apply and log"]
    SENS -- Yes --> PEND["Pending change"] --> ADMQ2["Admin approves or rejects"] --> APPLY
    APPLY --> CONF

    CONF --> STUDY{"Study status"}
    STUDY -- Graduated or left --> LIFE["Lifecycle request"] --> LIFEQ["Admin approves:<br/>alumni or left"]
    STUDY -- Still studying --> PAYS["Payment screen<br/>method, account, reference"]
    PAYS --> BANK["Member transfers"]
    BANK --> PROOF["Upload proof or Sudah bayar"]
    PROOF --> PSTAT["Payment = Pending"]
    PSTAT --> TREAS["Treasurer checks bank statement"]
    TREAS --> VOK{"Matches reference?"}
    VOK -- Yes --> VERIFIED["Payment = Verified"]
    VOK -- No --> REJ["Rejected, email member"] --> PAYS

    VERIFIED --> SYNC["Nightly mirror to Google Sheet"]
    APPLY --> SYNC
    LIFEQ --> SYNC
    SYNC --> REPORT["Board reports:<br/>Total tab and chart from view"]
    DBK["Weekly encrypted backup to Drive"] --> REPORT
    REPORT --> REMIND{"Unpaid or unconfirmed<br/>near deadline?"}
    REMIND -- Yes --> RMAIL["Reminder emails"] --> VISIT
    REMIND -- No --> END([Cycle complete])
```

## 17. Delivery phases

| Phase | Scope | Exit criteria |
|---|---|---|
| 0. Decisions | Answer the open questions in section 20; choose email sender; freeze the legacy workbook | Decisions recorded in the README |
| 1. Foundation | Supabase project, migrations, RLS, views, repo, CI deploys | Tables exist; anon access denied in tests |
| 2. Import | Cleaning rules, aliases, conflict report, dry run on a copy | Report reviewed; all populations reconciled; raw IDs absent from Supabase |
| 3. Identity | `lookup`, `send-code`, `verify-code`, `redeem-link`, rate limits, Turnstile | Tested with real inboxes (Gmail); lockouts work |
| 4. Returning member | Review, diff save, approval rules, passport update, missing-field prompts, confirm | Every column in section 9.2 can be edited; only changed fields updated; log is correct; Bahasa Indonesia copy reviewed |
| 5. Registration and lifecycle | New-member flow, duplicate flag, graduation and leaving requests | A test registration is approved end to end |
| 6. Payments and files | Methods, reference codes, uploads with compression, status | Proof lands in the private bucket; status `pending` |
| 7. Admin | Login with MFA, all queues, dashboard from views, links, rollover, reminders | Full cycle by an admin without SQL |
| 8. Google | Mirror workbook, chart, backup, archive, keep-alive | Sheet refreshes nightly; backup restores locally |
| 9. Pilot and launch | 10 members including some of the 19 admin-link cases; fix; privacy notice; README | Pilot members finish unaided |

## 18. Success metrics

Baseline from the workbook: 219 of 266 active members (82%) flagged Updated, with three conflicting totals.

- 90% of active members confirmed before the deadline.
- 100% of statistics come from the database view; zero hand-typed totals.
- 90% of payments match a reference code on the bank statement.
- Fewer than 10% of members need the access-request fallback in year one, and fewer than 5% in year two (about 7% start without any usable identifier).
- Zero cases of a member seeing another member's data.

## 19. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Supabase free project pauses after a week idle | Keep-alive job every 3 days |
| No automatic backups on free tier | Weekly encrypted `pg_dump` to Drive; restore tested in phase 8 |
| About 7% of members have no usable identifier; 14 have no email | Personal links via WhatsApp; collect missing IDs and email during this cycle |
| Code emails to Gmail land in spam or exceed free daily send limits | Verified sender domain (SPF/DKIM); stagger the announcement; check the provider's daily cap before launch |
| Members renew passports and have no TC Kimlik yet | Missing-field prompts; admin fallback |
| Overlap between DATABASE, left and alumni creates duplicates | Conflict report with an admin decision per case |
| Storage grows from yearly certificates and proofs | Client-side compression; monthly archive to Drive and purge |
| Pepper lost | Stored in three places; two board members hold it |
| Religion, blood type and allergies are sensitive | Optional fields, admin-only, purpose stated, board reviews necessity |
| Raw IDs remain in the legacy workbook | Restrict access now; delete or encrypt after migration |
| Handover to a non-technical successor | README, all jobs automated, admin UI covers yearly tasks |
| Free-tier rules change | Review Supabase, GitHub and email provider plans before each cycle |

## 20. Open questions

1. What period does the legacy `Status = Updated` refer to? Default: import it as `legacy_status` only, and let the admin choose with `--period` whether to treat it as confirmed for the current period.
2. How long is one "period" (calendar year, academic year, board term)? The `Total` tab calls it "1 PERIODE". What are the start and end dates?
3. Do alumni and members who left pay the yearly contribution? Do alumni need yearly updates? (v1 assumes no.)
4. Which payment methods exist besides "Indonesia Rupiah - Bank Mandiri" (for example a Turkish lira account)? What is the amount for each? Where is payment history before 2026 kept? Should unique amount suffixes be used for matching when the bank transfer carries no note?
5. Do admins need the full passport and TC Kimlik numbers (for consulate, YTB or university lists)? Default is hash plus last 4; alternative is field-level encryption with an audited admin "reveal".
6. Which of religion, blood type and allergies are really needed, and for what purpose?
7. Is the student certificate required every year or only at registration?
8. Which law applies and who is the data controller (KVKK, Indonesian law, or both)?
9. Does the organization own a domain for sending email, and which provider will be used?
10. Who are the admins, and who holds the pepper and backup key?
11. For the 19 members with no usable identifier and the 25 left/duplicate cases: who decides, and by when?
12. Should the 2017 to 2025 cohort tabs be kept as a read-only archive, or discarded after the import is verified?
