import type { CSSProperties } from "react";
import { Link, useLocation } from "react-router-dom";
import { Icon } from "../components/Icon";
import { MemberShell } from "../components/MemberShell";
import { NextStep } from "../components/NextStep";
import { useT } from "../lib/i18n";

type Path = {
  to: string; icon: string; primary?: boolean;
  k: [string, string]; t: [string, string]; d: [string, string];
  steps: [string, string][]; time: [string, string];
};

const PATHS: Path[] = [
  {
    to: "/masuk", icon: "idcard", primary: true,
    k: ["Sudah terdaftar", "Already a member"],
    t: ["Cek data & bayar iuran", "Check your data & pay"],
    d: ["Untuk anggota PPI Bursa. Masuk dengan nomor paspor atau TC Kimlik.", "For PPI Bursa members. Sign in with your passport or TC Kimlik number."],
    steps: [["Masuk", "Sign in"], ["Data", "Data"], ["Status", "Status"], ["Iuran", "Pay"]],
    time: ["± 3 menit", "≈ 3 min"],
  },
  {
    to: "/daftar", icon: "userPlus",
    k: ["Mahasiswa baru", "New student"],
    t: ["Daftar sebagai anggota", "Register as a member"],
    d: ["Baru tiba di Bursa atau belum pernah terdaftar di PPI Bursa.", "Just arrived in Bursa, or never registered with PPI Bursa."],
    steps: [["Formulir", "Form"], ["Berkas", "Files"], ["Terkirim", "Sent"]],
    time: ["± 5 menit", "≈ 5 min"],
  },
  {
    to: "/bantuan", icon: "lifebuoy",
    k: ["Butuh bantuan", "Need help"],
    t: ["Hubungi pengurus", "Contact the board"],
    d: ["Tidak punya paspor atau TC Kimlik yang tercatat, atau data Anda tidak bisa dibuka.", "No passport or TC Kimlik on file, or your record won't open."],
    steps: [["Kontak", "Contact"], ["Terkirim", "Sent"]],
    time: ["± 1 menit", "≈ 1 min"],
  },
];

/** The start page: three clear paths, one tap each. */
export default function Home() {
  const tr = useT();
  const loc = useLocation() as { state?: { bye?: boolean } };

  return (
    <MemberShell>
      {loc.state?.bye && <div className="notice ok home-notice"><Icon name="check" /><span>{tr("Anda sudah keluar. Sampai jumpa di periode berikutnya!", "You're signed out. See you next period!")}</span></div>}
      <p className="eyebrow">{tr("Portal anggota PPI Bursa", "PPI Bursa member portal")}</p>
      <h1>{tr("Apa yang ingin Anda lakukan?", "What would you like to do?")}</h1>
      <p className="lede">{tr("Pilih satu jalur. Setiap jalur memandu Anda langkah demi langkah sampai selesai.", "Pick one path. Each one guides you step by step until you're done.")}</p>

      <nav className="paths" aria-label={tr("Pilih jalur", "Choose a path")}>
        {PATHS.map((p, i) => (
          <Link key={p.to} to={p.to} className={"path" + (p.primary ? " primary" : "")} style={{ "--i": i } as CSSProperties}>
            <span className="path-top">
              <span className="path-ic" aria-hidden="true"><Icon name={p.icon} /></span>
              <span className="path-k">{tr(...p.k)}</span>
              <span className="path-n mono" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
            </span>
            <b className="path-t">{tr(...p.t)}</b>
            <span className="path-d">{tr(...p.d)}</span>
            <span className="path-foot">
              <span className="path-steps" aria-hidden="true">
                {p.steps.map((s, j) => <span key={j}>{tr(...s)}</span>)}
              </span>
              <span className="path-go">
                <span className="path-time">{tr(...p.time)}</span>
                <span className="path-arrow"><Icon name="arrowR" /></span>
              </span>
            </span>
          </Link>
        ))}
      </nav>

      <NextStep>
        {tr("Ketuk salah satu jalur di atas. Ragu? Jika Anda pernah mengisi formulir PPI Bursa atau membayar iuran sebelumnya, pilih ", "Tap one of the paths above. Not sure? If you've filled in a PPI Bursa form or paid a contribution before, choose ")}
        <b>{tr("Sudah terdaftar", "Already a member")}</b>.
      </NextStep>
    </MemberShell>
  );
}
