import { useRef, useState } from "react";
import { ApiError, errorText, uploadFile } from "../lib/api";
import { useLang } from "../lib/i18n";
import { Icon } from "./Icon";

type Opts = Parameters<typeof uploadFile>[1];
export type Uploaded = { fileId: string; name: string; from: number; to: number };

const kb = (n: number) => (n > 1e6 ? (n / 1e6).toFixed(1) + " MB" : Math.round(n / 1000) + " KB");

export function Upload({ label, desc, required, opts, value, onChange, error }: {
  label: string; desc?: string; required?: boolean; opts: Opts; value: Uploaded | null; onChange: (u: Uploaded | null) => void; error?: string;
}) {
  const { lang } = useLang();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function take(file: File | undefined) {
    if (!file) return;
    setErr(null); setBusy(file.name);
    try {
      onChange(await uploadFile(file, opts));
    } catch (e) {
      setErr(errorText(e instanceof ApiError ? e.code : "network", lang));
    } finally {
      setBusy(null);
      if (input.current) input.current.value = "";
    }
  }

  const t = (id: string, en: string) => (lang === "en" ? en : id);
  return (
    <div className="field">
      <span className="label"><span>{label}{required && <span className="req" aria-hidden="true"> *</span>}</span> <span className={"tag plain" + (required ? " wait" : "")}>{required ? t("Wajib", "Required") : t("Opsional", "Optional")}</span></span>
      {desc && <span className="hint">{desc}</span>}
      {busy ? (
        <div className="filecard busy"><div className="spinner" /><div className="meta"><b>{busy}</b><span>{t("Mengompres dan mengunggah…", "Compressing and uploading…")}</span></div></div>
      ) : value ? (
        <div className="filecard">
          <Icon name="file" size="l" />
          <div className="meta"><b>{value.name}</b><span>{kb(value.from)} → {kb(value.to)} · {t("Terunggah", "Uploaded")}</span></div>
          <button type="button" className="btn quiet sm" onClick={() => onChange(null)} aria-label={t("Hapus berkas", "Remove file")}><Icon name="x" /></button>
        </div>
      ) : (
        <label className={"drop" + (over ? " over" : "")}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]); }}>
          <Icon name="upload" />
          <b>{t("Pilih atau seret berkas", "Choose or drop a file")}</b>
          <span>{t("PDF, JPG, atau PNG · foto dikompres otomatis", "PDF, JPG or PNG · photos are compressed automatically")}</span>
          <input ref={input} type="file" className="sr" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(e) => take(e.target.files?.[0])} />
        </label>
      )}
      {(err || error) && <p className="err" role="alert"><Icon name="alert" size="s" />{err || error}</p>}
    </div>
  );
}
