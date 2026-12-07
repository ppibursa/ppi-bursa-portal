import type { Lang } from "./i18n";

const MONTHS: Record<Lang, string[]> = {
  id: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

export function fmtDate(v: string | Date | null | undefined, lang: Lang, withYear = true): string {
  if (!v) return "";
  const d = typeof v === "string" ? new Date(v.length === 10 ? v + "T00:00:00" : v) : v;
  if (isNaN(d.getTime())) return String(v);
  return `${d.getDate()} ${MONTHS[lang][d.getMonth()]}${withYear ? " " + d.getFullYear() : ""}`;
}

export function fmtDateTime(v: string | null | undefined, lang: Lang): string {
  if (!v) return "";
  const d = new Date(v);
  return `${fmtDate(d, lang)}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function fmtMoney(n: number | null | undefined, currency = "IDR"): string {
  if (n == null) return "";
  if (currency === "IDR") return "Rp " + Number(n).toLocaleString("id-ID", { maximumFractionDigits: 0 });
  if (currency === "TRY") return "₺ " + Number(n).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
  return `${currency} ${Number(n).toLocaleString()}`;
}

export function daysBetween(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function ago(v: string | null | undefined, lang: Lang): string {
  if (!v) return "";
  const days = Math.floor((Date.now() - new Date(v).getTime()) / 86400000);
  if (days <= 0) {
    const h = Math.floor((Date.now() - new Date(v).getTime()) / 3600000);
    if (h <= 0) return lang === "en" ? "just now" : "baru saja";
    return lang === "en" ? `${h} h ago` : `${h} jam lalu`;
  }
  return lang === "en" ? `${days} d ago` : `${days} hari lalu`;
}

/** dd/mm/yyyy <-> yyyy-mm-dd for text date inputs (browsers show mm/dd in some locales). */
export function toDMY(iso: string | null | undefined): string {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}
export function fromDMY(s: string): string | null {
  const m = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(s.trim());
  if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  const d = new Date(iso + "T00:00:00");
  return isNaN(d.getTime()) ? null : iso;
}

export function maskEmail(e: string | null | undefined) {
  if (!e) return "";
  const [u, d] = e.split("@");
  return `${u[0]}•••@${d}`;
}
