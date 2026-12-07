import type { FieldDef } from "../lib/fields";
import { useLang } from "../lib/i18n";
import { Icon } from "./Icon";

/** One editable field, rendered from its definition. `value` is the form value (string). */
export function FieldInput({ f, value, onChange, error, current, institutions, required, autoFocus }: {
  f: FieldDef; value: string; onChange: (v: string) => void; error?: string; current?: string;
  institutions?: { id: string; name: string }[]; required?: boolean; autoFocus?: boolean;
}) {
  const { lang } = useLang();
  const id = "f-" + f.key;
  const cls = (base: string) => base + (error ? " invalid" : "");
  const thisYear = new Date().getFullYear();
  let control;
  switch (f.type) {
    case "select":
      control = (
        <select id={id} className={cls("select")} value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus}>
          <option value="">{lang === "en" ? "Choose…" : "Pilih…"}</option>
          {f.opts!.map((o) => <option key={o.v} value={o.v}>{o.l[lang]}</option>)}
        </select>
      );
      break;
    case "institution":
      control = (
        <select id={id} className={cls("select")} value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus}>
          <option value="">{lang === "en" ? "Choose…" : "Pilih…"}</option>
          {(institutions ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      );
      break;
    case "year":
      control = (
        <select id={id} className={cls("select")} value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus}>
          <option value="">{lang === "en" ? "Choose…" : "Pilih…"}</option>
          {Array.from({ length: thisYear - 2004 }, (_, i) => String(thisYear - i)).map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      );
      break;
    case "area":
      control = <textarea id={id} className={cls("textarea")} rows={3} value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} />;
      break;
    case "date":
      control = <input id={id} className={cls("input")} inputMode="numeric" maxLength={10} placeholder={lang === "en" ? "dd/mm/yyyy" : "hh/bb/tttt"} value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} />;
      break;
    case "identifier":
      control = (
        <input id={id} className={cls("input mono")} autoComplete="off" spellCheck={false} autoCapitalize="characters"
          inputMode={f.key === "tc_kimlik" ? "numeric" : "text"} maxLength={f.key === "tc_kimlik" ? 11 : 12}
          placeholder={current !== undefined ? (lang === "en" ? "Type the new number only if it changed" : "Ketik nomor baru hanya jika berubah") : f.key === "tc_kimlik" ? "99123456780" : "B1234567"}
          value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} />
      );
      break;
    default:
      control = (
        <input id={id} className={cls("input")} type={f.type === "email" ? "email" : f.type === "tel" ? "tel" : "text"}
          autoComplete={f.type === "email" ? "email" : f.type === "tel" ? "tel" : f.key === "full_name" ? "name" : "off"}
          value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} />
      );
  }
  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {f.label[lang]}
        {!required && <span className="opt">· {lang === "en" ? "optional" : "opsional"}</span>}
      </label>
      {control}
      {f.type === "identifier" && current !== undefined && (
        <span className="hint">{current ? (lang === "en" ? `On file: •••• ${current}` : `Tercatat: •••• ${current}`) : (lang === "en" ? "Not on file yet" : "Belum tercatat")}</span>
      )}
      {f.hint && <span className="hint">{f.hint[lang]}</span>}
      {f.sensitive && <span className="hint">{lang === "en" ? "Optional. Only the board can see it; it helps in an emergency." : "Opsional. Hanya dilihat pengurus; membantu saat darurat."}</span>}
      {error && <p className="err" role="alert"><Icon name="alert" size="s" />{error}</p>}
    </div>
  );
}
