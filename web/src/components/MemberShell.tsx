import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { LangToggle, useT } from "../lib/i18n";
import { Emblem, Lockup } from "./Brand";
import { Icon } from "./Icon";

export type Line = "m" | "b" | "a";
type Step = { t: [string, string]; d: [string, string] };
const STEPS: Record<Line, Step[]> = {
  m: [
    { t: ["Masuk", "Sign in"], d: ["Nomor paspor atau TC Kimlik", "Passport or TC Kimlik number"] },
    { t: ["Periksa data", "Check data"], d: ["Ubah yang berubah", "Change what changed"] },
    { t: ["Status studi", "Study status"], d: ["Kuliah, lulus, atau pindah", "Studying, graduated or moved"] },
    { t: ["Pembayaran Kas", "Pay"], d: ["Transfer & bukti", "Transfer & proof"] },
    { t: ["Selesai", "Done"], d: ["Ringkasan", "Summary"] },
  ],
  b: [
    { t: ["Formulir", "Form"], d: ["Data diri", "Your details"] },
    { t: ["Berkas", "Files"], d: ["Surat keterangan & Pembayaran Kas", "Certificate & contribution"] },
    { t: ["Terkirim", "Sent"], d: ["Diperiksa pengurus", "Board review"] },
  ],
  a: [
    { t: ["Laporan", "Report"], d: ["Kontak Anda", "Your contact"] },
    { t: ["Terkirim", "Sent"], d: ["Pengurus menghubungi", "The board replies"] },
  ],
};
const TITLE: Record<Line, [string, string]> = {
  m: ["Cek data & Pembayaran Kas", "Data check & contribution"],
  b: ["Pendaftaran anggota baru", "New member registration"],
  a: ["Bantuan pengurus", "Help from the board"],
};

export function MemberShell({ line, station = 0, skip = [], period, actions, children }: {
  /** Omit `line` for the start page: no step bar, one centred column. */
  line?: Line; station?: number; skip?: number[]; period?: string; actions?: ReactNode; children: ReactNode;
}) {
  const tr = useT();
  const mainRef = useRef<HTMLElement>(null);
  const steps = line ? STEPS[line] : [];
  const name = line ? tr(...steps[station].t) : tr("Beranda", "Home");
  const state = (i: number) => (skip.includes(i) ? "skip" : i < station ? "done" : i === station ? "now" : "");

  useEffect(() => {
    document.title = `${name} · PPI Bursa`;
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [line, station, name]);

  return (
    <div className={"member-app" + (line ? "" : " home")}>
      <header className="band">
        <div className="band-in">
          <Link className="wordmark" to="/"><Lockup /></Link>
          {period ? <span className="chip">{tr("PERIODE", "PERIOD")} {period}</span> : <span style={{ marginLeft: "auto" }} />}
          <LangToggle />
        </div>
        {line && <div className="progress" aria-hidden="true">
          <div className="progress-in">
            <div className="progress-txt"><b>{name}</b><span className="desc">· {tr(...steps[station].d)}</span>
              <span className="count">{tr("LANGKAH", "STEP")} {station + 1}/{steps.length}</span></div>
            <div className="segments">{steps.map((_, i) => <i key={i} className={state(i)} />)}</div>
          </div>
        </div>}
      </header>
      <div className="journey">
        {line && <nav className="steps" aria-label={tr(...TITLE[line])}>
          <div className="steps-in">
          <p className="steps-h">{tr(...TITLE[line])}</p>
          <ol>
            {steps.map((s, i) => (
              <li key={i} className={state(i)} aria-current={i === station ? "step" : undefined}>
                <span className="num">{state(i) === "done" ? <Icon name="check" /> : String(i + 1).padStart(2, "0")}</span>
                <span><b>{tr(...s.t)}</b><small>{state(i) === "skip" ? tr("Dilewati", "Skipped") : tr(...s.d)}</small></span>
              </li>
            ))}
          </ol>
          </div>
        </nav>}
        <main className="content" ref={mainRef} tabIndex={-1} style={{ outline: "none" }}>
          {line && <p className="sr">{tr(`Langkah ${station + 1} dari ${steps.length}: ${name}`, `Step ${station + 1} of ${steps.length}: ${name}`)}</p>}
          <div className="screen" key={`${line ?? "home"}${station}`}>{children}</div>
        </main>
      </div>
      <p className="foot"><Emblem size={36} decorative /><span>{tr("PPI Bursa · Perhimpunan Pelajar Indonesia di Bursa, Türkiye.", "PPI Bursa · Indonesian Students' Association in Bursa, Türkiye.")}</span></p>
      {actions && <div className="actions"><div className="actions-in">{actions}</div></div>}
    </div>
  );
}

export function Loading() {
  return <div className="center-load"><div className="spinner" aria-label="Loading" /></div>;
}
