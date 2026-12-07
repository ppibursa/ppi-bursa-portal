import { useCallback, useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useT } from "../lib/i18n";
import "../styles/admin.css";
import { Ctx } from "./ctx";
import CheckStatus from "./CheckStatus";
import Dashboard from "./Dashboard";
import { AdminGate, type AdminInfo } from "./Gate";
import Members from "./Members";
import Notifications from "./Notifications";
import Payments from "./Payments";
import Period from "./Period";
import Registrations from "./Registrations";
import Reminders from "./Reminders";
import Settings from "./Settings";
import { AdminShell, useCounts } from "./Shell";
import { loadConfig, type Config } from "./util";

function Inner({ info, signOut }: { info: AdminInfo; signOut: () => void }) {
  const tr = useT();
  const loc = useLocation();
  const [tick, setTick] = useState(0);
  const [cfg, setCfg] = useState<Config | null>(null);
  const bump = useCallback(() => setTick((t) => t + 1), []);
  const reloadCfg = useCallback(() => { loadConfig().then(setCfg).catch(() => {}); }, []);
  useEffect(() => { reloadCfg(); }, [reloadCfg]);
  useEffect(() => { bump(); }, [loc.pathname, bump]);
  const counts = useCounts(tick);

  const titles: Record<string, [string, string, string?, string?]> = {
    "": [tr("Dasbor", "Dashboard"), tr("Dihitung langsung dari database", "Computed live from the database")],
    notifikasi: [tr("Notifikasi", "Notifications"), tr("Nomor tidak ditemukan, pendaftaran, pembayaran, dan perubahan penting", "Numbers not found, registrations, payments and important changes")],
    pendaftaran: [tr("Pendaftaran", "Registrations"), tr("Setujui atau tolak anggota baru", "Approve or reject new members")],
    pembayaran: [tr("Pembayaran", "Payments"), tr("Cocokkan bukti transfer dengan mutasi rekening", "Match transfer proofs against the bank statement")],
    "status-cek": [tr("Status cek data", "Data check status"), tr("Siapa yang sudah dan belum mengecek data periode ini", "Who has and hasn't checked their data this period")],
    anggota: [tr("Anggota", "Members"), tr("Semua data bisa diubah; setiap perubahan tercatat", "Every field is editable; every change is logged")],
    periode: [tr("Pergantian periode", "Period rollover"), tr("Sekali setahun", "Once a year")],
    pengingat: [tr("Pengingat", "Reminders"), tr("Email dan WhatsApp ke anggota yang belum selesai", "Email and WhatsApp to members who haven't finished")],
    pengaturan: [tr("Pengaturan", "Settings"), tr("Rekening, institusi, dan opsi umum", "Accounts, institutions and general options")],
  };
  const key = loc.pathname.replace(/^\/admin\/?/, "").split("/")[0];
  const [title, sub] = titles[key] ?? titles[""];

  return (
    <Ctx.Provider value={{ info, signOut, cfg, bump, reloadCfg }}>
      <AdminShell info={info} signOut={signOut} title={title} sub={sub} period={cfg?.current_period} counts={counts}>
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="notifikasi" element={<Notifications />} />
          <Route path="pendaftaran" element={<Registrations />} />
          <Route path="pembayaran" element={<Payments />} />
          <Route path="anggota" element={<Members />} />
          <Route path="status-cek" element={<CheckStatus />} />
          <Route path="periode" element={<Period />} />
          <Route path="pengingat" element={<Reminders />} />
          <Route path="pengaturan" element={<Settings />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </AdminShell>
    </Ctx.Provider>
  );
}

export default function AdminApp() {
  return <AdminGate>{(info, signOut) => <Inner info={info} signOut={signOut} />}</AdminGate>;
}
