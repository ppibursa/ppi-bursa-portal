import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Loading, MemberShell } from "../components/MemberShell";
import { NextStep } from "../components/NextStep";
import { api, session } from "../lib/api";
import { useT } from "../lib/i18n";

/** Personal link issued by an admin (for members without a usable number). */
export default function OpenLink() {
  const tr = useT();
  const nav = useNavigate();
  const { token } = useParams();
  const [bad, setBad] = useState(false);
  useEffect(() => {
    let live = true;
    api.openLink(token ?? "").then((r) => {
      if (!live) return;
      if (r.status === "found" && r.token) { session.set(r.token); nav("/m/data", { replace: true }); }
      else setBad(true);
    }).catch(() => live && setBad(true));
    return () => { live = false; };
  }, [token, nav]);
  if (!bad) return <MemberShell line="m" station={0}><Loading /></MemberShell>;
  return (
    <MemberShell line="m" station={0} actions={<button className="btn" onClick={() => nav("/bantuan")}><Icon name="send" />{tr("Minta tautan baru", "Ask for a new link")}</button>}>
      <h1>{tr("Tautan ini tidak berlaku lagi", "This link no longer works")}</h1>
      <p className="lede">{tr("Tautan pribadi hanya bisa dipakai sekali dan berlaku 7 hari.", "Personal links work once and last 7 days.")}</p>
      <NextStep>{tr("Tekan Minta tautan baru untuk memberi tahu pengurus, atau coba masuk dengan nomor paspor dari halaman awal.", "Press Ask for a new link to tell the board, or try signing in with your passport number from the start page.")}</NextStep>
    </MemberShell>
  );
}
