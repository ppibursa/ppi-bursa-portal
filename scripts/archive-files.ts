// Monthly: copy verified payment proofs and student certificates older than 60 days to Drive, then purge them
// from Supabase Storage so the free 1 GB stays enough (PRD section 12).
import { admin, need } from "./lib/env.ts";
import { driveUpload } from "./lib/google.ts";

const sb = admin();
const folder = need("DRIVE_ARCHIVE_FOLDER_ID");
const cutoff = new Date(Date.now() - 60 * 86400000).toISOString();

const { data: files, error } = await sb.from("member_files")
  .select("id, kind, period, storage_path, mime, member_id, members(member_no), payments!payments_proof_file_id_fkey(status)")
  .is("archived_at", null).not("storage_path", "is", null).lt("uploaded_at", cutoff).limit(500);
if (error) throw error;

let n = 0;
for (const f of files as any[]) {
  if (f.kind === "payment_proof" && !(f.payments ?? []).some((p: any) => p.status === "verified")) continue;
  const { data: blob, error: e1 } = await sb.storage.from("files").download(f.storage_path);
  if (e1 || !blob) { console.warn("skip (download)", f.id); continue; }
  const ext = f.storage_path.split(".").pop();
  const name = `${f.period ?? "x"}_${String(f.members?.member_no ?? "reg").padStart(4, "0")}_${f.kind}_${f.id.slice(0, 8)}.${ext}`;
  const up = await driveUpload(folder, name, f.mime ?? "application/octet-stream", Buffer.from(await blob.arrayBuffer()));
  const { error: e2 } = await sb.from("member_files").update({ archived_at: new Date().toISOString(), archive_url: up.webViewLink, storage_path: null }).eq("id", f.id);
  if (e2) { console.warn("db update failed", f.id, e2.message); continue; }
  await sb.storage.from("files").remove([f.storage_path]);
  n++;
}
console.log(`Archived ${n} files to Drive.`);
