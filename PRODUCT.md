# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Vite + React + TypeScript (web/), hash routing, static build for GitHub Pages. Supabase Postgres with RLS, security-definer RPCs for members, one Edge Function (`files`) for uploads, Supabase Auth (email + password) for admins. Cloud project `ppi-bursa-portal` (Frankfurt).

## Users

- **Returning members:** Indonesian students in Bursa, Türkiye (about 266 active, mostly at Uludağ University and Bursa Technical University). Once a year they open a link shared in WhatsApp groups, usually on a phone, to confirm their data and pay the yearly contribution (iuran). They should not need a Google account.
- **New applicants:** newly arrived students who register, upload an Öğrenci Belgesi (student certificate), and optionally attach payment proof.
- **Board admins:** the secretary, treasurer, and board members of PPI Bursa. They verify payments against a bank statement, approve registrations and sensitive changes, and report cohort statistics. Usually on a laptop.

## Product Purpose

Replaces a hand-maintained Google Sheets workbook and Google Form. A member identifies with a passport or TC Kimlik number, proves it with a 6-digit email code, reviews their stored record, changes only what changed, and pays with a unique reference code. Success: 90% of active members confirmed before the deadline, statistics computed rather than typed, and no member ever seeing another member's data.

## Positioning

A once-a-year check-in for a small diaspora student association. It shows a member their own record, edits only the fields that changed, and computes the yearly "Updated / Non Updated" status per period, which a generic form cannot do.

## Operating Context

- Announced through WhatsApp groups and email. Members arrive from a link on mobile.
- The personal-link fallback goes by WhatsApp for about 19 members who have no usable identifier.
- The treasurer matches reference codes (for example `IURAN2026-0042`) against a Bank Mandiri statement.
- The board keeps a read-only mirror in Google Sheets (tabs `DATABASE`, `Alumni`, `BırakPindah Kota`, `Total`, `DIAGRAM`).

## Capabilities and Constraints

- Language: Bahasa Indonesia first, English optional. Turkish characters (ğ, ı, İ, ş, ü, ö, ç) must render and compare correctly.
- Identifiers are matched by hash; members see only the last 4 characters. Admins see the full numbers (Anggota table and export); every read is logged.
- Decided 4 Dec 2026: every field is editable by the member and applied immediately (no approval queue); changes to name, birth date, email, WhatsApp, passport and TC Kimlik notify the admins.
- Decided 4 Dec 2026: no email codes. A passport or TC Kimlik number opens the member's own record directly. When a number is not found, the admins get a notification instead.
- Decided 4 Dec 2026: every screen ends with a clear instruction line, and buttons say exactly what they do.
- Lifecycle: active, alumni, left (moved city).
- Special-category data (religion, blood type, allergies) is optional and visible only to admins.
- Undecided: period length, fee amounts, additional payment methods, whether the certificate is required yearly, email sender domain.

## Brand Commitments

Official name: **PPI Bursa** (Perhimpunan Pelajar Indonesia, Bursa). Palette is red and maroon (user's decision, 4 Dec 2026). No logo asset exists; the route-bullet mark in the app is a placeholder.

## Evidence on Hand

- `prd (2).md`: audit counts (266 active, 103 alumni, 39 left, 219 Updated / 47 Non Updated) and the full flow specification.
- No real member data is in the repository. Real data arrives only through `scripts/import.ts` on a trusted machine.

## Product Principles

1. Show the member only their own record, and nothing before verification.
2. Make confirming take less than 3 minutes: "Semua data benar" is the default path, and editing is the exception.
3. Compute statistics; never type them.
4. Every change is visible: what was applied, what waits for approval, and who decided.
5. Handover-friendly: a non-technical successor on the board can run the yearly cycle.

## Accessibility & Inclusion

Mobile-first for members on modest Android phones and variable connections. Indonesian copy written plainly for students for whom Indonesian is the first language.
