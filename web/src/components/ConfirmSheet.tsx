import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { FIELDS, GROUPS, formDisplay } from "../lib/fields";
import { useLang, useT } from "../lib/i18n";
import { Icon } from "./Icon";

/** Reads every answer back in one sheet before it is saved or sent. */
export function ConfirmSheet({ values, onFile, institutions, changed, title, lede, confirmLabel, busy, error, onBack, onConfirm }: {
  values: Record<string, string>; onFile?: Record<string, any>; institutions: { id: string; name: string }[];
  changed?: Set<string>; title: string; lede: string; confirmLabel: string; busy?: boolean; error?: string | null;
  onBack: () => void; onConfirm: () => void;
}) {
  const tr = useT();
  const { lang } = useLang();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = overflow; prev?.focus?.(); };
  }, []);

  // Portalled to <body>: the animated .screen would otherwise trap the fixed sheet under the sticky header.
  return createPortal(
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && !busy && onBack()}>
      <div className="sheet" ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="cs-h"
        onKeyDown={(e) => e.key === "Escape" && !busy && onBack()}>
        <div className="sheet-h">
          <h2 id="cs-h">{title}</h2>
          <p>{lede}</p>
        </div>
        <div className="sheet-b">
          {GROUPS.map((g, gi) => (
            <section className="group" key={g.key}>
              <h2>{g.label[lang]}<span className="gn">{gi + 1}/{GROUPS.length}</span></h2>
              <dl>
                {FIELDS.filter((f) => f.group === g.key).map((f) => {
                  const v = formDisplay(f, values, lang, institutions, onFile);
                  if (!v && !f.required) return null;
                  const chg = changed?.has(f.key);
                  return (
                    <div className={"row" + (chg ? " chg" : "")} key={f.key}>
                      <dt>{f.label[lang]}</dt>
                      <dd data-chg={chg ? tr("Diubah", "Changed") : undefined}>
                        {v ? (f.type === "identifier" || f.type === "tel" ? <span className="mono">{v}</span> : v) : <span className="none">—</span>}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          ))}
          {error && <div className="notice bad gap" role="alert"><Icon name="alert" /><span>{error}</span></div>}
        </div>
        <div className="sheet-f">
          <button className="btn ghost" onClick={onBack} disabled={busy}><Icon name="edit" />{tr("Kembali ubah", "Go back and edit")}</button>
          <button className={"btn" + (busy ? " loading" : "")} onClick={onConfirm}><Icon name="check" />{confirmLabel}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
