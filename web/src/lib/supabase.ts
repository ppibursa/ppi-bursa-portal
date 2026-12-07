import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!url || !key) {
  // eslint-disable-next-line no-console
  console.error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Copy web/.env.example to web/.env.local.");
}

/** One client. Members never sign in: they call security-definer RPCs with a session token.
 *  Admins sign in with Supabase Auth (email + password + TOTP) and read through RLS. */
export const supabase = createClient(url, key, {
  auth: { persistSession: true, storageKey: "ppi-bursa-admin", autoRefreshToken: true },
});

export const FUNCTIONS_URL = `${url}/functions/v1`;
export const ANON_KEY = key;
