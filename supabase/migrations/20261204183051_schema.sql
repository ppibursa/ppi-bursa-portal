-- PPI Bursa portal: schema (PRD v2 + decisions of 4 Dec 2026)
-- Changes from the PRD:
--   * no email codes: a passport / TC Kimlik match opens the member's own record
--   * every member field is editable by the member and applied immediately (logged in change_log)
--   * when a number is not found, admins get a notification (admin_notifications)

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------- enums ----------
create type public.lifecycle      as enum ('active', 'alumni', 'left');
create type public.gender         as enum ('male', 'female');
create type public.edu_level      as enum ('language_prep', 'high_school', 'd3', 's1', 's2', 's3', 'other');
create type public.arrival_route  as enum ('mandiri_agen', 'mandiri_tanpa_agen', 'ytb', 'tdv', 'other_scholarship', 'studies_in_turkey', 'none');
create type public.blood_type     as enum ('A', 'B', 'AB', 'O', 'unknown');
create type public.pay_status     as enum ('unpaid', 'pending', 'verified', 'rejected');
create type public.file_kind      as enum ('student_card', 'payment_proof', 'diploma');
create type public.reg_status     as enum ('pending', 'approved', 'rejected');
create type public.notif_kind     as enum ('lookup_miss', 'registration', 'payment', 'lifecycle', 'identifier_change', 'data_change');

-- ---------- secrets (private schema: never exposed through the API) ----------
create table private.secrets (key text primary key, value text not null);
insert into private.secrets (key, value) values ('id_hash_pepper', encode(extensions.gen_random_bytes(32), 'hex'));

-- ---------- reference tables ----------
create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  aliases text[] not null default '{}',
  active boolean not null default true,
  sort_order int not null default 0
);

create table public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  currency text not null default 'IDR',
  bank_name text not null default '',
  account_number text not null default '',
  account_holder text not null default '',
  amount numeric(12, 2),
  instructions text not null default '',
  active boolean not null default true,
  sort_order int not null default 0
);

create table public.config (key text primary key, value text not null);

create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'admin' check (role in ('admin', 'treasurer')),
  display_name text not null default '',
  created_at timestamptz not null default now()
);

-- ---------- members ----------
create sequence public.member_no_seq start 1;

create table public.members (
  id uuid primary key default gen_random_uuid(),
  member_no int not null unique default nextval('public.member_no_seq'),
  lifecycle public.lifecycle not null default 'active',
  full_name text not null,
  gender public.gender,
  birth_city text,
  birth_date date,
  religion text,
  arrival_year int,
  institution_id uuid references public.institutions (id),
  institution_other text,
  faculty text,
  department text,
  education_level public.edu_level,
  blood_type public.blood_type,
  allergies text,
  address_id text,
  address_tr text,
  whatsapp text,
  phone2 text,
  email text,
  tc_kimlik_hash text unique,
  tc_kimlik_last4 text,
  passport_hash text unique,
  passport_last4 text,
  arrival_route public.arrival_route,
  kemlu_reported text check (kemlu_reported in ('yes', 'no', 'unknown')),
  graduation_year int,
  current_job text,
  left_reason text,
  left_city text,
  needs_admin_link boolean not null default false,
  legacy_status text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index members_lifecycle_idx on public.members (lifecycle);
create index members_arrival_idx on public.members (arrival_year);

create table public.confirmations (
  member_id uuid not null references public.members (id) on delete cascade,
  period text not null,
  confirmed_at timestamptz not null default now(),
  via text not null check (via in ('portal', 'admin', 'import')),
  primary key (member_id, period)
);

create table public.member_files (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references public.members (id) on delete cascade,
  registration_id uuid,
  kind public.file_kind not null,
  period text,
  storage_path text,
  legacy_url text,
  mime text,
  size_bytes int,
  uploaded_at timestamptz not null default now(),
  archived_at timestamptz,
  archive_url text
);
create index member_files_member_idx on public.member_files (member_id);
create index member_files_reg_idx on public.member_files (registration_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  period text not null,
  method_id uuid references public.payment_methods (id),
  amount numeric(12, 2),
  currency text,
  reference_code text not null unique,
  status public.pay_status not null default 'unpaid',
  proof_file_id uuid references public.member_files (id) on delete set null,
  submitted_at timestamptz,
  verified_at timestamptz,
  verified_by uuid references auth.users (id),
  note text,
  unique (member_id, period)
);
create index payments_status_idx on public.payments (period, status);

create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  payload jsonb not null,
  passport_hash text,
  tc_kimlik_hash text,
  method_id uuid references public.payment_methods (id),
  draft_id uuid,
  status public.reg_status not null default 'pending',
  duplicate_of uuid references public.members (id) on delete set null,
  member_id uuid references public.members (id) on delete set null,
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  note text,
  created_at timestamptz not null default now()
);
alter table public.member_files add constraint member_files_reg_fk foreign key (registration_id) references public.registrations (id) on delete cascade;

create table public.change_log (
  id bigint generated always as identity primary key,
  member_id uuid references public.members (id) on delete cascade,
  field text not null,
  old_value text,
  new_value text,
  changed_by_type text not null check (changed_by_type in ('member', 'admin', 'system')),
  changed_by uuid,
  changed_at timestamptz not null default now()
);
create index change_log_member_idx on public.change_log (member_id, changed_at desc);

create table public.member_sessions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  token_hash text not null unique,
  match_source text not null check (match_source in ('passport', 'tc', 'link')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table public.personal_links (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  kind public.notif_kind not null,
  member_id uuid references public.members (id) on delete cascade,
  registration_id uuid references public.registrations (id) on delete cascade,
  payment_id uuid references public.payments (id) on delete cascade,
  title text not null,
  data jsonb not null default '{}',
  dedupe_key text,
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);
create index admin_notifications_open_idx on public.admin_notifications (created_at desc) where resolved_at is null;

create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  count int not null
);

-- ---------- defaults ----------
insert into public.config (key, value) values
  ('current_period', '2026'),
  ('period_opened', '2026-11-01'),
  ('deadline', '2027-01-15'),
  ('privacy_notice_version', '1'),
  ('student_card_required', 'false'),
  ('contact_whatsapp', '');

insert into public.institutions (name, aliases, sort_order) values
  ('Bursa Uludağ Üniversitesi', array['Uludağ Üniversitesi', 'Uludağ University', 'Bursa Uludağ Üniversitesi', 'Uludag University', 'Uludag Universitesi'], 1),
  ('Bursa Teknik Üniversitesi', array['Bursa Teknik Üniversitesi', 'Bursa Technical University', 'BTÜ'], 2),
  ('Bursa İmam Hatip Lisesi', array['Imam Hatip', 'İmam Hatip Lisesi'], 3);

insert into public.payment_methods (label, currency, bank_name, sort_order)
values ('Indonesia Rupiah · Bank Mandiri', 'IDR', 'Bank Mandiri', 1);

-- ---------- timestamps ----------
create function private.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger members_touch before update on public.members for each row execute function private.touch_updated_at();
