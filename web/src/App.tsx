import { lazy, Suspense } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { ToastProvider } from "./components/Toast";
import { LangProvider } from "./lib/i18n";
import Done from "./member/Done";
import Edit from "./member/Edit";
import Help, { HelpSent } from "./member/Help";
import Lookup from "./member/Lookup";
import OpenLink from "./member/OpenLink";
import Pay from "./member/Pay";
import { RegisterDone, RegisterFiles, RegisterForm } from "./member/Register";
import Review from "./member/Review";
import Saved from "./member/Saved";
import Study from "./member/Study";
import "./styles/app.css";
import "./styles/member.css";

const AdminApp = lazy(() => import("./admin/AdminApp"));

export default function App() {
  return (
    <LangProvider>
      <ToastProvider>
        <HashRouter>
          <Routes>
            <Route path="/" element={<Lookup />} />
            <Route path="/tidak-ditemukan" element={<Help notFound />} />
            <Route path="/bantuan" element={<Help />} />
            <Route path="/bantuan/terkirim" element={<HelpSent />} />
            <Route path="/m/data" element={<Review />} />
            <Route path="/m/ubah" element={<Edit />} />
            <Route path="/m/tersimpan" element={<Saved />} />
            <Route path="/m/status" element={<Study />} />
            <Route path="/m/bayar" element={<Pay />} />
            <Route path="/m/selesai" element={<Done />} />
            <Route path="/daftar" element={<RegisterForm />} />
            <Route path="/daftar/berkas" element={<RegisterFiles />} />
            <Route path="/daftar/terkirim" element={<RegisterDone />} />
            <Route path="/link/:token" element={<OpenLink />} />
            <Route path="/admin/*" element={<Suspense fallback={<div className="login"><div className="spinner" /></div>}><AdminApp /></Suspense>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
      </ToastProvider>
    </LangProvider>
  );
}
