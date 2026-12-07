import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ConfirmSheet } from "../components/ConfirmSheet";
import { FieldInput } from "../components/FieldInput";
import { Icon } from "../components/Icon";
import { Loading, MemberShell } from "../components/MemberShell";
import { NextStep } from "../components/NextStep";
import { useToast } from "../components/Toast";
import { ApiError, api, errorText } from "../lib/api";
import { canonicalStudy, cascade } from "../lib/catalog";
import { FIELDS, GROUPS, isAnswered, missingRequired, recordValue } from "../lib/fields";
import { fromDMY, toDMY } from "../lib/format";
import { useLang, useT } from "../lib/i18n";
import { useMe } from "./useMe";

/** One page: the member's record as editable fields. Continue stays off until every starred field is filled,
 *  then a sheet reads everything back before it is saved. */
export default function Review() {
  const tr = useT();
  const { lang } = useLang();
  const nav = useNavigate();
  const toast = useToast();
  const { me, error } = useMe();
  const [form, setForm] = useState<Record<string, string> | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<{ changes: Record<string, string> } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const initial = useMemo(() => {
    if (!me) return null;
    const o: Record<string, string> = {};
    for (const f of FIELDS) {
      if (f.type === "identifier") o[f.key] = "";
      else if (f.type === "date") o[f.key] = toDMY(recordValue(me.member, f.key));
      else o[f.key] = recordValue(me.member, f.key);
    }
    return o;
  }, [me]);

  if (error) return <MemberShell line="m" station={1}><div className="notice bad"><Icon name="alert" /><span>{errorText(error, lang)}</span></div></MemberShell>;
  if (!me || !initial) return <MemberShell line="m" station={1}><Loading /></MemberShell>;

  const rec = me.member;
  const values = form ?? initial;
  const set = (k: string, v: string) => { setForm(cascade(values, k, v, me.institutions)); if (errs[k]) setErrs({ ...errs, [k]: "" }); };
  // Faculty/department as they will be saved: "IIBF" → "İktisadi ve İdari Bilimler Fakültesi" and so on.
  const clean = canonicalStudy(values, me.institutions);
  const missing = missingRequired(values, rec);
  const first = rec.full_name.split(" ")[0];
  const changedKeys = new Set(FIELDS.filter((f) => (clean[f.key] ?? "").trim() !== (initial[f.key] ?? "").trim()).map((f) => f.key));
  const focusField = (k: string) => {
    const el = document.getElementById("f-" + k);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    setTimeout(() => el?.focus({ preventScroll: true }), 250);
  };

  /** Checks formats and collects what changed; opens the confirmation sheet when all is well. */
  function review() {
    const changes: Record<string, string> = {};
    const e: Record<string, string> = {};
    for (const f of FIELDS) {
      const v = (clean[f.key] ?? "").trim();
      if (f.type === "identifier") {
        if (!v) continue;
        const n = v.toUpperCase().replace(/[^0-9A-Z]/g, "");
        if (f.key === "tc_kimlik" && !/^\d{11}$/.test(n)) { e[f.key] = errorText("invalid_tc", lang); continue; }
        if (f.key === "passport" && !/^[A-Z0-9]{6,9}$/.test(n)) { e[f.key] = errorText("invalid_passport", lang); continue; }
        changes[f.key] = n;
        continue;
      }
      if (f.type === "date") {
        if (!v) { if (initial![f.key]) changes[f.key] = ""; continue; }
        const iso = fromDMY(v);
        if (!iso) { e[f.key] = tr("Tulis tanggal sebagai hh/bb/tttt, misalnya 01/12/2000.", "Write the date as dd/mm/yyyy, e.g. 01/12/2000."); continue; }
        if (iso !== recordValue(rec, f.key)) changes[f.key] = iso;
        continue;
      }
      if (f.type === "email" && v && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v)) { e[f.key] = errorText("invalid_email", lang); continue; }
      if (v !== (initial![f.key] ?? "").trim()) changes[f.key] = v;
    }
    setErrs(e);
    const bad = Object.keys(e);
    if (bad.length) { focusField(bad[0]); return; }
    setErr(null);
    setPending({ changes });
  }

  async function save() {
    if (!pending) return;
    setBusy(true); setErr(null);
    try {
      const r = await api.save(pending.changes);
      const n = r.changed.length;
      toast(n ? tr(`Data tersimpan · ${n} kolom diperbarui`, `Saved · ${n} field${n > 1 ? "s" : ""} updated`) : tr("Data dikonfirmasi benar", "Data confirmed as correct"), "check");
      nav("/m/status");
    } catch (e2) {
      setErr(errorText(e2 instanceof ApiError ? e2.code : "network", lang));
      setBusy(false);
    }
  }

  const n = missing.length;
  return (
    <MemberShell line="m" station={1} period={me.period}
      actions={
        <button className="btn" disabled={n > 0} onClick={review}>
          {n > 0 ? <>{tr(`Lengkapi ${n} kolom wajib dulu`, `Fill in ${n} required field${n > 1 ? "s" : ""} first`)}</>
            : <>{tr("Periksa ringkasan & lanjut", "Review summary & continue")}<Icon name="arrowR" /></>}
        </button>
      }>
      <h1>{tr(`Halo, ${first}.`, `Hello, ${first}.`)}<br /><span className="soft">{tr("Periksa & lengkapi data Anda", "Check and complete your data")}</span></h1>
      <p className="lede">{tr("Semua kolom bisa langsung diubah: ketuk kolom yang perlu diperbaiki. Kolom bertanda * wajib diisi.", "Every field can be changed right here: tap the one that needs fixing. Fields marked * are required.")}</p>
      {me.confirmed_at && <div className="notice ok gap"><Icon name="check" /><span>{tr(`Anda sudah memeriksa data untuk periode ${me.period}. Anda tetap bisa memperbaruinya.`, `You already checked your data for period ${me.period}. You can still update it.`)}</span></div>}
      {n > 0 && (
        <div className="notice warn gap" role="status"><Icon name="alert" /><span>
          <b>{tr(`${n} kolom wajib belum diisi:`, `${n} required field${n > 1 ? "s are" : " is"} empty:`)}</b>{" "}
          {missing.map((f, i) => (
            <span key={f.key}>{i > 0 && ", "}<button type="button" className="linkish" onClick={() => focusField(f.key)}>{f.label[lang]}</button></span>
          ))}
        </span></div>
      )}
      {GROUPS.map((g, gi) => (
        <section className="group" key={g.key}>
          <h2>{g.label[lang]}<span className="gn">{gi + 1}/{GROUPS.length}</span></h2>
          {FIELDS.filter((f) => f.group === g.key).map((f) => {
            const miss = !!f.required && !isAnswered(f, values, rec);
            return (
              <div className={"efield ed" + (miss ? " miss" : "")} key={f.key}>
                <span className="ed-cue" aria-hidden="true"><Icon name="edit" size="s" />{miss ? tr("Isi", "Fill in") : changedKeys.has(f.key) ? tr("Diubah", "Changed") : tr("Ubah", "Edit")}</span>
                <FieldInput f={f} value={values[f.key]} onChange={(v) => set(f.key, v)} error={errs[f.key]}
                  current={f.type === "identifier" ? recordValue(rec, f.key) : undefined}
                  institutions={me.institutions} values={values} required={!!f.required} />
                {f.key === "kemlu_reported" && values.kemlu_reported !== "yes" && (
                  <a className="hint" href="https://peduliwni.kemlu.go.id" target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", gap: 4, marginTop: 6, fontWeight: 600 }}>
                    {tr("Lapor diri di peduliwni.kemlu.go.id", "Report at peduliwni.kemlu.go.id")} <Icon name="ext" size="s" /></a>
                )}
              </div>
            );
          })}
        </section>
      ))}
      <p className="hint gap"><Icon name="eye" size="s" /> {tr("Agama, golongan darah, dan alergi hanya dilihat pengurus.", "Religion, blood type and allergies are visible to the board only.")}</p>
      <NextStep>
        {n > 0
          ? <>{tr("Tombol di bawah aktif setelah semua kolom bertanda * terisi. ", "The button below turns on once every field marked * is filled. ")}</>
          : null}
        <b>{tr("Periksa ringkasan & lanjut", "Review summary & continue")}</b>{tr(" menampilkan seluruh data Anda sekali lagi. Setelah Anda menekan ", " shows all your data once more. After you press ")}<b>{tr("Ya, simpan & lanjut", "Yes, save & continue")}</b>{tr(", data tersimpan dan Anda lanjut ke status studi. Perubahan nama, tanggal lahir, email, WhatsApp, paspor, dan TC Kimlik juga diberitahukan ke pengurus.", ", your data is saved and you go on to your study status. Changes to name, birth date, email, WhatsApp, passport and TC Kimlik are also reported to the board.")}
      </NextStep>
      {pending && (
        <ConfirmSheet values={clean} onFile={rec} institutions={me.institutions} changed={changedKeys}
          title={tr("Apakah data Anda sudah benar?", "Is your data correct?")}
          lede={changedKeys.size
            ? tr(`${changedKeys.size} kolom diubah dan ditandai. Periksa sekali lagi sebelum disimpan.`, `${changedKeys.size} field${changedKeys.size > 1 ? "s" : ""} changed and marked. Check once more before saving.`)
            : tr("Tidak ada yang diubah. Periksa sekali lagi bahwa semuanya masih benar.", "Nothing changed. Check once more that everything is still right.")}
          confirmLabel={tr("Ya, simpan & lanjut", "Yes, save & continue")} busy={busy} error={err}
          onBack={() => setPending(null)} onConfirm={save} />
      )}
    </MemberShell>
  );
}
