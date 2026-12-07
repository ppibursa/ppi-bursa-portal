-- service-role only: scripts/import.ts loads 2026 form rows as pending registrations
create function public.import_registration(p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  pp text := private.norm_id(p_payload ->> 'passport'); tc text := private.norm_id(p_payload ->> 'tc_kimlik');
  ph text; th text; dup uuid; rid uuid; clean jsonb;
begin
  ph := case when pp ~ '^[A-Z0-9]{6,9}$' then private.hash_id(pp) end;
  th := case when tc ~ '^[0-9]{11}$' then private.hash_id(tc) end;
  select id into dup from public.members where (ph is not null and passport_hash = ph) or (th is not null and tc_kimlik_hash = th) limit 1;
  clean := (p_payload - 'passport' - 'tc_kimlik' - 'proof_url' - 'student_card_url')
        || jsonb_build_object('passport_last4', case when ph is null then null else right(pp, 4) end,
                              'tc_kimlik_last4', case when th is null then null else right(tc, 4) end,
                              'legacy_proof_url', p_payload ->> 'proof_url', 'legacy_student_card_url', p_payload ->> 'student_card_url');
  insert into public.registrations (email, payload, passport_hash, tc_kimlik_hash, duplicate_of, note)
  values (coalesce(lower(p_payload ->> 'email'), ''), clean, ph, th, dup, 'Impor dari formulir 2026')
  returning id into rid;
  perform private.notify('registration', 'Pendaftaran (impor 2026): ' || left(coalesce(p_payload ->> 'full_name', '?'), 60), null, rid, null,
    jsonb_build_object('possible_duplicate', dup is not null, 'imported', true), null);
  return jsonb_build_object('id', rid, 'duplicate_of', dup);
end $$;
revoke execute on function public.import_registration(jsonb) from public, anon, authenticated;
grant execute on function public.import_registration(jsonb) to service_role;
