import { useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Loading, MemberShell } from "../components/MemberShell";
import { NextStep } from "../components/NextStep";
import { fieldLabel } from "../lib/fields";
import { fmtDate } from "../lib/format";
import { useLang, useT } from "../lib/i18n";
import { useMe } from "./useMe";

export default function Saved() {
  const tr = useT();
  const { lang } = useLang();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { changed?: string[] } };
  const changed = loc.state?.changed ?? [];
  const { me } = useMe();
  if (!me) return <MemberShell line="m" station={1}><Loading /></MemberShell>;
  return (
    <MemberShell line="m" station={1} period={me.period}
      actions={<button className="btn" onClick={() => nav("/m/status")}>{tr("Lanjut ke status studi", "Continue to study status")}<Icon name="arrowR" /></button>}>
      <h1>{tr("Data Anda sudah tercatat", "Your data is recorded")}</h1>
      <div className="terminus gap-l"><span className="ring"><Icon name="check" /></span><div>
        <b>{tr(`Diperiksa untuk periode ${me.period}`, `Checked for period ${me.period}`)}</b><br />
        <span className="hint">{fmtDate(me.confirmed_at ?? new Date().toISOString(), lang)}</span>
      </div></div>
      {changed.length > 0 ? (
        <section className="group">
          <h2>{tr(`Diperbarui · ${changed.length}`, `Updated · ${changed.length}`)}</h2>
          <ul className="summary">{changed.map((k) => <li key={k}><span className="dot f" /><div><b>{fieldLabel(k, lang)}</b></div></li>)}</ul>
        </section>
      ) : <p className="gap">{tr("Tidak ada perubahan. Semua data dikonfirmasi benar.", "No changes. All data confirmed as correct.")}</p>}
      <NextStep>{tr("Langkah berikutnya: pilih status studi Anda tahun ini (masih kuliah, sudah lulus, atau pindah dari Bursa).", "Next: choose your study status for this year (still studying, graduated, or moved away from Bursa).")}</NextStep>
    </MemberShell>
  );
}
