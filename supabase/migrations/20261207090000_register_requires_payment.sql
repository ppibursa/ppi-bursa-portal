-- New-member registration: the contribution is paid at registration, no "pay later".
-- Besides the student card, a transfer proof and an active payment method are now required.
create or replace function public.portal_register(p_payload jsonb, p_draft uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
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
  if not exists (select 1 from public.payment_methods where active and id::text = p_payload ->> 'method_id') then
    raise exception 'invalid_method' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.member_files where storage_path like 'registrations/' || p_draft::text || '/payment_proof/%') then
    raise exception 'proof_required' using errcode = 'P0001';
  end if;
  ph := case when pp = '' then null else private.hash_id(pp) end;
  th := case when tc = '' then null else private.hash_id(tc) end;
  select id into dup from public.members where (ph is not null and passport_hash = ph) or (th is not null and tc_kimlik_hash = th) limit 1;
  clean := (p_payload - 'passport' - 'tc_kimlik')
        || jsonb_build_object('email', em, 'pay_now', true,
             'passport_last4', case when pp = '' then null else right(pp, 4) end,
             'tc_kimlik_last4', case when tc = '' then null else right(tc, 4) end);
  insert into public.registrations (email, payload, passport_hash, tc_kimlik_hash, method_id, draft_id, duplicate_of)
  values (em, clean, ph, th, (p_payload ->> 'method_id')::uuid, p_draft, dup)
  returning id into rid;
  update public.member_files set registration_id = rid
   where registration_id is null and member_id is null and storage_path like 'registrations/' || p_draft::text || '/%';
  perform private.notify('registration', 'Pendaftaran baru: ' || left(trim(p_payload ->> 'full_name'), 60), null, rid, null,
    jsonb_build_object('possible_duplicate', dup is not null), null);
  return jsonb_build_object('status', 'ok');
end $function$;
