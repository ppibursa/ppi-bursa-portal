import { createClient } from "@supabase/supabase-js";

export function need(name: string): string {
  const v = process.env[name];
  if (!v) { console.error(`Missing environment variable ${name}. See .env.example.`); process.exit(1); }
  return v;
}

/** Service-role client: bypasses RLS. Only ever used on a trusted machine or in GitHub Actions. */
export function admin() {
  return createClient(need("SUPABASE_URL"), need("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
}

/** What the import needs from the database. Either the service-role client, or the temporary
 *  token-guarded `import-once` function (so the service role key never has to leave Supabase). */
export type Backend = {
  institutions(): Promise<{ id: string; name: string; aliases: string[] }[]>;
  memberCount(): Promise<number>;
  rpc(fn: string, args: Record<string, unknown>): Promise<{ data: any; error: string | null }>;
};

export function backend(): Backend {
  const url = process.env.IMPORT_FN_URL, token = process.env.IMPORT_TOKEN;
  if (url && token) {
    const call = async (body: Record<string, unknown>) => {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "x-import-token": token }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) throw new Error(`import function: ${r.status} ${JSON.stringify(j)}`);
      return j as { data: any; error: string | null };
    };
    return {
      institutions: async () => { const j = await call({ op: "institutions" }); if (j.error) throw new Error(j.error); return j.data; },
      memberCount: async () => (await call({ op: "member_count" })).data ?? 0,
      rpc: (fn, args) => call({ op: "rpc", fn, args }),
    };
  }
  const sb = admin();
  return {
    institutions: async () => { const { data, error } = await sb.from("institutions").select("id,name,aliases"); if (error) throw error; return data as any; },
    memberCount: async () => (await sb.from("members").select("id", { count: "exact", head: true })).count ?? 0,
    rpc: async (fn, args) => { const { data, error } = await sb.rpc(fn, args); return { data, error: error ? error.message : null }; },
  };
}
