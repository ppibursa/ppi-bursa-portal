import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FieldInput } from "../components/FieldInput";
import { Icon } from "../components/Icon";
import { Loading, MemberShell } from "../components/MemberShell";
import { NextStep } from "../components/NextStep";
import { ApiError, api, errorText } from "../lib/api";
import { FIELDS, GROUPS, recordValue } from "../lib/fields";
import { fromDMY, toDMY } from "../lib/format";
import { useLang, useT } from "../lib/i18n";
import { useMe } from "./useMe";

export default function Edit() {
  const tr = useT();
  const { lang } = useLang();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const focus = params.get("isi");
  const { me } = useMe();
  const [form, setForm] = useState<Record<string, string> | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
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

  if (!me || !initial) return <MemberShell line="m" station={1}><Loading /></MemberShell>;
  const values = form ?? initial;
  const set = (k: string, v: string) => setForm({ ...values, [k]: v });

  async function save() {
    const changes: Record<string, string> = {};
    const e: Record<string, string> = {};
    for (const f of FIELDS) {
      const v = values[f.key].trim();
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
        if (!iso) { e[f.key] = tr("Tulis tanggal sebagai hh/bb/tttt, misalnya 14/04/2003.", "Write the date as dd/mm/yyyy, e.g. 14/04/2003."); continue; }
        if (iso !== recordValue(me!.member, f.key)) changes[f.key] = iso;
        continue;
      }
      if (f.key === "full_name" && !v) { e[f.key] = errorText("name_required", lang); continue; }
      if (f.type === "email" && v && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v)) { e[f.key] = errorText("invalid_email", lang); continue; }
      if (v !== initial![f.key]) changes[f.key] = v;
    }
    setErrs(e);
    if (Object.keys(e).length) {
      setErr(tr("Periksa kolom yang ditandai merah.", "Check the fields marked in red."));
      setTimeout(() => document.querySelector<HTMLElement>(".invalid")?.focus(), 50);
      return;
    }
    setBusy(true); setErr(null);
    try {
      const r = await api.save(changes);
      nav("/m/tersimpan", { state: { changed: r.changed } });
    } catch (e2) {
      const code = e2 instanceof ApiError ? e2.code : "network";
      setErr(errorText(code, lang));
      setBusy(false);
    }
  }

  return (
    <MemberShell line="m" station={1} period={me.period}
      actions={<>
        <button className="btn ghost" onClick={() => nav("/m/data")}>{tr("Batal", "Cancel")}</button>
        <button className={"btn" + (busy ? " loading" : "")} onClick={save}><Icon name="check" />{tr("Simpan perubahan", "Save changes")}</button>
      </>}>
      <h1>{tr("Ubah data", "Edit your data")}</h1>
      <p className="lede">{tr("Ubah kolom yang perlu diperbaiki. Semua perubahan langsung tersimpan saat Anda menekan Simpan perubahan.", "Change the fields that need fixing. Everything is saved the moment you press Save changes.")}</p>
      {err && <div className="notice bad gap" role="alert"><Icon name="alert" /><span>{err}</span></div>}
      {GROUPS.map((g, gi) => (
        <section className="group" key={g.key}>
          <h2>{g.label[lang]}<span className="gn">{gi + 1}/{GROUPS.length}</span></h2>
          {FIELDS.filter((f) => f.group === g.key).map((f) => (
            <div className="efield" key={f.key}>
              <FieldInput f={f} value={values[f.key]} onChange={(v) => set(f.key, v)} error={errs[f.key]}
                current={f.type === "identifier" ? recordValue(me.member, f.key) : undefined}
                institutions={me.institutions} required={f.key === "full_name"} autoFocus={focus === f.key} />
            </div>
          ))}
        </section>
      ))}
      <NextStep>
        {tr("Setelah ", "After ")}<b>{tr("Simpan perubahan", "Save changes")}</b>{tr(", Anda melihat ringkasan yang berubah. Perubahan nama, tanggal lahir, email, WhatsApp, paspor, dan TC Kimlik juga diberitahukan ke pengurus sebagai pengaman. Paspor baru langsung bisa dipakai untuk masuk.", ", you'll see a summary of what changed. Changes to your name, birth date, email, WhatsApp, passport and TC Kimlik are also reported to the board as a safeguard. A new passport number works for signing in straight away.")}
      </NextStep>
    </MemberShell>
  );
}
