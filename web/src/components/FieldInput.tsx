import { useState } from "react";
import { departmentsOf, facultiesOf, matchDepartment, matchFaculty } from "../lib/catalog";
import type { FieldDef } from "../lib/fields";
import { useLang } from "../lib/i18n";
import { Icon } from "./Icon";

const OWN = "__own";

/** A–Z dropdown with "Lainnya (tulis sendiri)" at the end, which opens a text box for the member's own answer.
 *  A stored value that stands for a list entry ("IIBF", "HI", "Fen Edebiyat") shows that entry; one that does
 *  not opens straight in the text box, so nothing is lost. */
function ListOrOwn({ id, list, resolve, value, onChange, invalid, required, autoFocus, noun, lang }: {
  id: string; list: string[]; resolve: (v: string) => string | undefined; value: string; onChange: (v: string) => void; invalid: boolean;
  required?: boolean; autoFocus?: boolean; noun: [string, string]; lang: "id" | "en";
}) {
  const hit = resolve(value);
  const [own, setOwn] = useState(!!value && !hit);
  const [typed, setTyped] = useState(false);
  const t = (a: string, b: string) => (lang === "en" ? b : a);
  return (
    <>
      <select id={id} className={"select" + (invalid && !own ? " invalid" : "")} value={own ? OWN : hit ?? ""} autoFocus={autoFocus} aria-required={required || undefined}
        onChange={(e) => {
          const v = e.target.value;
          if (v === OWN) { setOwn(true); setTyped(true); onChange(""); } else { setOwn(false); onChange(v); }
        }}>
        <option value="">{t("Pilih…", "Choose…")}</option>
        {list.map((x) => <option key={x} value={x}>{x}</option>)}
        <option value={OWN}>{t("Lainnya (tulis sendiri)", "Other (type your own)")}</option>
      </select>
      {own && (
        <input id={id + "-own"} className={"input" + (invalid ? " invalid" : "")} value={value} autoFocus={typed} aria-required={required || undefined}
          aria-label={t(`Tulis ${noun[0]} Anda`, `Type your ${noun[1]}`)} placeholder={t(`Tulis nama ${noun[0]} Anda`, `Type your ${noun[1]} name`)}
          onChange={(e) => onChange(e.target.value)} />
      )}
    </>
  );
}

/** One editable field, rendered from its definition. `value` is the form value (string).
 *  `values` (the whole form) lets Fakultas and Jurusan offer the lists for the chosen institution and faculty. */
export function FieldInput({ f, value, onChange, error, current, institutions, values, required, autoFocus }: {
  f: FieldDef; value: string; onChange: (v: string) => void; error?: string; current?: string;
  institutions?: { id: string; name: string }[]; values?: Record<string, string>; required?: boolean; autoFocus?: boolean;
}) {
  const { lang } = useLang();
  const id = "f-" + f.key;
  const cls = (base: string) => base + (error ? " invalid" : "");
  const thisYear = new Date().getFullYear();
  let control;
  let hint = f.hint;
  switch (f.type) {
    case "faculty":
    case "department": {
      const inst = institutions?.find((i) => i.id === values?.institution_id)?.name;
      const facs = facultiesOf(inst);
      const list = f.type === "faculty" ? facs : departmentsOf(inst, values?.faculty);
      const resolve = f.type === "faculty" ? (v: string) => matchFaculty(inst, v) : (v: string) => matchDepartment(inst, values?.faculty, v);
      const noun: [string, string] = f.type === "faculty" ? ["fakultas", "faculty"] : ["jurusan", "department"];
      if (f.type === "department" && facs.length && !(values?.faculty ?? "").trim()) {
        control = (
          <select id={id} className={cls("select")} disabled aria-required={required || undefined}>
            <option>{lang === "en" ? "Choose the faculty first" : "Pilih fakultas dulu"}</option>
          </select>
        );
      } else if (list.length) {
        // Remount when the list changes (new institution or faculty) so the own-input state starts fresh.
        control = <ListOrOwn key={list.join("|")} id={id} list={list} resolve={resolve} value={value} onChange={onChange} invalid={!!error}
          required={required} autoFocus={autoFocus} noun={noun} lang={lang} />;
      } else {
        hint = undefined;   // no list for this institution or faculty: plain own input
        control = <input id={id} className={cls("input")} value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} aria-required={required || undefined}
          placeholder={lang === "en" ? `Type your ${noun[1]}` : `Tulis ${noun[0]} Anda`} />;
      }
      break;
    }
    case "select":
      control = (
        <select id={id} className={cls("select")} value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} aria-required={required || undefined}>
          <option value="">{lang === "en" ? "Choose…" : "Pilih…"}</option>
          {f.opts!.map((o) => <option key={o.v} value={o.v}>{o.l[lang]}</option>)}
        </select>
      );
      break;
    case "institution":
      control = (
        <select id={id} className={cls("select")} value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} aria-required={required || undefined}>
          <option value="">{lang === "en" ? "Choose…" : "Pilih…"}</option>
          {(institutions ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      );
      break;
    case "year":
      control = (
        <select id={id} className={cls("select")} value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} aria-required={required || undefined}>
          <option value="">{lang === "en" ? "Choose…" : "Pilih…"}</option>
          {Array.from({ length: thisYear - 2004 }, (_, i) => String(thisYear - i)).map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      );
      break;
    case "area":
      control = <textarea id={id} className={cls("textarea")} rows={3} value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} aria-required={required || undefined} />;
      break;
    case "date":
      control = <input id={id} className={cls("input")} inputMode="numeric" maxLength={10} placeholder={lang === "en" ? "dd/mm/yyyy" : "hh/bb/tttt"} value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} aria-required={required || undefined} />;
      break;
    case "identifier":
      control = (
        <input id={id} className={cls("input mono")} autoComplete="off" spellCheck={false} autoCapitalize="characters"
          inputMode={f.key === "tc_kimlik" ? "numeric" : "text"} maxLength={f.key === "tc_kimlik" ? 11 : 12}
          placeholder={current !== undefined ? (lang === "en" ? "Type the new number only if it changed" : "Ketik nomor baru hanya jika berubah") : f.key === "tc_kimlik" ? "9xxxxxxxxxx" : "A12345678"}
          value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} aria-required={required || undefined} />
      );
      break;
    default:
      control = (
        <input id={id} className={cls("input")} type={f.type === "email" ? "email" : f.type === "tel" ? "tel" : "text"}
          autoComplete={f.type === "email" ? "email" : f.type === "tel" ? "tel" : f.key === "full_name" ? "name" : "off"}
          value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} aria-required={required || undefined} />
      );
  }
  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        <span>{f.label[lang]}{required && <span className="req" aria-hidden="true"> *</span>}</span>
        {required ? <span className="tag plain wait">{lang === "en" ? "Required" : "Wajib"}</span>
          : <span className="opt">· {lang === "en" ? "optional" : "opsional"}</span>}
      </label>
      {control}
      {f.type === "identifier" && current !== undefined && (
        <span className="hint">{current ? (lang === "en" ? `On file: •••• ${current}` : `Tercatat: •••• ${current}`) : (lang === "en" ? "Not on file yet" : "Belum tercatat")}</span>
      )}
      {hint && <span className="hint">{hint[lang]}</span>}
      {f.sensitive && <span className="hint">{required
        ? (lang === "en" ? "Only the board can see it; it helps in an emergency." : "Hanya dilihat pengurus; membantu saat darurat.")
        : (lang === "en" ? "Optional. Only the board can see it; it helps in an emergency." : "Opsional. Hanya dilihat pengurus; membantu saat darurat.")}</span>}
      {error && <p className="err" role="alert"><Icon name="alert" size="s" />{error}</p>}
    </div>
  );
}
