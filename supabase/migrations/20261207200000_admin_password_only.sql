-- Admin sign-in is email + password only (board decision, 7 Dec 2026): the authenticator code (TOTP, aal2) is no
-- longer required. An admin is any signed-in user listed in admin_users. All RLS policies and admin RPCs go through
-- is_admin() / private.require_admin(), so this one function is the whole change.
create or replace function public.is_admin()
 returns boolean
 language sql
 stable security definer
 set search_path to ''
as $function$
  select exists (select 1 from public.admin_users where user_id = auth.uid())
$function$;
