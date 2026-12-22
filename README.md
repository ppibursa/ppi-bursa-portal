# PPI Bursa · Portal Cek Data & Iuran

Members of PPI Bursa (Perhimpunan Pelajar Indonesia di Bursa) open the portal once a year, enter their passport or TC Kimlik number, check and correct their own record, set their study status and pay the yearly contribution with a personal reference code. The board works in an admin area: notifications, registrations, payments, members, period rollover, reminders and settings.

Spec: [`prd (2).md`](prd%20(2).md). Decisions made on 4 December 2026 change the PRD in three places (see [Decisions](#decisions-that-override-the-prd)).

| Part | Where | What |
|---|---|---|
| Web app (members + admin) | [`web/`](web) | Vite + React + TypeScript, hash routing, Bahasa Indonesia / English |
| Database | [`supabase/migrations/`](supabase/migrations) | Tables, RLS, member and admin RPCs, views, storage bucket |
| Upload function | [`supabase/functions/files/`](supabase/functions/files/index.ts) | Signed uploads into the private bucket, magic-byte check |
| Scripts | [`scripts/`](scripts) | One-time import, Google Sheet mirror, Drive backup and archive |
| Scheduled jobs | [`.github/workflows/`](.github/workflows) | Deploy, nightly mirror, weekly backup, monthly archive, keep-alive |

Supabase project: **ppi-bursa-portal** (`vpgvwwtqmotjbzfwksho`, Frankfurt, free plan), organization "Sanyo".

## Status (5 December 2026)

- **Data imported.** From `DATABASE PUSAT (1).xlsx` and `Update Database PPI Bursa 2026 (Responses) (1).xlsx`:
  - **391 people:** 250 active, 102 alumni, 39 moved/left.
  - **276 can sign in** with a passport or TC Kimlik.
  - **44 checked for 2026:** everyone who filled in the 2026 form. Their newer answers replaced the old values, and the old values are kept in `change_log`.
  - **30 verified payments:** 16 Mandiri, 14 Ziraat.
  - The old `Status = Updated` is kept as `legacy_status` only.
- **Review files.** `import-review/` holds the import report, `conflicts.csv` (people found in two tabs) and `import-issues.csv` (values that could not be cleaned). It is git-ignored because it contains names.
  - People in both DATABASE and BırakPindah Kota were imported as *moved*.
  - People in both DATABASE and Alumni were imported as *alumni*.
  - 22 shifted Alumni rows were realigned. Values that couldn't be placed are in each member's board notes.
- **"Who has checked".** The `member_activity` table logs every open, confirm, save, study-status change, payment and form submission. The `v_check_status` view gives one row per member. In the admin area: **Status cek**.
- **Import function.** The temporary `import-once` edge function was disabled right after the import (it returns 410). You can delete it in the dashboard.

---

## Decisions that override the PRD

1. **No email codes.** A member's passport or TC Kimlik number opens their own record directly (session of 30 minutes, sliding). Sections 7.1 steps 2–4, `otp_codes`, `send-code` and `verify-code` are dropped.
   - **Risk the board accepted:** anyone who knows or guesses a member's passport or TC Kimlik number can open and change that member's record. Mitigations in place: rate limits (15 lookups per IP and 8 per number per hour), every change is logged in `change_log`, and changes to name, birth date, email, WhatsApp, passport or TC Kimlik create an admin notification so a hijack is visible. If this turns out to be abused, adding a second check (for example birth date) is a small change in `portal_lookup`.
2. **Not found → the admins are notified.** When a number matches nobody, an `admin_notifications` row is created automatically (last 4 characters only). The member can add their name and WhatsApp; the board fixes the record or sends a personal link from **Notifikasi → Tangani**.
3. **Every field is editable by the member and applied immediately.** There is no approval queue (`pending_changes` is dropped). Study status (graduated / moved) also applies immediately and notifies the board. Admins can edit everything as well, including lifecycle and identifiers.

Also: the palette is PPI Bursa maroon and red; every screen ends with a short "what happens next" line and buttons that say exactly what they do; reminders are sent from the board's own email (BCC list) or WhatsApp, since no email provider is configured.

---

## First admin (do this once)

1. Supabase dashboard → **Authentication → Users → Add user**: enter the secretary's email and a strong password (tick *Auto confirm*).
2. Supabase dashboard → **SQL editor**, run (replace the email and name):
   ```sql
   insert into public.admin_users (user_id, role, display_name)
   select id, 'admin', 'Nama Sekretaris' from auth.users where email = 'sekretaris@example.com';
   ```
   Use `'treasurer'` as role for the treasurer.
3. Open the portal at `#/admin` and sign in with that email and password. There is no authenticator code (removed 7 Dec 2026 at the board's request), so keep admin passwords long and private.
4. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up". Members never sign in, so only admins need accounts.
5. **Settings** in the admin area: fill in the bank account, account holder and fee for "Indonesia Rupiah · Bank Mandiri", and the secretary's WhatsApp.

---

## Run locally

```powershell
cd web
copy .env.example .env.local   # then fill in the project URL and the publishable (anon) key
npm install
npm run dev                    # http://localhost:5173  ·  admin: http://localhost:5173/#/admin
```

`web/.env.local` in this folder already points at the cloud project. The publishable key is public by design; the **service role key must never go into `web/`**.

---

## Import the legacy workbook (already done on 5 Dec 2026; for re-imports only)

Follow PRD section 13. In short:

1. Make a restricted copy of `DATABASE_PUSAT_1.xlsx`. Export the tabs **DATABASE**, **Alumni**, **BırakPindah Kota** and **2026** to CSV.
2. Get the service role key: Supabase dashboard → **Project Settings → API Keys** (secret key). Keep it on your own machine only.
3. Dry run (changes nothing; writes `import-report.txt`, `conflicts.csv`, `import-issues.csv`):
   ```powershell
   cd scripts
   npm install
   $env:SUPABASE_URL = "https://vpgvwwtqmotjbzfwksho.supabase.co"
   $env:SUPABASE_SERVICE_ROLE_KEY = "<secret key>"
   node import.ts --database DATABASE.csv --alumni Alumni.csv --left Pindah.csv --form2026 2026.csv
   ```
4. Two admins review the report and `conflicts.csv` (people in both DATABASE and BırakPindah Kota default to *left*; people in both DATABASE and Alumni default to *alumni*; 2026 rows whose passport already exists count as returning members).
5. Run again with `--apply`. Add `--legacy-updated-confirms` only if the board decides the old "Updated" status counts as confirmed for the current period (PRD open question 1).
6. Delete the CSVs and the report files. Restrict or archive the legacy workbook: it still holds full ID numbers.

Columns are matched **by header name**, never by position. Cleaning rules (phones to E.164, email typos, education level, arrival route, institution aliases, Turkish/Indonesian name casing) are in [`scripts/mappings/rules.ts`](scripts/mappings/rules.ts).

---

## Deploy

**Web (GitHub Pages).** This folder is a git repository with everything committed. `web/.env.production` holds the public URL and publishable key, so no build variables are needed.
1. On github.com create an **empty public** repository, e.g. `ppi-bursa-portal` (GitHub Pages is free only for public repos; nothing secret is in it).
2. In this folder:
   ```powershell
   git remote add origin https://github.com/<akun-anda>/ppi-bursa-portal.git
   git push -u origin main
   ```
3. On GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**. The `Deploy web to GitHub Pages` workflow publishes the site (re-run it once from the **Actions** tab if it ran before Pages was enabled).
4. Students open `https://<akun-anda>.github.io/ppi-bursa-portal/`. Admin: add `#/admin` to that address.

The mirror, backup, archive and Supabase-deploy workflows skip themselves until their variables exist, so they won't fail while unconfigured.

**Database and functions.** Already applied to the cloud project. For later changes, add a migration file and push; `deploy-supabase.yml` runs `supabase db push` and redeploys `files`. It needs `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD` secrets and a `SUPABASE_PROJECT_REF` variable (`vpgvwwtqmotjbzfwksho`).

**Scheduled jobs**

| Workflow | When | Needs |
|---|---|---|
| `mirror-sheet.yml` | nightly 02:00 Istanbul | secrets `SUPABASE_SERVICE_ROLE_KEY`, `GOOGLE_SERVICE_ACCOUNT_JSON`; variable `MIRROR_SHEET_ID` |
| `backup.yml` | Sunday 03:00 Istanbul | secrets `SUPABASE_DB_URL`, `BACKUP_AGE_PUBLIC_KEY`, `GOOGLE_SERVICE_ACCOUNT_JSON`; variable `DRIVE_BACKUP_FOLDER_ID` |
| `archive-files.yml` | 1st of each month | as mirror, plus variable `DRIVE_ARCHIVE_FOLDER_ID` |
| `keep-alive.yml` | every 3 days | variables `SUPABASE_URL`, `SUPABASE_ANON_KEY` |

Google setup: create a Google Cloud service account, enable the Sheets and Drive APIs, download its JSON key into the `GOOGLE_SERVICE_ACCOUNT_JSON` secret, and share the mirror sheet and both Drive folders with the service account's email. The mirror sheet needs tabs named `DATABASE`, `Alumni`, `BırakPindah Kota`, `Payments` and `Total`; build the `DIAGRAM` chart once over `Total` and it survives every refresh.

Backups are encrypted with [age](https://age-encryption.org). Generate a key pair (`age-keygen -o ppi-backup.key`), put the public key in `BACKUP_AGE_PUBLIC_KEY`, and keep the private key offline with the treasurer.

---

## Secrets and who holds them

| Secret | Stored in | Notes |
|---|---|---|
| ID hash pepper | Database, `private.secrets` (not exposed by the API) | Losing it breaks every lookup. Copy it to a password manager held by two board members: SQL editor → `select value from private.secrets where key = 'id_hash_pepper';` |
| Service role key | Supabase, GitHub Secrets, the importer's machine | Bypasses RLS. Never in `web/`. |
| Publishable key + URL | `web/.env.local`, GitHub variables | Public. |
| Google service account JSON | GitHub Secrets | |
| age private key | Offline, treasurer | Only needed to restore a backup. |

---

## How it fits together

- **Members never sign in.** The browser calls security-definer functions (`portal_lookup`, `portal_me`, `portal_save`, `portal_study`, `portal_submit_payment`, `portal_register`, `portal_report`) with a random session token. Each function only ever touches the session's own member.
- **Passport and TC Kimlik numbers** are matched by an HMAC-SHA256 with a secret pepper, and members only ever see the last 4 characters. The full numbers are kept in a private table for the board: any signed-in admin sees them on **Anggota** and in the Excel/CSV export, and every read is logged.
- **Admins** sign in with Supabase Auth (email + password, no TOTP since 7 Dec 2026) and read through RLS (`is_admin()` = listed in `admin_users`).
- **Files** go into the private `files` bucket through the `files` edge function (signed upload URL, then a magic-byte check that deletes anything that isn't a real PDF/JPG/PNG). Admins view them through 10-minute signed URLs.
- **Statistics** come from the views `v_cohort_stats`, `v_payment_stats` and `v_members`. Nothing is typed by hand.

## Yearly cycle (for the next board)

1. **Settings:** check the bank account and fee.
2. **Period rollover:** type the new period, the opening date and the deadline, then confirm. Every active member gets an *Unpaid* row with code `IURAN<period>-<member no.>`.
3. Announce the portal link in the cohort WhatsApp groups.
4. Each week: clear **Notifications** (numbers not found → fix or send a personal link), **Registrations** and **Payments** (tick the three checks, then Verify).
5. Before the deadline: **Reminders** → copy the BCC list or message people on WhatsApp.
