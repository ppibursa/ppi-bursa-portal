import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Loading, MemberShell } from "../components/MemberShell";
import { NextStep } from "../components/NextStep";
import { api, errorText, ApiError } from "../lib/api";
import { FIELDS, GROUPS, displayValue, recordValue } from "../lib/fields";
import { useLang, useT } from "../lib/i18n";
import { useMe } from "./useMe";

export default function Review() {
  const tr = useT();
  const { lang } = useLang();
  const nav = useNavigate();
  const { me, error } = useMe();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (error) return <MemberShell line="m" station={1}><div className="notice bad"><Icon name="alert" /><span>{errorText(error, lang)}</span></div></MemberShell>;
  if (!me) return <MemberShell line="m" station={1}><Loading /></MemberShell>;

  const rec = me.member;
  const missing = FIELDS.filter((f) => f.important && !recordValue(rec, f.key));
  const first = rec.full_name.split(" ")[0];

  async function confirm() {
    setBusy(true); setErr(null);
    try { await api.confirm(); nav("/m/tersimpan", { state: { changed: [] } }); }
    catch (e) { setErr(errorText(e instanceof ApiError ? e.code : "network", lang)); setBusy(false); }
  }

  return (
    <MemberShell line="m" station={1} period={me.period}
      actions={<>
        <button className="btn ghost" onClick={() => nav("/m/ubah")}><Icon name="edit" />{tr("Ubah data", "Edit data")}</button>
        <button className={"btn" + (busy ? " loading" : "")} onClick={confirm}><Icon name="check" />{tr("Semua benar, lanjut", "All correct, continue")}</button>
      </>}>
      <h1>{tr(`Halo, ${first}.`, `Hello, ${first}.`)}<br /><span className="soft">{tr("Periksa data Anda", "Check your data")}</span></h1>
      <p className="lede">{tr("Semua kolom bisa Anda ubah sendiri. Jika semuanya masih benar, tekan Semua benar, lanjut.", "You can change every field yourself. If everything is still right, press All correct, continue.")}</p>
      {me.confirmed_at && <div className="notice ok gap"><Icon name="check" /><span>{tr(`Anda sudah memeriksa data untuk periode ${me.period}. Anda tetap bisa memperbaruinya.`, `You already checked your data for period ${me.period}. You can still update it.`)}</span></div>}
      {missing.length > 0 && (
        <div className="notice warn gap"><Icon name="alert" /><span>
          <b>{tr(`${missing.length} data penting belum diisi:`, `${missing.length} important field${missing.length > 1 ? "s are" : " is"} empty:`)}</b>{" "}
          {missing.map((f) => f.label[lang]).join(", ")}. {tr("Tekan Isi sekarang di baris yang ditandai.", "Press Fill in now on the highlighted row.")}
        </span></div>
      )}
      {err && <p className="err gap"><Icon name="alert" size="s" />{err}</p>}
      {GROUPS.map((g, gi) => (
        <section className="group" key={g.key}>
          <h2>{g.label[lang]}<span className="gn">{gi + 1}/{GROUPS.length}</span></h2>
          <dl>
            {FIELDS.filter((f) => f.group === g.key).map((f) => {
              const v = displayValue(rec, f, lang, me.institutions);
              const miss = !v && f.important;
              return (
                <div className={"row" + (miss ? " miss" : "")} key={f.key}>
                  <dt>{f.label[lang]}</dt>
                  <dd>
                    {v ? (f.type === "identifier" || f.type === "tel" ? <span className="mono">{v}</span> : v)
                      : miss ? <><span>{tr("Belum diisi", "Not filled in")}</span><button type="button" onClick={() => nav(`/m/ubah?isi=${f.key}`)}>{tr("Isi sekarang", "Fill in now")}</button></>
                      : <span className="none">—</span>}
                    {f.key === "kemlu_reported" && rec.kemlu_reported !== "yes" && (
                      <><br /><a href="https://peduliwni.kemlu.go.id" target="_blank" rel="noopener noreferrer" style={{ fontSize: 14, fontWeight: 600 }}>{tr("Lapor diri di peduliwni.kemlu.go.id", "Report at peduliwni.kemlu.go.id")} <Icon name="ext" size="s" /></a></>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      ))}
      <p className="hint gap"><Icon name="eye" size="s" /> {tr("Agama, golongan darah, dan alergi hanya dilihat pengurus.", "Religion, blood type and allergies are visible to the board only.")}</p>
      <NextStep>
        <b>{tr("Semua benar, lanjut", "All correct, continue")}</b>{tr(` mencatat bahwa Anda sudah memeriksa data untuk periode ${me.period}, lalu membawa Anda ke status studi. Pilih `, ` records that you checked your data for period ${me.period}, then takes you to your study status. Choose `)}<b>{tr("Ubah data", "Edit data")}</b>{tr(" jika ada yang perlu diperbaiki.", " if anything needs fixing.")}
      </NextStep>
    </MemberShell>
  );
}
