// Calls the member-facing RPCs and the `files` edge function.
import imageCompression from "browser-image-compression";
import { ANON_KEY, FUNCTIONS_URL, supabase } from "./supabase";

export type Member = Record<string, any> & {
  id: string; member_no: number; full_name: string; lifecycle: "active" | "alumni" | "left";
};
export type Method = {
  id: string; label: string; currency: string; bank_name: string; account_number: string;
  account_holder: string; amount: number | null; instructions: string;
};
export type Me = {
  member: Member;
  match_source: "passport" | "tc" | "link";
  period: string;
  period_opened: string;
  deadline: string;
  student_card_required: boolean;
  contact_whatsapp: string;
  confirmed_at: string | null;
  payment: null | { status: "unpaid" | "pending" | "verified" | "rejected"; reference_code: string; amount: number | null; currency: string; method_id: string | null; submitted_at: string | null; note: string | null };
  reference_code: string;
  methods: Method[];
  institutions: { id: string; name: string }[];
  files: { id: string; kind: string; period: string | null; uploaded_at: string }[];
};

export class ApiError extends Error {
  code: string;
  constructor(code: string) { super(code); this.code = code; }
}

const TOKEN_KEY = "ppi.session";
export const session = {
  get(): string | null { try { return sessionStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set(t: string) { try { sessionStorage.setItem(TOKEN_KEY, t); } catch { /* ignore */ } },
  clear() { try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } },
};

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    const known = ["session_expired", "invalid_tc", "invalid_passport", "identifier_taken", "invalid_email", "name_required",
      "missing_fields", "identifier_required", "certificate_required", "proof_required", "invalid_method", "invalid_file", "invalid_status",
      "not_admin", "not_pending"];
    const code = known.find((k) => error.message?.includes(k)) ?? "network";
    if (code === "session_expired") session.clear();
    throw new ApiError(code);
  }
  return data as T;
}

export const api = {
  lookup: (number: string) => rpc<{ status: "found" | "not_found" | "invalid" | "rate_limited"; token?: string; match_source?: string; report_id?: string }>("portal_lookup", { p_number: number }),
  report: (reportId: string | null, name: string, contact: string, message: string) =>
    rpc<{ status: string }>("portal_report", { p_report_id: reportId, p_name: name, p_contact: contact, p_message: message }),
  me: () => rpc<Me>("portal_me", { p_token: session.get() }),
  save: (changes: Record<string, unknown>) => rpc<{ changed: string[]; me: Me }>("portal_save", { p_token: session.get(), p_changes: changes }),
  confirm: () => rpc<{ status: string }>("portal_confirm", { p_token: session.get() }),
  study: (status: "still" | "grad" | "left", details: Record<string, unknown>) =>
    rpc<{ status: string }>("portal_study", { p_token: session.get(), p_status: status, p_details: details }),
  submitPayment: (methodId: string, fileId: string | null) =>
    rpc<{ status: string; reference_code?: string }>("portal_submit_payment", { p_token: session.get(), p_method: methodId, p_file: fileId }),
  openLink: (link: string) => rpc<{ status: "found" | "invalid" | "rate_limited"; token?: string }>("portal_open_link", { p_link: link }),
  end: () => rpc<void>("portal_end", { p_token: session.get() }),
  options: () => rpc<{ period: string; privacy_notice_version: string; contact_whatsapp: string; institutions: { id: string; name: string }[]; methods: Method[] }>("portal_options", {}),
  register: (payload: Record<string, unknown>, draft: string) => rpc<{ status: string }>("portal_register", { p_payload: payload, p_draft: draft }),
};

/** Compress images in the browser (about 500 KB), then upload through a signed URL. */
export async function uploadFile(
  file: File,
  opts: { scope: "member"; kind: "student_card" | "payment_proof" | "diploma" } | { scope: "registration"; kind: "student_card" | "payment_proof"; draft: string },
): Promise<{ fileId: string; name: string; from: number; to: number }> {
  let blob: File = file;
  if (file.type === "image/jpeg" || file.type === "image/png") {
    blob = await imageCompression(file, { maxSizeMB: 0.5, maxWidthOrHeight: 2000, useWebWorker: true, fileType: file.type });
  } else if (file.type !== "application/pdf") {
    throw new ApiError("invalid_type");
  }
  if (blob.size > 2 * 1024 * 1024) throw new ApiError("too_large");

  const base = { scope: opts.scope, kind: opts.kind, token: opts.scope === "member" ? session.get() : undefined, draft: opts.scope === "registration" ? opts.draft : undefined };
  const call = async (body: Record<string, unknown>) => {
    const r = await fetch(`${FUNCTIONS_URL}/files`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` },
      body: JSON.stringify({ ...base, ...body }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (j.error === "session_expired") session.clear();
      throw new ApiError(j.error ?? "network");
    }
    return j;
  };
  const signed = await call({ action: "sign", mime: blob.type, size: blob.size });
  const { error } = await supabase.storage.from("files").uploadToSignedUrl(signed.path, signed.token, blob, { contentType: blob.type });
  if (error) throw new ApiError("upload_failed");
  const done = await call({ action: "done", path: signed.path });
  return { fileId: done.file_id, name: file.name, from: file.size, to: blob.size };
}

export function errorText(code: string, lang: "id" | "en"): string {
  const m: Record<string, [string, string]> = {
    session_expired: ["Sesi Anda sudah berakhir. Masukkan nomor Anda lagi.", "Your session has ended. Enter your number again."],
    invalid_tc: ["Nomor TC Kimlik harus 11 angka.", "A TC Kimlik number has 11 digits."],
    invalid_passport: ["Nomor paspor harus 6 sampai 9 huruf atau angka.", "A passport number has 6 to 9 letters or digits."],
    identifier_taken: ["Nomor ini sudah dipakai anggota lain. Hubungi pengurus.", "This number belongs to another member. Contact the board."],
    invalid_email: ["Format email belum benar. Contoh: nama@gmail.com", "That email doesn't look right. Example: name@gmail.com"],
    name_required: ["Nama lengkap wajib diisi.", "Full name is required."],
    missing_fields: ["Masih ada kolom wajib yang kosong.", "Some required fields are empty."],
    identifier_required: ["Isi nomor paspor atau nomor TC Kimlik.", "Enter a passport or TC Kimlik number."],
    certificate_required: ["Unggah surat keterangan mahasiswa dulu.", "Upload your student certificate first."],
    proof_required: ["Unggah bukti transfer Pembayaran Kas dulu.", "Upload your contribution transfer proof first."],
    invalid_type: ["Berkas harus PDF, JPG, atau PNG.", "The file must be a PDF, JPG or PNG."],
    too_large: ["Berkas terlalu besar (maksimal 2 MB).", "The file is too large (2 MB max)."],
    upload_failed: ["Unggahan gagal. Periksa koneksi lalu coba lagi.", "Upload failed. Check your connection and try again."],
    rate_limited: ["Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.", "Too many attempts. Wait a while and try again."],
    invalid_method: ["Pilih cara pembayaran.", "Choose a payment method."],
    not_admin: ["Akun ini belum punya akses pengurus.", "This account has no board access."],
    network: ["Koneksi bermasalah. Periksa internet lalu coba lagi.", "Connection problem. Check your internet and try again."],
  };
  const v = m[code] ?? m.network;
  return lang === "en" ? v[1] : v[0];
}
