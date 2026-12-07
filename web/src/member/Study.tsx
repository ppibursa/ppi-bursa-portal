import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Loading, MemberShell } from "../components/MemberShell";
import { NextStep } from "../components/NextStep";
import { Upload, type Uploaded } from "../components/Upload";
import { ApiError, api, errorText } from "../lib/api";
import { useLang, useT } from "../lib/i18n";
import { useMe } from "./useMe";

type S = "still" | "grad" | "left";

export default function Study() {
  const tr = useT();
  const { lang } = useLang();
  const nav = useNavigate();
  const { me } = useMe();
  const [status, setStatus] = useState<S>("still");
  const [d, setD] = useState({ graduation_year: String(new Date().getFullYear()), current_job: "", left_city: "", left_reason: "" });
  const [cert, setCert] = useState<Uploaded | null>(null);
  const [diploma, setDiploma] = useState<Uploaded | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (me?.member.lifecycle === "alumni") setStatus("grad");
    if (me?.member.lifecycle === "left") setStatus("left");
  }, [me]);

  if (!me) return <MemberShell line="m" station={2}><Loading /></MemberShell>;
  const hasCert = me.files.some((f) => f.kind === "student_card" && f.period === me.period);
  const certRequired = me.student_card_required && !hasCert;

  async function next() {
    if (status === "still" && certRequired && !cert) { setErr(tr("Unggah surat keterangan mahasiswa dulu.", "Upload your student certificate first.")); return; }
    setBusy(true); setErr(null);
    try {
      await api.study(status, status === "grad" ? { graduation_year: d.graduation_year, current_job: d.current_job, diploma_file: diploma?.fileId ?? null }
        : status === "left" ? { left_city: d.left_city, left_reason: d.left_reason } : {});
      nav(status === "still" ? "/m/bayar" : "/m/selesai", { state: { study: status, cert: !!cert } });
    } catch (e) { setErr(errorText(e instanceof ApiError ? e.code : "network", lang)); setBusy(false); }
  }

  const opt = (v: S, title: string, desc: string) => (
    <label className="choice"><input type="radio" name="study" checked={status === v} onChange={() => setStatus(v)} /><span className="mark" />
      <span><b>{title}</b><span className="d">{desc}</span></span></label>
  );
  const years = Array.from({ length: 8 }, (_, i) => String(new Date().getFullYear() - i));

  return (
    <MemberShell line="m" station={2} skip={status === "still" ? [] : [3]} period={me.period}
      actions={<>
        <button className="btn ghost" onClick={() => nav("/m/data")} aria-label={tr("Kembali", "Back")}><Icon name="arrowL" /></button>
        <button className={"btn" + (busy ? " loading" : "")} onClick={next}>
          {status === "still" ? <>{tr("Simpan & lanjut ke pembayaran", "Save & go to payment")}<Icon name="arrowR" /></> : <><Icon name="check" />{tr("Simpan status & selesai", "Save status & finish")}</>}
        </button>
      </>}>
      <h1>{tr("Status studi Anda", "Your study status")}</h1>
      <p className="lede">{tr("Pilih yang sesuai untuk tahun ini.", "Choose what applies this year.")}</p>
      <div className="choices gap-l">
        {opt("still", tr("Masih kuliah di Bursa", "Still studying in Bursa"), tr("Lanjut ke surat keterangan mahasiswa dan iuran.", "Continue to the student certificate and contribution."))}
        {opt("grad", tr("Sudah lulus", "Graduated"), tr("Anda pindah ke daftar alumni PPI Bursa.", "You move to the PPI Bursa alumni list."))}
        {opt("left", tr("Pindah kota atau keluar dari Bursa", "Moved city or left Bursa"), tr("Anda pindah ke daftar anggota yang pindah.", "You move to the moved-away list."))}
      </div>

      {status === "still" && (
        <section className="fsec">
          {hasCert && !cert ? <div className="notice ok"><Icon name="check" /><span>{tr("Surat keterangan mahasiswa periode ini sudah ada. Unggah lagi hanya jika ada yang baru.", "This period's student certificate is already on file. Upload again only if you have a newer one.")}</span></div> : null}
          <div className={hasCert ? "gap" : ""}>
            <Upload label={tr("Surat keterangan mahasiswa (Öğrenci Belgesi)", "Student certificate (Öğrenci Belgesi)")}
              desc={tr("Unduh dari e-Devlet atau bagian kemahasiswaan kampus. Dokumen bertanggal tahun ini.", "Download it from e-Devlet or your student affairs office. It must be dated this year.")}
              required={certRequired} opts={{ scope: "member", kind: "student_card" }} value={cert} onChange={setCert} />
          </div>
        </section>
      )}
      {status === "grad" && (
        <section className="fsec">
          <h2><Icon name="cap" />{tr("Data kelulusan", "Graduation details")}</h2>
          <div className="two">
            <div className="field"><label className="label" htmlFor="gy">{tr("Tahun lulus", "Graduation year")}</label>
              <select id="gy" className="select" value={d.graduation_year} onChange={(e) => setD({ ...d, graduation_year: e.target.value })}>{years.map((y) => <option key={y}>{y}</option>)}</select></div>
            <div className="field"><label className="label" htmlFor="job">{tr("Pekerjaan sekarang", "Current job")} <span className="opt">· {tr("opsional", "optional")}</span></label>
              <input id="job" className="input" value={d.current_job} placeholder={tr("Misalnya: lanjut S-2, bekerja di …", "E.g. master's degree, working at …")} onChange={(e) => setD({ ...d, current_job: e.target.value })} /></div>
          </div>
          <div className="gap"><Upload label={tr("Ijazah atau surat kelulusan", "Diploma or graduation letter")} opts={{ scope: "member", kind: "diploma" }} value={diploma} onChange={setDiploma} /></div>
        </section>
      )}
      {status === "left" && (
        <section className="fsec">
          <h2><Icon name="pin" />{tr("Data kepindahan", "Moving details")}</h2>
          <div className="two">
            <div className="field"><label className="label" htmlFor="city">{tr("Kota baru", "New city")}</label>
              <input id="city" className="input" value={d.left_city} placeholder={tr("Misalnya: İstanbul atau Jakarta", "E.g. İstanbul or Jakarta")} onChange={(e) => setD({ ...d, left_city: e.target.value })} /></div>
            <div className="field"><label className="label" htmlFor="reason">{tr("Alasan", "Reason")}</label>
              <select id="reason" className="select" value={d.left_reason} onChange={(e) => setD({ ...d, left_reason: e.target.value })}>
                <option value="">{tr("Pilih…", "Choose…")}</option>
                <option value="Pindah kampus atau kota">{tr("Pindah kampus atau kota", "Changed university or city")}</option>
                <option value="Kembali ke Indonesia">{tr("Kembali ke Indonesia", "Returned to Indonesia")}</option>
                <option value="Berhenti studi">{tr("Berhenti studi", "Stopped studying")}</option>
              </select></div>
          </div>
        </section>
      )}
      {err && <div className="notice bad gap" role="alert"><Icon name="alert" /><span>{err}</span></div>}
      <NextStep>
        {status === "still"
          ? tr("Setelah ini Anda melihat rekening tujuan dan kode referensi iuran khusus untuk Anda.", "Next you'll see the bank account and your personal contribution reference code.")
          : tr("Status Anda langsung berubah dan pengurus diberi tahu. Iuran untuk alumni dan anggota yang pindah diputuskan pengurus, jadi langkah pembayaran dilewati.", "Your status changes straight away and the board is notified. The board decides on contributions for alumni and members who moved, so the payment step is skipped.")}
      </NextStep>
    </MemberShell>
  );
}
