import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

/** Tiny data hook: run a loader, expose data/error/reload. */
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setLoading(true);
    try { setData(await loader()); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, loading, reload, setData };
}

export async function must<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data as T;
}

export async function signedUrl(path: string | null | undefined) {
  if (!path) return null;
  const { data } = await supabase.storage.from("files").createSignedUrl(path, 600);
  return data?.signedUrl ?? null;
}

export function portalLink(token: string) {
  return `${location.origin}${location.pathname}#/link/${token}`;
}

export function waLink(phone: string | null | undefined, text: string) {
  const digits = (phone ?? "").replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function downloadCsv(name: string, rows: (string | number | null | undefined)[][]) {
  const esc = (v: unknown) => {
    let s = v == null ? "" : String(v);
    // members type these values: text starting like a formula must stay text in Excel (phone numbers with + are fine)
    if (/^[=+\-@\t\r]/.test(s) && !/^[+-][\d\s().\/-]*$/.test(s)) s = "'" + s;
    return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const blob = new Blob(["﻿" + rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export type Config = { current_period: string; period_opened: string; deadline: string; privacy_notice_version: string; student_card_required: string; contact_whatsapp: string };
export async function loadConfig(): Promise<Config> {
  const rows = await must(supabase.from("config").select("key,value"));
  return Object.fromEntries((rows as { key: string; value: string }[]).map((r) => [r.key, r.value])) as Config;
}
