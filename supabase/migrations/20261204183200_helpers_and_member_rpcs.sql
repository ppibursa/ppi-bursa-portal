-- PPI Bursa portal: helpers and member-facing RPCs

-- PPI Bursa portal: helpers, member RPCs, admin RPCs, RLS, views, storage

-- =====================================================================
-- helpers (private schema)
-- =====================================================================
create function private.cfg(k text) returns text
language sql stable security definer set search_path = '' as $$
  select value from public.config where key = k
$$;

create function private.norm_id(raw text) returns text
language sql immutable set search_path = '' as $$
  select upper(regexp_replace(coalesce(raw, ''), '[^0-9A-Za-z]', '', 'g'))
$$;

create function private.hash_id(raw text) returns text
language sql stable security definer set search_path = '' as $$
  select case when private.norm_id(raw) = '' then null else
    encode(extensions.hmac(private.norm_id(raw), (select value from private.secrets where key = 'id_hash_pepper'), 'sha256'), 'hex') end
$$;

create function private.sha(t text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(coalesce(t, ''), 'sha256'), 'hex')
$$;

create function private.new_token() returns text
language sql volatile set search_path = '' as $$
  select encode(extensions.gen_random_bytes(32), 'hex')
$$;

create function private.client_ip() returns text
language plpgsql stable set search_path = '' as $$
declare h json;
begin
  begin h := current_setting('request.headers', true)::json; exception when others then h := null; end;
  return coalesce(h ->> 'cf-connecting-ip', nullif(trim(split_part(coalesce(h ->> 'x-forwarded-for', ''), ',', 1)), ''), h ->> 'x-real-ip', 'unknown');
end $$;

create function private.hit(p_key text, p_max int, p_window interval) returns boolean
language plpgsql security definer set search_path = '' as $$
declare c int;
begin
  insert into public.rate_limits as rl (key, window_start, count) values (p_key, now(), 1)
  on conflict (key) do update set
    window_start = case when rl.window_start < now() - p_window then now() else rl.window_start end,
    count        = case when rl.window_start < now() - p_window then 1 else rl.count + 1 end
  returning count into c;
  return c <= p_max;
end $$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid())
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
$$;

create function private.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
end $$;

create function private.session_member(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare m uuid;
begin
  update public.member_sessions set expires_at = now() + interval '30 minutes'
   where token_hash = private.sha(p_token) and expires_at > now()
  returning member_id into m;
  if m is null then raise exception 'session_expired' using errcode = 'P0001'; end if;
  return m;
end $$;

create function private.notify(p_kind public.notif_kind, p_title text, p_member uuid, p_reg uuid, p_payment uuid, p_data jsonb, p_dedupe text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare nid uuid;
begin
  if p_dedupe is not null then
    update public.admin_notifications
       set data = data || p_data || jsonb_build_object('repeat', coalesce((data ->> 'repeat')::int, 1) + 1, 'last_seen', now())
     where dedupe_key = p_dedupe and resolved_at is null
    returning id into nid;
    if nid is not null then return nid; end if;
  end if;
  insert into public.admin_notifications (kind, title, member_id, registration_id, payment_id, data, dedupe_key)
  values (p_kind, p_title, p_member, p_reg, p_payment, coalesce(p_data, '{}'), p_dedupe)
  returning id into nid;
  return nid;
end $$;

create function private.ensure_payment(p_member uuid, p_period text) returns public.payments
language plpgsql security definer set search_path = '' as $$
declare p public.payments; mno int; meth public.payment_methods;
begin
  select * into p from public.payments where member_id = p_member and period = p_period;
  if found then return p; end if;
  select member_no into mno from public.members where id = p_member;
  select * into meth from public.payment_methods where active order by sort_order limit 1;
  insert into public.payments (member_id, period, method_id, amount, currency, reference_code)
  values (p_member, p_period, meth.id, meth.amount, meth.currency, 'IURAN' || p_period || '-' || lpad(mno::text, 4, '0'))
  on conflict (member_id, period) do nothing;
  select * into p from public.payments where member_id = p_member and period = p_period;
  return p;
end $$;

create function private.member_json(p_member uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'member_no', m.member_no, 'lifecycle', m.lifecycle,
    'full_name', m.full_name, 'gender', m.gender, 'birth_city', m.birth_city, 'birth_date', m.birth_date,
    'religion', m.religion, 'arrival_year', m.arrival_year, 'institution_id', m.institution_id,
    'institution_name', i.name, 'institution_other', m.institution_other, 'faculty', m.faculty,
    'department', m.department, 'education_level', m.education_level, 'blood_type', m.blood_type,
    'allergies', m.allergies, 'address_id', m.address_id, 'address_tr', m.address_tr,
    'whatsapp', m.whatsapp, 'phone2', m.phone2, 'email', m.email,
    'passport_last4', m.passport_last4, 'tc_kimlik_last4', m.tc_kimlik_last4,
    'arrival_route', m.arrival_route, 'kemlu_reported', m.kemlu_reported,
    'graduation_year', m.graduation_year, 'current_job', m.current_job,
    'left_reason', m.left_reason, 'left_city', m.left_city,
    'needs_admin_link', m.needs_admin_link, 'legacy_status', m.legacy_status, 'notes', m.notes,
    'updated_at', m.updated_at)
  from public.members m left join public.institutions i on i.id = m.institution_id
  where m.id = p_member
$$;

-- Applies a set of field changes to one member. Every field is editable.
-- Identifiers arrive raw (passport, tc_kimlik) and are stored as hash + last 4.
-- Returns the list of fields that actually changed.
create function private.apply_changes(p_member uuid, p_changes jsonb, p_actor_type text, p_actor uuid)
returns text[] language plpgsql security definer set search_path = '' as $$
declare
  cols jsonb := '{
    "full_name":"text","gender":"public.gender","birth_city":"text","birth_date":"date","religion":"text",
    "arrival_year":"int","institution_id":"uuid","institution_other":"text","faculty":"text","department":"text",
    "education_level":"public.edu_level","blood_type":"public.blood_type","allergies":"text","address_id":"text",
    "address_tr":"text","whatsapp":"text","phone2":"text","email":"text","arrival_route":"public.arrival_route",
    "kemlu_reported":"text","graduation_year":"int","current_job":"text","left_reason":"text","left_city":"text"}';
  admin_cols constant jsonb := '{"lifecycle":"public.lifecycle","needs_admin_link":"boolean","notes":"text","legacy_status":"text"}';
  watched constant text[] := array['full_name', 'email', 'whatsapp', 'birth_date'];
  k text; typ text; nv text; ov text; changed text[] := '{}'; sens text[] := '{}';
  h text; n text; other uuid;
begin
  if p_actor_type in ('admin', 'system') then cols := cols || admin_cols; end if;

  for k in select jsonb_object_keys(p_changes) loop
    -- identifiers
    if k in ('passport', 'tc_kimlik') then
      if jsonb_typeof(p_changes -> k) = 'null' or coalesce(p_changes ->> k, '') = '' then
        if p_actor_type = 'member' then continue; end if;   -- members cannot erase their own login number
        execute format('select %I from public.members where id = $1', k || '_last4') into ov using p_member;
        if ov is null then continue; end if;
        execute format('update public.members set %I = null, %I = null where id = $1', k || '_hash', k || '_last4') using p_member;
        insert into public.change_log (member_id, field, old_value, new_value, changed_by_type, changed_by)
        values (p_member, k, '••' || ov, null, p_actor_type, p_actor);
        changed := changed || k; sens := sens || k;
        continue;
      end if;
      n := private.norm_id(p_changes ->> k);
      if k = 'tc_kimlik' and n !~ '^[0-9]{11}$' then raise exception 'invalid_tc' using errcode = 'P0001'; end if;
      if k = 'passport' and n !~ '^[A-Z0-9]{6,9}$' then raise exception 'invalid_passport' using errcode = 'P0001'; end if;
      h := private.hash_id(n);
      execute format('select id from public.members where %I = $1 and id <> $2', k || '_hash') into other using h, p_member;
      if other is not null then raise exception 'identifier_taken' using errcode = 'P0001'; end if;
      execute format('select %I from public.members where id = $1', k || '_hash') into ov using p_member;
      if ov is not distinct from h then continue; end if;
      execute format('select %I from public.members where id = $1', k || '_last4') into ov using p_member;
      execute format('update public.members set %I = $1, %I = $2, needs_admin_link = false where id = $3', k || '_hash', k || '_last4')
        using h, right(n, 4), p_member;
      insert into public.change_log (member_id, field, old_value, new_value, changed_by_type, changed_by)
      values (p_member, k, case when ov is null then null else '••' || ov end, '••' || right(n, 4), p_actor_type, p_actor);
      changed := changed || k; sens := sens || k;
      continue;
    end if;

    typ := cols ->> k;
    if typ is null then continue; end if;                     -- unknown or not allowed for this actor
    nv := nullif(trim(coalesce(p_changes ->> k, '')), '');
    if k = 'email' and nv is not null then
      nv := lower(nv);
      if nv !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then raise exception 'invalid_email' using errcode = 'P0001'; end if;
    end if;
    if k = 'full_name' and nv is null then raise exception 'name_required' using errcode = 'P0001'; end if;
    execute format('select %I::text from public.members where id = $1', k) into ov using p_member;
    if ov is not distinct from nv then continue; end if;
    execute format('update public.members set %I = $1::%s where id = $2', k, typ) using nv, p_member;
    insert into public.change_log (member_id, field, old_value, new_value, changed_by_type, changed_by)
    values (p_member, k, ov, nv, p_actor_type, p_actor);
    changed := changed || k;
    if k = any (watched) then sens := sens || k; end if;
  end loop;

  if p_actor_type = 'member' and array_length(sens, 1) > 0 then
    perform private.notify('identifier_change', 'Anggota mengubah data penting', p_member, null, null,
      jsonb_build_object('fields', to_jsonb(sens)), null);
  end if;
  return changed;
end $$;

-- =====================================================================
-- member-facing RPCs (anon)
-- =====================================================================
create function public.portal_lookup(p_number text) returns jsonb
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
  return jsonb_build_object('status', 'found', 'token', tok, 'match_source', src);
end $$;

-- The member adds contact details to the "not found" notification (or asks for help without a lookup).
create function public.portal_report(p_report_id uuid, p_name text, p_contact text, p_message text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare nid uuid;
begin
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_contact), '') = '' then
    return jsonb_build_object('status', 'invalid');
  end if;
  if not private.hit('report:ip:' || private.client_ip(), 6, interval '1 hour') then
    return jsonb_build_object('status', 'rate_limited');
  end if;
  update public.admin_notifications
     set data = data || jsonb_build_object('name', left(trim(p_name), 120), 'contact', left(trim(p_contact), 120),
                                           'message', left(coalesce(p_message, ''), 1000), 'reported_at', now()),
         title = 'Nomor tidak ditemukan: ' || left(trim(p_name), 60)
   where id = p_report_id and kind = 'lookup_miss' and resolved_at is null
     and created_at > now() - interval '1 day' and not (data ? 'contact')
  returning id into nid;
  if nid is null then
    nid := private.notify('lookup_miss', 'Minta bantuan: ' || left(trim(p_name), 60), null, null, null,
      jsonb_build_object('name', left(trim(p_name), 120), 'contact', left(trim(p_contact), 120),
                         'message', left(coalesce(p_message, ''), 1000), 'reported_at', now()), null);
  end if;
  return jsonb_build_object('status', 'ok');
end $$;

create function public.portal_me(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare mid uuid := private.session_member(p_token); per text := private.cfg('current_period'); pay public.payments; src text;
begin
  select match_source into src from public.member_sessions where token_hash = private.sha(p_token);
  select * into pay from public.payments where member_id = mid and period = per;
  return jsonb_build_object(
    'member', private.member_json(mid),
    'match_source', src,
    'period', per,
    'period_opened', private.cfg('period_opened'),
    'deadline', private.cfg('deadline'),
    'student_card_required', private.cfg('student_card_required') = 'true',
    'contact_whatsapp', private.cfg('contact_whatsapp'),
    'confirmed_at', (select confirmed_at from public.confirmations where member_id = mid and period = per),
    'payment', case when pay.id is null then null else jsonb_build_object(
        'status', pay.status, 'reference_code', pay.reference_code, 'amount', pay.amount, 'currency', pay.currency,
        'method_id', pay.method_id, 'submitted_at', pay.submitted_at, 'note', pay.note) end,
    'reference_code', coalesce(pay.reference_code,
        'IURAN' || per || '-' || lpad((select member_no from public.members where id = mid)::text, 4, '0')),
    'methods', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'label', label, 'currency', currency, 'bank_name', bank_name,
        'account_number', account_number, 'account_holder', account_holder, 'amount', amount, 'instructions', instructions) order by sort_order)
        from public.payment_methods where active), '[]'),
    'institutions', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by sort_order)
        from public.institutions where active), '[]'),
    'files', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'period', period, 'uploaded_at', uploaded_at) order by uploaded_at desc)
        from public.member_files where member_id = mid and (period = per or period is null)), '[]'));
end $$;

create function public.portal_save(p_token text, p_changes jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare mid uuid := private.session_member(p_token); changed text[];
begin
  changed := private.apply_changes(mid, coalesce(p_changes, '{}'), 'member', null);
  insert into public.confirmations (member_id, period, via) values (mid, private.cfg('current_period'), 'portal')
  on conflict do nothing;
  return jsonb_build_object('changed', to_jsonb(changed), 'me', public.portal_me(p_token));
end $$;

create function public.portal_confirm(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare mid uuid := private.session_member(p_token);
begin
  insert into public.confirmations (member_id, period, via) values (mid, private.cfg('current_period'), 'portal')
  on conflict do nothing;
  return jsonb_build_object('status', 'ok');
end $$;

create function public.portal_study(p_token text, p_status text, p_details jsonb) returns jsonb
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
  return jsonb_build_object('status', 'ok');
end $$;

create function public.portal_submit_payment(p_token text, p_method uuid, p_file uuid) returns jsonb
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
  return jsonb_build_object('status', 'pending', 'reference_code', p.reference_code);
end $$;

create function public.portal_open_link(p_link text) returns jsonb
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
  return jsonb_build_object('status', 'found', 'token', tok, 'match_source', 'link');
end $$;

create function public.portal_end(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from public.member_sessions where token_hash = private.sha(p_token)
$$;

create function public.portal_options() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'period', private.cfg('current_period'),
    'privacy_notice_version', private.cfg('privacy_notice_version'),
    'contact_whatsapp', private.cfg('contact_whatsapp'),
    'institutions', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by sort_order) from public.institutions where active), '[]'),
    'methods', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'label', label, 'currency', currency, 'bank_name', bank_name,
        'account_number', account_number, 'account_holder', account_holder, 'amount', amount, 'instructions', instructions) order by sort_order)
        from public.payment_methods where active), '[]'))
$$;

create function public.portal_register(p_payload jsonb, p_draft uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  pp text := private.norm_id(p_payload ->> 'passport'); tc text := private.norm_id(p_payload ->> 'tc_kimlik');
  ph text; th text; dup uuid; rid uuid; clean jsonb; em text := lower(trim(coalesce(p_payload ->> 'email', '')));
begin
  if not private.hit('register:ip:' || private.client_ip(), 5, interval '1 hour') then
    return jsonb_build_object('status', 'rate_limited');
  end if;
  if coalesce(trim(p_payload ->> 'full_name'), '') = '' or coalesce(trim(p_payload ->> 'whatsapp'), '') = '' then
    raise exception 'missing_fields' using errcode = 'P0001';
  end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then raise exception 'invalid_email' using errcode = 'P0001'; end if;
  if pp = '' and tc = '' then raise exception 'identifier_required' using errcode = 'P0001'; end if;
  if pp <> '' and pp !~ '^[A-Z0-9]{6,9}$' then raise exception 'invalid_passport' using errcode = 'P0001'; end if;
  if tc <> '' and tc !~ '^[0-9]{11}$' then raise exception 'invalid_tc' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.member_files where storage_path like 'registrations/' || p_draft::text || '/student_card/%') then
    raise exception 'certificate_required' using errcode = 'P0001';
  end if;
  ph := case when pp = '' then null else private.hash_id(pp) end;
  th := case when tc = '' then null else private.hash_id(tc) end;
  select id into dup from public.members where (ph is not null and passport_hash = ph) or (th is not null and tc_kimlik_hash = th) limit 1;
  clean := (p_payload - 'passport' - 'tc_kimlik')
        || jsonb_build_object('email', em,
             'passport_last4', case when pp = '' then null else right(pp, 4) end,
             'tc_kimlik_last4', case when tc = '' then null else right(tc, 4) end);
  insert into public.registrations (email, payload, passport_hash, tc_kimlik_hash, method_id, draft_id, duplicate_of)
  values (em, clean, ph, th, nullif(p_payload ->> 'method_id', '')::uuid, p_draft, dup)
  returning id into rid;
  update public.member_files set registration_id = rid
   where registration_id is null and member_id is null and storage_path like 'registrations/' || p_draft::text || '/%';
  perform private.notify('registration', 'Pendaftaran baru: ' || left(trim(p_payload ->> 'full_name'), 60), null, rid, null,
    jsonb_build_object('possible_duplicate', dup is not null), null);
  return jsonb_build_object('status', 'ok');
end $$;

