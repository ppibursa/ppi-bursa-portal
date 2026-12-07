import { useEffect, useState } from "react";
import type { Method } from "../lib/api";
import { fmtMoney } from "../lib/format";
import { useT } from "../lib/i18n";
import { Icon } from "./Icon";
import { useToast } from "./Toast";

/** The fee in rupiah, taken from the IDR method; lira transfers pay the same at the Xe rate. */
export function baseIdr(methods: Method[]) {
  return methods.find((x) => x.currency === "IDR" && x.amount != null)?.amount ?? null;
}
export const xeUrl = (idr: number, to: string) => `https://www.xe.com/currencyconverter/convert/?Amount=${idr}&From=IDR&To=${to}`;
const isIban = (s: string) => /^[A-Z]{2}\d{2}/.test(s.replace(/\s/g, ""));

/** Short amount text for a method, e.g. "Rp 60.000" or "≈ Rp 60.000 (kurs Xe)". */
export function amountShort(m: Method, methods: Method[], tr: (a: string, b: string) => string) {
  if (m.amount != null) return fmtMoney(m.amount, m.currency);
  const idr = baseIdr(methods);
  return idr != null ? tr(`Setara ${fmtMoney(idr)} (kurs Xe)`, `Same as ${fmtMoney(idr)} (Xe rate)`) : tr("Ditetapkan pengurus", "Set by the board");
}

/** Bank, account or IBAN, holder and amount, each copyable. */
export function PayAccount({ m, methods, className = "gap" }: { m: Method; methods: Method[]; className?: string }) {
  const tr = useT();
  const toast = useToast();
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(null), 1600); return () => clearTimeout(t); }, [copied]);
  const copy = (v: string) => { navigator.clipboard?.writeText(v).catch(() => {}); setCopied(v); toast(tr("Disalin: ", "Copied: ") + v, "copy"); };
  const btn = (v: string) => (
    <button type="button" className={copied === v ? "copied" : undefined} onClick={() => copy(v)} aria-label={tr("Salin", "Copy")}>
      <Icon key={copied === v ? "ok" : "copy"} name={copied === v ? "check" : "copy"} size="s" />
    </button>
  );
  const iban = isIban(m.account_number);
  const idr = baseIdr(methods);
  return (
    <>
      <div className={"kv " + className}>
        <div className="k">{tr("Bank", "Bank")}</div><div className="v">{m.bank_name || m.label}</div><div className="c" />
        <div className="k">{iban ? "IBAN" : tr("Nomor rekening", "Account number")}</div><div className="v mono">{m.account_number}</div>
        <div className="c">{btn(m.account_number.replace(/\s/g, ""))}</div>
        <div className="k">{tr("Atas nama", "Account holder")}</div><div className="v">{m.account_holder || "PPI Bursa"}</div>
        <div className="c">{m.account_holder && btn(m.account_holder)}</div>
        <div className="k">{tr("Nominal", "Amount")}</div>
        <div className="v mono">{amountShort(m, methods, tr)}</div>
        <div className="c">{m.amount != null && btn(String(m.amount))}</div>
      </div>
      {m.instructions && <p className="hint gap-s">{m.instructions}</p>}
      {m.amount == null && idr != null && (
        <p className="hint gap-s"><a href={xeUrl(idr, m.currency)} target="_blank" rel="noopener noreferrer">
          {tr(`Cek nilai ${fmtMoney(idr)} dalam ${m.currency} di xe.com`, `Check ${fmtMoney(idr)} in ${m.currency} on xe.com`)}</a></p>
      )}
    </>
  );
}
