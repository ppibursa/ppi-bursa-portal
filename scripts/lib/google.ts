// Google APIs with a service account, using only node:crypto (no SDK).
import { createSign } from "node:crypto";
import { need } from "./env.ts";

let cached: { token: string; exp: number } | null = null;

export async function googleToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const sa = JSON.parse(need("GOOGLE_SERVICE_ACCOUNT_JSON"));
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
    iss: sa.client_email, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
    scope: "https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive",
  })}`;
  const sig = createSign("RSA-SHA256").update(unsigned).sign(sa.private_key).toString("base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${sig}` }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("Google auth failed: " + JSON.stringify(j));
  cached = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return cached.token;
}

export async function g(url: string, init: RequestInit = {}) {
  const r = await fetch(url, { ...init, headers: { Authorization: `Bearer ${await googleToken()}`, ...(init.headers ?? {}) } });
  if (!r.ok) throw new Error(`${init.method ?? "GET"} ${url} -> ${r.status} ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

/** Overwrite a tab's values (cells only; the tab, its formatting and charts stay). */
export async function writeTab(sheetId: string, tab: string, rows: (string | number | null)[][]) {
  const range = encodeURIComponent(`'${tab}'`);
  await g(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${range}:clear`, { method: "POST" });
  await g(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${range}?valueInputOption=RAW`, {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ values: rows.map((r) => r.map((v) => v ?? "")) }),
  });
}

/** Upload a file into a Drive folder (multipart). Returns the new file id and link. */
export async function driveUpload(folderId: string, name: string, mime: string, data: Buffer) {
  const boundary = "ppi" + Date.now();
  const meta = JSON.stringify({ name, parents: [folderId] });
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`),
    data, Buffer.from(`\r\n--${boundary}--`),
  ]);
  return g("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,webViewLink", {
    method: "POST", headers: { "Content-Type": `multipart/related; boundary=${boundary}` }, body,
  }) as Promise<{ id: string; webViewLink: string }>;
}

export async function driveList(folderId: string, nameContains: string) {
  const q = encodeURIComponent(`'${folderId}' in parents and name contains '${nameContains}' and trashed = false`);
  const j = await g(`https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=createdTime desc&pageSize=100&supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(id,name,createdTime)`);
  return (j.files ?? []) as { id: string; name: string; createdTime: string }[];
}

export async function driveDelete(id: string) {
  await g(`https://www.googleapis.com/drive/v3/files/${id}?supportsAllDrives=true`, { method: "DELETE" });
}
