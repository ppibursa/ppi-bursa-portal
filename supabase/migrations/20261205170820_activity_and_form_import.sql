-- Activity log ("who has checked"), form-2026 import, second payment method.

-- confirmations can now come from the 2026 Google Form
alter table public.confirmations drop constraint confirmations_via_check;
alter table public.confirmations add constraint confirmations_via_check check (via in ('portal', 'admin', 'import', 'form'));

-- one row per thing a member (or the import) did
create table public.member_activity (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members (id) on delete cascade,
  action text not null check (action in ('opened', 'link_opened', 'confirmed', 'saved', 'study', 'payment_submitted', 'imported', 'form_submitted')),
  source text not null default 'portal' check (source in ('portal', 'form', 'import', 'admin')),
  detail jsonb not null default '{}',
  period text,
  created_at timestamptz not null default now()
);
create index member_activity_member_idx on public.member_activity (member_id, created_at desc);
create index member_activity_time_idx on public.member_activity (created_at desc);
alter table public.member_activity enable row level security;
create policy admin_read on public.member_activity for select to authenticated using (public.is_admin());

create function private.log(p_member uuid, p_action text, p_source text, p_detail jsonb, p_at timestamptz default now())
returns void language sql security definer set search_path = '' as $$
  insert into public.member_activity (member_id, action, source, detail, period, created_at)
  values (p_member, p_action, p_source, coalesce(p_detail, '{}'), private.cfg('current_period'), coalesce(p_at, now()))
$$;

-- one row per member: has this member checked their data this period, how, when, and what they did
create view public.v_check_status with (security_invoker = true) as
select m.id, m.member_no, m.full_name, m.lifecycle, m.arrival_year, m.email, m.whatsapp, m.needs_admin_link,
       c.confirmed_at, c.via as confirmed_via,
       p.status as pay_status, p.reference_code,
       a.last_activity_at, a.last_opened_at, a.opens, a.saves, a.form_submissions
from public.members m
left join public.confirmations c on c.member_id = m.id and c.period = (select value from public.config where key = 'current_period')
left join public.payments p on p.member_id = m.id and p.period = (select value from public.config where key = 'current_period')
left join lateral (
  select max(created_at) as last_activity_at,
         max(created_at) filter (where action in ('opened', 'link_opened')) as last_opened_at,
         count(*) filter (where action in ('opened', 'link_opened'))::int as opens,
         count(*) filter (where action = 'saved')::int as saves,
         count(*) filter (where action = 'form_submitted')::int as form_submissions
  from public.member_activity x where x.member_id = m.id
) a on true;

-- ---- log from the member RPCs ----
create or replace function public.portal_lookup(p_number text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare n text := private.norm_id(p_number); h text; mid uuid; src text; tok text; nid uuid;
begin
  if length(n) < 6 or length(n) > 20 then return jsonb_build_object('status', 'invalid'); end if;
  if not private.hit('lookup:ip:' || private.client_ip(), 15, interval '1 hour') then
    return jsonb_build_object('status', 'rate_limited');
  end if;
  h := private.hash_id(n);
  if not private.hit('lookup:num:' || h, 8, interval '1 hour') then
    return jsonb_build_object('status', 'rate_limited');
  end if;
  select id into mid from public.members where passport_hash = h; src := 'passport';
  if mid is null then select id into mid from public.members where tc_kimlik_hash = h; src := 'tc'; end if;
  if mid is null then
    nid := private.notify('lookup_miss', 'Nomor tidak ditemukan', null, null, null,
      jsonb_build_object('last4', right(n, 4), 'looks_like', case when n ~ '^[0-9]{11}$' then 'tc' else 'passport' end,
                         'first_seen', now()), 'miss:' || h);
    return jsonb_build_object('status', 'not_found', 'report_id', nid);
  end if;
  tok := private.new_token();
  insert into public.member_sessions (member_id, token_hash, match_source, expires_at)
  values (mid, private.sha(tok), src, now() + interval '30 minutes');
  perform private.log(mid, 'opened', 'portal', jsonb_build_object('via', src));
  return jsonb_build_object('status', 'found', 'token', tok, 'match_source', src);
end $$;

create or replace function public.portal_open_link(p_link text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.personal_links; tok text;
begin
  if not private.hit('link:ip:' || private.client_ip(), 20, interval '1 hour') then return jsonb_build_object('status', 'rate_limited'); end if;
  update public.personal_links set used_at = now()
   where token_hash = private.sha(p_link) and used_at is null and expires_at > now()
  returning * into l;
  if l.id is null then return jsonb_build_object('status', 'invalid'); end if;
  tok := private.new_token();
  insert into public.member_sessions (member_id, token_hash, match_source, expires_at)
  values (l.member_id, private.sha(tok), 'link', now() + interval '30 minutes');
  perform private.log(l.member_id, 'link_opened', 'portal', '{}');
  return jsonb_build_object('status', 'found', 'token', tok, 'match_source', 'link');
end $$;

create or replace function public.portal_save(p_token text, p_changes jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare mid uuid := private.session_member(p_token); changed text[];
begin
  changed := private.apply_changes(mid, coalesce(p_changes, '{}'), 'member', null);
  insert into public.confirmations (member_id, period, via) values (mid, private.cfg('current_period'), 'portal')
  on conflict do nothing;
  perform private.log(mid, case when array_length(changed, 1) > 0 then 'saved' else 'confirmed' end, 'portal', jsonb_build_object('fields', to_jsonb(changed)));
  return jsonb_build_object('changed', to_jsonb(changed), 'me', public.portal_me(p_token));
end $$;

create or replace function public.portal_confirm(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare mid uuid := private.session_member(p_token);
begin
  insert into public.confirmations (member_id, period, via) values (mid, private.cfg('current_period'), 'portal')
  on conflict do nothing;
  perform private.log(mid, 'confirmed', 'portal', '{}');
  return jsonb_build_object('status', 'ok');
end $$;

create or replace function public.portal_study(p_token text, p_status text, p_details jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare mid uuid := private.session_member(p_token); old public.lifecycle; nm text;
begin
  select lifecycle, full_name into old, nm from public.members where id = mid;
  if p_status = 'still' then
    if old <> 'active' then
      update public.members set lifecycle = 'active' where id = mid;
      insert into public.change_log (member_id, field, old_value, new_value, changed_by_type) values (mid, 'lifecycle', old::text, 'active', 'member');
    end if;
  elsif p_status = 'grad' then
    update public.members set lifecycle = 'alumni',
      graduation_year = nullif(p_details ->> 'graduation_year', '')::int,
      current_job = nullif(trim(coalesce(p_details ->> 'current_job', '')), '')
    where id = mid;
    insert into public.change_log (member_id, field, old_value, new_value, changed_by_type) values (mid, 'lifecycle', old::text, 'alumni', 'member');
    perform private.notify('lifecycle', nm || ' melaporkan sudah lulus', mid, null, null, coalesce(p_details, '{}'), null);
  elsif p_status = 'left' then
    update public.members set lifecycle = 'left',
      left_city = nullif(trim(coalesce(p_details ->> 'left_city', '')), ''),
      left_reason = nullif(trim(coalesce(p_details ->> 'left_reason', '')), '')
    where id = mid;
    insert into public.change_log (member_id, field, old_value, new_value, changed_by_type) values (mid, 'lifecycle', old::text, 'left', 'member');
    perform private.notify('lifecycle', nm || ' melaporkan pindah dari Bursa', mid, null, null, coalesce(p_details, '{}'), null);
  else
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;
  perform private.log(mid, 'study', 'portal', jsonb_build_object('status', p_status));
  return jsonb_build_object('status', 'ok');
end $$;

create or replace function public.portal_submit_payment(p_token text, p_method uuid, p_file uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare mid uuid := private.session_member(p_token); per text := private.cfg('current_period'); p public.payments; meth public.payment_methods; nm text;
begin
  select * into meth from public.payment_methods where id = p_method and active;
  if meth.id is null then raise exception 'invalid_method' using errcode = 'P0001'; end if;
  if p_file is not null and not exists (select 1 from public.member_files where id = p_file and member_id = mid) then
    raise exception 'invalid_file' using errcode = 'P0001';
  end if;
  p := private.ensure_payment(mid, per);
  if p.status = 'verified' then return jsonb_build_object('status', 'already_verified'); end if;
  update public.payments set status = 'pending', method_id = meth.id, amount = meth.amount, currency = meth.currency,
    proof_file_id = coalesce(p_file, proof_file_id), submitted_at = now(), note = null
  where id = p.id;
  select full_name into nm from public.members where id = mid;
  perform private.notify('payment', 'Pembayaran baru: ' || p.reference_code, mid, null, p.id,
    jsonb_build_object('name', nm, 'has_proof', p_file is not null), 'pay:' || p.id);
  perform private.log(mid, 'payment_submitted', 'portal', jsonb_build_object('method', meth.label, 'has_proof', p_file is not null));
  return jsonb_build_object('status', 'pending', 'reference_code', p.reference_code);
end $$;

-- ---- import: legacy members also get an 'imported' activity and may carry a diploma link ----
create or replace function public.import_member(p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare mid uuid; per text := private.cfg('current_period');
begin
  if coalesce(trim(p_data ->> 'full_name'), '') = '' then raise exception 'name_required'; end if;
  insert into public.members (full_name, lifecycle, legacy_status)
  values (trim(p_data ->> 'full_name'), coalesce(nullif(p_data ->> 'lifecycle', ''), 'active')::public.lifecycle, p_data ->> 'legacy_status')
  returning id into mid;
  perform private.apply_changes(mid, p_data - 'full_name' - 'lifecycle' - 'legacy_status' - 'confirmed' - 'student_card_url' - 'diploma_url', 'system', null);
  update public.members set needs_admin_link = (passport_hash is null and tc_kimlik_hash is null) or (email is null and whatsapp is null)
   where id = mid;
  if coalesce((p_data ->> 'confirmed')::boolean, false) then
    insert into public.confirmations (member_id, period, via) values (mid, per, 'import') on conflict do nothing;
  end if;
  if nullif(p_data ->> 'student_card_url', '') is not null then
    insert into public.member_files (member_id, kind, legacy_url) values (mid, 'student_card', p_data ->> 'student_card_url');
  end if;
  if nullif(p_data ->> 'diploma_url', '') is not null then
    insert into public.member_files (member_id, kind, legacy_url) values (mid, 'diploma', p_data ->> 'diploma_url');
  end if;
  if (select lifecycle from public.members where id = mid) = 'active' then perform private.ensure_payment(mid, per); end if;
  perform private.log(mid, 'imported', 'import', jsonb_build_object('legacy_status', p_data ->> 'legacy_status', 'lifecycle', p_data ->> 'lifecycle'));
  return jsonb_build_object('id', mid, 'member_no', (select member_no from public.members where id = mid));
end $$;

-- One 2026 Google Form response. Finds the member by passport, then TC Kimlik; creates them if new.
-- The form answers are newer, so they overwrite the record; the member counts as checked for the
-- current period at the form's timestamp; an uploaded transfer proof counts as a verified payment.
create function public.import_form_response(p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  pp text := private.norm_id(p_data ->> 'passport'); tc text := private.norm_id(p_data ->> 'tc_kimlik');
  ph text; th text; mid uuid; created boolean := false; per text := private.cfg('current_period');
  at timestamptz := coalesce(nullif(p_data ->> 'timestamp', '')::timestamptz, now());
  pay public.payments; meth uuid; proof uuid; card uuid; fields jsonb;
begin
  if coalesce(trim(p_data ->> 'full_name'), '') = '' then raise exception 'name_required'; end if;
  ph := case when pp ~ '^[A-Z0-9]{6,9}$' then private.hash_id(pp) end;
  th := case when tc ~ '^[0-9]{11}$' then private.hash_id(tc) end;
  if ph is not null then select id into mid from public.members where passport_hash = ph; end if;
  if mid is null and th is not null then select id into mid from public.members where tc_kimlik_hash = th; end if;
  if mid is null then
    insert into public.members (full_name) values (trim(p_data ->> 'full_name')) returning id into mid;
    created := true;
  end if;

  fields := p_data - 'passport' - 'tc_kimlik' - 'timestamp' - 'proof_url' - 'method_label' - 'student_card_url' - 'legacy_status' - 'confirmed' - 'lifecycle';
  perform private.apply_changes(mid, fields, 'system', null);
  -- identifiers one by one: a number already owned by someone else is skipped, not fatal
  begin
    if ph is not null then perform private.apply_changes(mid, jsonb_build_object('passport', pp), 'system', null); end if;
  exception when others then perform private.log(mid, 'form_submitted', 'form', jsonb_build_object('warning', 'passport_taken'), at); end;
  begin
    if th is not null then perform private.apply_changes(mid, jsonb_build_object('tc_kimlik', tc), 'system', null); end if;
  exception when others then perform private.log(mid, 'form_submitted', 'form', jsonb_build_object('warning', 'tc_taken'), at); end;

  update public.members set lifecycle = 'active',
         needs_admin_link = (passport_hash is null and tc_kimlik_hash is null)
   where id = mid;

  insert into public.confirmations (member_id, period, confirmed_at, via) values (mid, per, at, 'form')
  on conflict (member_id, period) do update set confirmed_at = greatest(public.confirmations.confirmed_at, excluded.confirmed_at), via = 'form';

  if nullif(p_data ->> 'student_card_url', '') is not null then
    insert into public.member_files (member_id, kind, period, legacy_url, uploaded_at) values (mid, 'student_card', per, p_data ->> 'student_card_url', at)
    returning id into card;
  end if;

  pay := private.ensure_payment(mid, per);
  if nullif(p_data ->> 'proof_url', '') is not null then
    select id into meth from public.payment_methods
     where (p_data ->> 'method_label') ilike '%ziraat%' and label ilike '%ziraat%'
        or (p_data ->> 'method_label') ilike '%mandiri%' and label ilike '%mandiri%'
     order by sort_order limit 1;
    insert into public.member_files (member_id, kind, period, legacy_url, uploaded_at) values (mid, 'payment_proof', per, p_data ->> 'proof_url', at)
    returning id into proof;
    update public.payments set status = 'verified', method_id = coalesce(meth, method_id),
      currency = coalesce((select currency from public.payment_methods where id = meth), currency),
      proof_file_id = proof, submitted_at = at, verified_at = now(), note = 'Diverifikasi dari formulir 2026'
    where id = pay.id;
  end if;

  perform private.log(mid, 'form_submitted', 'form', jsonb_build_object('created', created, 'has_proof', proof is not null), at);
  return jsonb_build_object('id', mid, 'created', created, 'member_no', (select member_no from public.members where id = mid));
end $$;
revoke execute on function public.import_form_response(jsonb) from public, anon, authenticated;
grant execute on function public.import_form_response(jsonb) to service_role;
revoke execute on function public.import_member(jsonb) from public, anon, authenticated;
grant execute on function public.import_member(jsonb) to service_role;
revoke execute on function private.log(uuid, text, text, jsonb, timestamptz) from public, anon, authenticated;

-- ---- payment methods and period ----
update public.payment_methods set label = 'Indonesia Rupiah · Bank Mandiri' where label ilike '%mandiri%';
insert into public.payment_methods (label, currency, bank_name, sort_order)
select 'Turkish Lira · Ziraat Bankası', 'TRY', 'Ziraat Bankası', 2
where not exists (select 1 from public.payment_methods where label ilike '%ziraat%');
update public.config set value = '2026-05-01' where key = 'period_opened';
