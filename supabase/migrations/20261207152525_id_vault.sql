-- Full passport and TC Kimlik numbers for the board's Excel export.
--
-- Until now only an HMAC fingerprint and the last 4 characters were kept. The board needs the full
-- numbers in its "DATABASE PUSAT" workbook, so they are now also kept in private.id_vault:
--   * keyed by the same fingerprint, in the private schema: no API role can read the table;
--   * readable only through public.admin_export_ids(), which requires an admin with MFA and is logged;
--   * filled automatically whenever a member or registration gets a number (portal, admin edit, import);
--   * numbers that existed before this migration are filled once from the old workbook (admin_fill_ids).
-- Lookups (portal_lookup) never store anything: a number is kept only when a member or registration
-- row actually takes its fingerprint in the same transaction.

create table private.id_vault (
  hash text primary key,
  raw text not null,
  stored_at timestamptz not null default now()
);

create table private.id_access_log (
  id bigint generated always as identity primary key,
  admin_id uuid,
  action text not null check (action in ('export', 'fill')),
  rows int not null,
  at timestamptz not null default now()
);

-- hash_id remembers raw -> hash for the rest of the transaction (one transaction-local setting),
-- so the triggers below can keep the number if, and only if, a row takes the fingerprint.
create or replace function private.hash_id(raw text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare n text := private.norm_id(raw); h text;
begin
  if n = '' then return null; end if;
  h := encode(extensions.hmac(n, (select value from private.secrets where key = 'id_hash_pepper'), 'sha256'), 'hex');
  perform set_config('ppi.raw_ids',
    (coalesce(nullif(current_setting('ppi.raw_ids', true), ''), '{}')::jsonb || jsonb_build_object(h, n))::text, true);
  return h;
end $$;

create function private.keep_raw_ids() returns trigger
language plpgsql security definer set search_path = '' as $$
declare seen jsonb := coalesce(nullif(current_setting('ppi.raw_ids', true), ''), '{}')::jsonb; h text; old_h text;
begin
  foreach h in array array[new.passport_hash, new.tc_kimlik_hash] loop
    if h is not null and seen ? h then
      insert into private.id_vault (hash, raw) values (h, seen ->> h)
      on conflict (hash) do update set raw = excluded.raw, stored_at = now();
    end if;
  end loop;
  -- a replaced or cleared number is forgotten once nothing refers to it any more
  if tg_op = 'UPDATE' then
    foreach old_h in array array[old.passport_hash, old.tc_kimlik_hash] loop
      if old_h is not null and old_h is distinct from new.passport_hash and old_h is distinct from new.tc_kimlik_hash
         and not exists (select 1 from public.members where passport_hash = old_h or tc_kimlik_hash = old_h)
         and not exists (select 1 from public.registrations where passport_hash = old_h or tc_kimlik_hash = old_h) then
        delete from private.id_vault where hash = old_h;
      end if;
    end loop;
  end if;
  return null;
end $$;

create trigger members_keep_raw_ids after insert or update of passport_hash, tc_kimlik_hash on public.members
for each row execute function private.keep_raw_ids();
create trigger registrations_keep_raw_ids after insert or update of passport_hash, tc_kimlik_hash on public.registrations
for each row execute function private.keep_raw_ids();

-- Admin: full numbers of every member, for the Excel export.
create function public.admin_export_ids() returns table (member_id uuid, passport text, tc_kimlik text)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  insert into private.id_access_log (admin_id, action, rows) values (auth.uid(), 'export', (select count(*) from public.members));
  return query
    select m.id, vp.raw, vt.raw
      from public.members m
      left join private.id_vault vp on vp.hash = m.passport_hash
      left join private.id_vault vt on vt.hash = m.tc_kimlik_hash;
end $$;

-- Admin, one-off: numbers read from the old workbook. Only numbers whose fingerprint already belongs to
-- a member or registration are kept; anything else is ignored, so this cannot add or change anyone.
create function public.admin_fill_ids(p_values text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text; n text; h text; filled int := 0; known int := 0; unmatched int := 0;
begin
  perform private.require_admin();
  if coalesce(array_length(p_values, 1), 0) > 10000 then raise exception 'too_many' using errcode = 'P0001'; end if;
  foreach v in array coalesce(p_values, '{}') loop
    n := private.norm_id(v);
    if n !~ '^[0-9]{11}$' and n !~ '^[A-Z0-9]{6,9}$' then continue; end if;
    h := encode(extensions.hmac(n, (select value from private.secrets where key = 'id_hash_pepper'), 'sha256'), 'hex');
    if not exists (select 1 from public.members where passport_hash = h or tc_kimlik_hash = h)
       and not exists (select 1 from public.registrations where passport_hash = h or tc_kimlik_hash = h) then
      unmatched := unmatched + 1; continue;
    end if;
    insert into private.id_vault (hash, raw) values (h, n) on conflict (hash) do nothing;
    if found then filled := filled + 1; else known := known + 1; end if;
  end loop;
  insert into private.id_access_log (admin_id, action, rows) values (auth.uid(), 'fill', filled);
  return jsonb_build_object('filled', filled, 'already', known, 'unmatched', unmatched,
    'missing', (select count(*) from public.members m
                 where (m.passport_hash is not null and not exists (select 1 from private.id_vault where hash = m.passport_hash))
                    or (m.tc_kimlik_hash is not null and not exists (select 1 from private.id_vault where hash = m.tc_kimlik_hash))));
end $$;

revoke execute on function private.keep_raw_ids(), public.admin_export_ids(), public.admin_fill_ids(text[]) from public, anon, authenticated;
grant execute on function public.admin_export_ids(), public.admin_fill_ids(text[]) to authenticated;
