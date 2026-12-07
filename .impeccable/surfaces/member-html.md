---
version: 1
slug: "member-html"
primary_target: "member.html"
related_targets: ["admin.html"]
---

# Surface: PPI Bursa portal prototype (member.html, admin.html)

Scope: the production web app (web/), originally a clickable static prototype of the member data check and yearly contribution portal (prd (2).md). Mode: **Operate**. Member side is mobile-first (WhatsApp link on a phone); admin side is desktop-first.

Audience/job: returning members confirm or correct their record and pay the iuran in under 3 minutes; new applicants register; board admins verify payments, approve registrations, changes and lifecycle moves, and read computed cohort stats.

Constraints: Bahasa Indonesia default, English toggle; Turkish characters; synthetic data only; identifiers shown as last 4 only; no JS frameworks.

## Direction contract

THESIS: The yearly check-in is one transit line. Each step is a station (Masuk, Kode, Data, Status, Bayar, Selesai) and the member always sees where they are. This replaces the category's numbered stepper on white cards.

OWN-WORLD (revised 5 Dec 2026 at the user's request: less metro map, keep the step-by-step guidance): one family of dark reds. Wine #4B0F1B for the header, primary actions and done/verified; #611525 and #7E1D30 for secondary; crimson #B3122B marks the current step and focus; rose #D46A7E marks pending; no green, amber or blue anywhere, so states differ by lightness plus icon and label. Steps are numbered modules (a segmented progress bar on phones, a list of numbered step tiles beside the form from 860px), not a line with stations. Record groups sit in numbered cards. Corners 3-14px, 2px icon stroke, Overpass plus Overpass Mono only for IDs, codes, phone numbers and counts. Every screen ends with a 'Langkah berikutnya' module.

STORY: The member enters their number, gets a code, and sees only their own record with missing fields flagged amber. They confirm or edit, choose a study status, then pay with a reference code shown at sign scale. Admins read cohort lines and clear their queues.

FIRST VIEWPORT: Phone. A navy band shows "PPI Bursa" and an amber PERIODE 2026 chip, with a subline naming the station. A vertical route rail at the left (52px) holds 6 stations, the current one ringed amber. Beside it: an 28px H1, a one-line lede, and grouped hairline rows. A sticky bottom bar carries the primary action. Admin: a navy side rail of queues with counts, and a dashboard whose cohort chart is drawn as route lines.

FORM: Jalur, transit wayfinding (grounded list position 6 of 7, assigned by roll). seed:40ab17770c538a01. Raises: centre-rail state marks, datamatics tabular mono, Saville reference code as headline, labanotation proportional durations.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
