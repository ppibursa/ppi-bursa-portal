import { useEffect, useState } from "react";
import { Icon } from "../components/Icon";
import { useT } from "../lib/i18n";
import { signedUrl } from "./util";

export type FileRow = { id: string; kind: string; storage_path: string | null; legacy_url: string | null; mime: string | null; size_bytes: number | null; uploaded_at: string };

const KIND: Record<string, [string, string]> = {
  student_card: ["Kartu Pelajar / Öğrenci Belgesi", "Student card / Öğrenci Belgesi"],
  payment_proof: ["Bukti Transfer/Dekont", "Transfer proof (dekont)"],
  diploma: ["Ijazah", "Diploma"],
};

/** Opens a private file through a 10-minute signed URL; images show inline. */
export function FilePreview({ f, inline }: { f: FileRow; inline?: boolean }) {
  const tr = useT();
  const [url, setUrl] = useState<string | null>(f.legacy_url);
  useEffect(() => { if (f.storage_path) signedUrl(f.storage_path).then(setUrl); }, [f.storage_path]);
  const isImg = (f.mime ?? "").startsWith("image/");
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div className="doc-thumb">
        <span className="pg"><Icon name="file" /></span>
        <span><b>{tr(...(KIND[f.kind] ?? [f.kind, f.kind]))}</b><small>{f.legacy_url ? tr("Tautan Google Drive lama", "Legacy Google Drive link") : `${(f.mime ?? "").split("/")[1]?.toUpperCase() ?? ""} · ${Math.round((f.size_bytes ?? 0) / 1000)} KB`}</small></span>
        {url && <a className="btn ghost sm" href={url} target="_blank" rel="noopener noreferrer"><Icon name="eye" size="s" />{tr("Buka", "Open")}</a>}
      </div>
      {inline && isImg && url && <img className="proof-img" src={url} alt={tr(...(KIND[f.kind] ?? [f.kind, f.kind]))} />}
    </div>
  );
}
