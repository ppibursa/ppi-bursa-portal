// PPI Bursa portal: file uploads for members and new registrations.
// Members and applicants never get storage access directly. This function checks the
// member session (or registration draft id), issues a one-time signed upload URL into the
// private `files` bucket, and afterwards checks the file's real type (magic bytes).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ?? "*").split(",").map((s) => s.trim());
const MAX_BYTES = 2 * 1024 * 1024;
const MIME_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" };
const MEMBER_KINDS = ["student_card", "payment_proof", "diploma"];
const REG_KINDS = ["student_card", "payment_proof"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function corsHeaders(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  const allow = ALLOWED_ORIGINS.includes("*") ? "*" : ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req), "Content-Type": "application/json" } });
}

function sniff(bytes: Uint8Array): string | null {
  if (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return "application/pdf";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method_not_allowed" }, 405);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json(req, { error: "bad_request" }, 400);
  }
  const action = String(body.action ?? "");
  const scope = String(body.scope ?? "");
  const kind = String(body.kind ?? "");

  // Resolve who is uploading, and the folder their files live in.
  let memberId: string | null = null;
  let prefix: string;
  if (scope === "member") {
    if (!MEMBER_KINDS.includes(kind)) return json(req, { error: "invalid_kind" }, 400);
    const { data, error } = await sb.rpc("svc_session_member", { p_token: String(body.token ?? "") });
    if (error || !data) return json(req, { error: "session_expired" }, 401);
    memberId = data as string;
    prefix = `members/${memberId}/${kind}/`;
  } else if (scope === "registration") {
    if (!REG_KINDS.includes(kind)) return json(req, { error: "invalid_kind" }, 400);
    const draft = String(body.draft ?? "");
    if (!UUID.test(draft)) return json(req, { error: "invalid_draft" }, 400);
    prefix = `registrations/${draft.toLowerCase()}/${kind}/`;
  } else {
    return json(req, { error: "invalid_scope" }, 400);
  }

  if (action === "sign") {
    const mime = String(body.mime ?? "");
    const size = Number(body.size ?? 0);
    if (!MIME_EXT[mime]) return json(req, { error: "invalid_type" }, 400);
    if (!(size > 0 && size <= MAX_BYTES)) return json(req, { error: "too_large" }, 400);
    const { data: ok } = await sb.rpc("svc_rate_ok", { p_key: `upload:ip:${ip}`, p_max: 40, p_seconds: 3600 });
    if (ok === false) return json(req, { error: "rate_limited" }, 429);
    const path = `${prefix}${crypto.randomUUID()}.${MIME_EXT[mime]}`;
    const { data, error } = await sb.storage.from("files").createSignedUploadUrl(path);
    if (error || !data) return json(req, { error: "storage_error" }, 500);
    return json(req, { path: data.path, token: data.token });
  }

  if (action === "done") {
    const path = String(body.path ?? "");
    if (!path.startsWith(prefix) || path.includes("..")) return json(req, { error: "invalid_path" }, 400);
    const { data: blob, error } = await sb.storage.from("files").download(path);
    if (error || !blob) return json(req, { error: "not_uploaded" }, 400);
    const head = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
    const real = sniff(head);
    if (!real || blob.size > MAX_BYTES) {
      await sb.storage.from("files").remove([path]);
      return json(req, { error: "invalid_type" }, 400);
    }
    const { data: cfg } = await sb.from("config").select("value").eq("key", "current_period").single();
    const { data: row, error: insErr } = await sb.from("member_files").insert({
      member_id: memberId,
      kind,
      period: cfg?.value ?? null,
      storage_path: path,
      mime: real,
      size_bytes: blob.size,
    }).select("id").single();
    if (insErr || !row) return json(req, { error: "db_error" }, 500);
    return json(req, { file_id: row.id });
  }

  return json(req, { error: "invalid_action" }, 400);
});
