-- PPI Bursa portal: admin RPCs, import, views, grants, RLS, storage

-- =====================================================================
-- admin RPCs (authenticated + admin_users + MFA)
-- =====================================================================
create function public.admin_whoami() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'is_admin_user', exists (select 1 from public.admin_users where user_id = auth.uid()),
    'aal', coalesce(auth.jwt() ->> 'aal', ''),
    'display_name', (select display_name from public.admin_users where user_id = auth.uid()),
    'role', (select role from public.admin_users where user_id = auth.uid()))
$$;

create function public.admin_member(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return private.member_json(p_id);
end $$;

create function public.admin_update_member(p_id uuid, p_changes jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare changed text[];
begin
  perform private.require_admin();
  changed := private.apply_changes(p_id, coalesce(p_changes, '{}'), 'admin', auth.uid());
  return jsonb_build_object('changed', to_jsonb(changed), 'member', private.member_json(p_id));
end $$;

create function public.admin_create_member(p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare mid uuid;
begin
  perform private.require_admin();
  if coalesce(trim(p_data ->> 'full_name'), '') = '' then raise exception 'name_required' using errcode = 'P0001'; end if;
  insert into public.members (full_name) values (trim(p_data ->> 'full_name')) returning id into mid;
  perform private.apply_changes(mid, p_data - 'full_name', 'admin', auth.uid());
  update public.members set needs_admin_link = (passport_hash is null and tc_kimlik_hash is null) where id = mid;
  insert into public.change_log (member_id, field, new_value, changed_by_type, changed_by) values (mid, 'created', 'admin', 'admin', auth.uid());
  return private.member_json(mid);
end $$;

create function public.admin_set_confirmed(p_id uuid, p_confirmed boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_confirmed then
    insert into public.confirmations (member_id, period, via) values (p_id, private.cfg('current_period'), 'admin') on conflict do nothing;
  else
    delete from public.confirmations where member_id = p_id and period = private.cfg('current_period');
  end if;
end $$;

create function public.admin_approve_registration(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.registrations; mid uuid; per text := private.cfg('current_period'); pay public.payments; proof uuid; d jsonb;
begin
  perform private.require_admin();
  select * into r from public.registrations where id = p_id for update;
  if r.id is null or r.status <> 'pending' then raise exception 'not_pending' using errcode = 'P0001'; end if;
  if exists (select 1 from public.members where (r.passport_hash is not null and passport_hash = r.passport_hash)
                                           or (r.tc_kimlik_hash is not null and tc_kimlik_hash = r.tc_kimlik_hash)) then
    raise exception 'identifier_taken' using errcode = 'P0001';
  end if;
  d := r.payload;
  insert into public.members (full_name, passport_hash, passport_last4, tc_kimlik_hash, tc_kimlik_last4)
  values (trim(d ->> 'full_name'), r.passport_hash, d ->> 'passport_last4', r.tc_kimlik_hash, d ->> 'tc_kimlik_last4')
  returning id into mid;
  perform private.apply_changes(mid, (d - 'full_name' - 'passport_last4' - 'tc_kimlik_last4' - 'method_id' - 'pay_now'), 'system', auth.uid());
  update public.member_files set member_id = mid, period = coalesce(period, per) where registration_id = r.id;
  insert into public.confirmations (member_id, period, via) values (mid, per, 'admin') on conflict do nothing;
  pay := private.ensure_payment(mid, per);
  select id into proof from public.member_files where member_id = mid and kind = 'payment_proof' order by uploaded_at desc limit 1;
  if proof is not null then
    update public.payments set status = 'pending', proof_file_id = proof, submitted_at = r.created_at,
      method_id = coalesce(r.method_id, method_id) where id = pay.id;
  end if;
  update public.registrations set status = 'approved', member_id = mid, reviewed_by = auth.uid(), reviewed_at = now() where id = r.id;
  update public.admin_notifications set resolved_at = now(), resolved_by = auth.uid() where registration_id = r.id and resolved_at is null;
  insert into public.change_log (member_id, field, new_value, changed_by_type, changed_by) values (mid, 'created', 'registration', 'admin', auth.uid());
  return private.member_json(mid);
end $$;

create function public.admin_reject_registration(p_id uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.registrations set status = 'rejected', note = p_note, reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_id and status = 'pending';
  update public.admin_notifications set resolved_at = now(), resolved_by = auth.uid() where registration_id = p_id and resolved_at is null;
end $$;

create function public.admin_review_payment(p_id uuid, p_status public.pay_status, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_status not in ('verified', 'rejected', 'unpaid', 'pending') then raise exception 'invalid_status'; end if;
  update public.payments set status = p_status, note = nullif(trim(coalesce(p_note, '')), ''),
    verified_at = case when p_status = 'verified' then now() else null end,
    verified_by = case when p_status = 'verified' then auth.uid() else null end
  where id = p_id;
  update public.admin_notifications set resolved_at = now(), resolved_by = auth.uid() where payment_id = p_id and resolved_at is null;
end $$;

create function public.admin_issue_link(p_member uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare tok text := private.new_token(); exp timestamptz := now() + interval '7 days';
begin
  perform private.require_admin();
  update public.personal_links set expires_at = now() where member_id = p_member and used_at is null and expires_at > now();
  insert into public.personal_links (member_id, token_hash, expires_at, created_by) values (p_member, private.sha(tok), exp, auth.uid());
  return jsonb_build_object('token', tok, 'expires_at', exp);
end $$;

create function public.admin_rollover(p_period text, p_opened date, p_deadline date) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  perform private.require_admin();
  if coalesce(trim(p_period), '') = '' then raise exception 'period_required'; end if;
  update public.config set value = trim(p_period) where key = 'current_period';
  update public.config set value = p_opened::text where key = 'period_opened';
  update public.config set value = p_deadline::text where key = 'deadline';
  for r in select id from public.members where lifecycle = 'active' loop
    perform private.ensure_payment(r.id, trim(p_period));
    n := n + 1;
  end loop;
  return n;
end $$;

-- service-role only: used by scripts/import.ts
create function public.import_member(p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare mid uuid; per text := private.cfg('current_period');
begin
  if coalesce(trim(p_data ->> 'full_name'), '') = '' then raise exception 'name_required'; end if;
  insert into public.members (full_name, lifecycle, legacy_status)
  values (trim(p_data ->> 'full_name'), coalesce(nullif(p_data ->> 'lifecycle', ''), 'active')::public.lifecycle, p_data ->> 'legacy_status')
  returning id into mid;
  perform private.apply_changes(mid, p_data - 'full_name' - 'lifecycle' - 'legacy_status' - 'confirmed' - 'student_card_url', 'system', null);
  update public.members set needs_admin_link = (passport_hash is null and tc_kimlik_hash is null) or (email is null and whatsapp is null)
   where id = mid;
  if coalesce((p_data ->> 'confirmed')::boolean, false) then
    insert into public.confirmations (member_id, period, via) values (mid, per, 'import') on conflict do nothing;
  end if;
  if nullif(p_data ->> 'student_card_url', '') is not null then
    insert into public.member_files (member_id, kind, legacy_url) values (mid, 'student_card', p_data ->> 'student_card_url');
  end if;
  if (select lifecycle from public.members where id = mid) = 'active' then perform private.ensure_payment(mid, per); end if;
  return jsonb_build_object('id', mid, 'member_no', (select member_no from public.members where id = mid));
end $$;

-- =====================================================================
-- views (security_invoker: admins read through RLS)
-- =====================================================================
create view public.v_cohort_stats with (security_invoker = true) as
select case when m.arrival_year is null then 'unknown'
            when m.arrival_year <= 2016 then '<=2016'
            else m.arrival_year::text end as cohort,
       count(*)::int as total,
       count(c.member_id)::int as confirmed
from public.members m
left join public.confirmations c on c.member_id = m.id and c.period = (select value from public.config where key = 'current_period')
where m.lifecycle = 'active'
group by 1;

create view public.v_payment_stats with (security_invoker = true) as
select p.status, count(*)::int as n, coalesce(sum(p.amount), 0) as amount
from public.payments p
join public.members m on m.id = p.member_id and m.lifecycle = 'active'
where p.period = (select value from public.config where key = 'current_period')
group by p.status;

create view public.v_members with (security_invoker = true) as
select m.id, m.member_no, m.lifecycle, m.full_name, m.email, m.whatsapp, m.arrival_year, m.gender,
       m.institution_id, coalesce(i.name, m.institution_other) as institution, m.faculty, m.department, m.education_level,
       m.passport_last4, m.tc_kimlik_last4, m.needs_admin_link, m.updated_at,
       c.confirmed_at, p.status as pay_status, p.reference_code, p.id as payment_id
from public.members m
left join public.institutions i on i.id = m.institution_id
left join public.confirmations c on c.member_id = m.id and c.period = (select value from public.config where key = 'current_period')
left join public.payments p on p.member_id = m.id and p.period = (select value from public.config where key = 'current_period');

-- =====================================================================
-- grants
-- =====================================================================
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

grant execute on function public.portal_lookup(text), public.portal_report(uuid, text, text, text), public.portal_me(text),
  public.portal_save(text, jsonb), public.portal_confirm(text), public.portal_study(text, text, jsonb),
  public.portal_submit_payment(text, uuid, uuid), public.portal_open_link(text), public.portal_end(text),
  public.portal_options(), public.portal_register(jsonb, uuid)
  to anon, authenticated;

grant execute on function public.is_admin(), public.admin_whoami(), public.admin_member(uuid), public.admin_update_member(uuid, jsonb),
  public.admin_create_member(jsonb), public.admin_set_confirmed(uuid, boolean), public.admin_approve_registration(uuid),
  public.admin_reject_registration(uuid, text), public.admin_review_payment(uuid, public.pay_status, text),
  public.admin_issue_link(uuid), public.admin_rollover(text, date, date)
  to authenticated;

grant execute on function public.import_member(jsonb) to service_role;
-- service-role wrappers used by the `files` edge function
create function public.svc_session_member(p_token text) returns uuid
language sql security definer set search_path = '' as $$ select private.session_member(p_token) $$;
create function public.svc_rate_ok(p_key text, p_max int, p_seconds int) returns boolean
language sql security definer set search_path = '' as $$ select private.hit(p_key, p_max, make_interval(secs => p_seconds)) $$;
revoke execute on function public.svc_session_member(text), public.svc_rate_ok(text, int, int) from public, anon, authenticated;
grant execute on function public.svc_session_member(text), public.svc_rate_ok(text, int, int) to service_role;

-- =====================================================================
-- row level security: deny by default, admins (aal2) read/write
-- =====================================================================
alter table public.institutions enable row level security;
alter table public.payment_methods enable row level security;
alter table public.config enable row level security;
alter table public.admin_users enable row level security;
alter table public.members enable row level security;
alter table public.confirmations enable row level security;
alter table public.member_files enable row level security;
alter table public.payments enable row level security;
alter table public.registrations enable row level security;
alter table public.change_log enable row level security;
alter table public.member_sessions enable row level security;
alter table public.personal_links enable row level security;
alter table public.admin_notifications enable row level security;
alter table public.rate_limits enable row level security;

create policy admin_all on public.institutions for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.payment_methods for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.config for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_read on public.members for select to authenticated using (public.is_admin());
create policy admin_delete on public.members for delete to authenticated using (public.is_admin());
create policy admin_all on public.confirmations for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.member_files for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_read on public.payments for select to authenticated using (public.is_admin());
create policy admin_all on public.registrations for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_read on public.change_log for select to authenticated using (public.is_admin());
create policy admin_read on public.personal_links for select to authenticated using (public.is_admin());
create policy admin_all on public.admin_notifications for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy self_read on public.admin_users for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- =====================================================================
-- storage: private bucket, admins can read and delete; uploads go through the `files` edge function
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('files', 'files', false, 2097152, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do nothing;

create policy files_admin_read on storage.objects for select to authenticated using (bucket_id = 'files' and public.is_admin());
create policy files_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'files' and public.is_admin());
