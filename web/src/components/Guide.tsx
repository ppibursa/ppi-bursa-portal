import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { LangToggle, useLang, useT } from "../lib/i18n";
import { Icon } from "./Icon";
import { Mascot, type MascotPose } from "./Mascot";
import "../styles/guide.css";

/**
 * The start-page tutorial. Timsa asks one or two questions, then a red overlay opens a window
 * around the right path card and an arrow points at it. Skipping (or finishing) sends him to the
 * corner of the page, where a tap starts the tutorial again.
 *
 * The cards are found by `data-guide="<route>"` (see member/Home.tsx).
 */
type StepId = "past" | "new" | "member" | "register" | "late" | "help";
type Text = [string, string];
type Step = {
  pose: MascotPose; h: Text; p: Text;
  /** route of the card to light up; the main button goes there too */
  target?: string; go?: Text;
  answers?: { t: Text; to: StepId }[];
};

const STEPS: Record<StepId, Step> = {
  past: {
    pose: "ask",
    h: ["Pernah mengisi database PPI Bursa beberapa tahun lalu?", "Have you filled in the PPI Bursa database in past years?"],
    p: ["Halo, aku Timsa! Dulu pengisiannya lewat Google Form dan spreadsheet. Jawab dulu, nanti aku tunjukkan jalannya.", "Hi, I'm Timsa! It used to be a Google Form and a spreadsheet. Tell me first, then I'll show you the way."],
    answers: [{ t: ["Ya, pernah", "Yes, I have"], to: "member" }, { t: ["Belum pernah", "No, never"], to: "new" }],
  },
  new: {
    pose: "think",
    h: ["Apakah kamu warga baru PPI Bursa?", "Are you new to PPI Bursa?"],
    p: ["Maksudnya, kamu baru tiba di Bursa tahun ini untuk kuliah atau sekolah.", "That is, you arrived in Bursa this year for university or school."],
    answers: [
      { t: ["Ya, aku baru tiba", "Yes, I just arrived"], to: "register" },
      { t: ["Sudah lama, tapi belum terdaftar", "Been here a while, never registered"], to: "late" },
      { t: ["Aku masih ragu", "I'm not sure"], to: "help" },
    ],
  },
  member: {
    pose: "point", target: "/masuk",
    h: ["Lewat sini! Data lama sudah dipindahkan", "This way! The old records have moved here"],
    p: ["Isi spreadsheet lama sekarang ada di portal ini. Masuk dengan nomor paspor atau TC Kimlik, periksa datamu, lalu lakukan Pembayaran Kas.", "The old spreadsheet now lives in this portal. Sign in with your passport or TC Kimlik number, check your data, then pay the contribution."],
    go: ["Buka dan cek data", "Open and check my data"],
  },
  register: {
    pose: "point", target: "/daftar",
    h: ["Selamat datang di Bursa! Daftar di sini", "Welcome to Bursa! Register here"],
    p: ["Isi formulir anggota baru, lalu unggah surat keterangan mahasiswa dan bukti Pembayaran Kas.", "Fill in the new member form, then upload your student certificate and proof of payment."],
    go: ["Isi formulir anggota baru", "Fill in the new member form"],
  },
  late: {
    pose: "point", target: "/daftar",
    h: ["Tidak apa-apa, daftar di sini juga", "No problem, you register here too"],
    p: ["Formulirnya sama dengan warga baru. Siapkan surat keterangan mahasiswa dan bukti Pembayaran Kas.", "It's the same form new arrivals use. Have your student certificate and proof of payment ready."],
    go: ["Isi formulir anggota baru", "Fill in the new member form"],
  },
  help: {
    pose: "help", target: "/bantuan",
    h: ["Ada pertanyaan? Tanya pengurus di sini", "Any questions? Ask the board here"],
    p: ["Tinggalkan nama dan nomor WhatsApp atau email. Pengurus biasanya membalas dalam 1\u2060–\u20603 hari.", "Leave your name and a WhatsApp number or email. The board usually replies within 1\u2060–\u20603 days."],
    go: ["Hubungi pengurus", "Contact the board"],
  },
};

/** Shown by itself once a year per device: members come back yearly, and may need the way again. */
const KEY = "ppi.guide", STAMP = String(new Date().getFullYear());
const wasSeen = () => { try { return localStorage.getItem(KEY) === STAMP; } catch { return false; } };
const markSeen = () => { try { localStorage.setItem(KEY, STAMP); } catch { /* storage blocked */ } };

const GLIDE = 520; // ms; matches --glide in guide.css
type Box = { x: number; y: number; w: number; h: number };
type Place = { x: number; y: number; hole: Box | null; glide: boolean };

/** Everything outside the window, as one path. The commands stay the same so CSS can animate between two windows. */
function windowPath(b: Box | null) {
  const { x, y, w, h } = b ?? { x: innerWidth / 2, y: innerHeight / 2, w: 0, h: 0 };
  const r = b ? 20 : 0;
  return `path(evenodd, "M0 0H${innerWidth}V${innerHeight}H0Z M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z")`;
}

export function Guide({ autoOpen = true }: { autoOpen?: boolean }) {
  const tr = useT();
  const { lang } = useLang();
  const nav = useNavigate();
  const [trail, setTrail] = useState<StepId[]>([]); // empty: he's in the corner
  const [leaving, setLeaving] = useState(false);
  const [talking, setTalking] = useState(false);
  const [place, setPlace] = useState<Place | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const dock = useRef<HTMLButtonElement>(null);
  const settleAt = useRef(0);

  const id = trail[trail.length - 1] as StepId | undefined;
  const open = !!id;
  const step = id && STEPS[id];
  const target = step?.target;
  const card = useCallback(() => (target ? document.querySelector<HTMLElement>(`[data-guide="${target}"]`) : null), [target]);

  // First visit: let the page settle, then he walks in.
  useEffect(() => {
    if (!autoOpen || wasSeen()) return;
    const t = setTimeout(() => setTrail(["past"]), 700);
    return () => clearTimeout(t);
  }, [autoOpen]);

  // Leaving the page by the lit card or the main button also counts as seen.
  useEffect(() => { if (open) return () => markSeen(); }, [open]);

  /** glide: scroll the card into place and move there with it. Otherwise just follow the page. */
  const layout = useCallback((glide: boolean) => {
    const el = box.current;
    if (!el) return;
    const vw = document.documentElement.clientWidth, vh = innerHeight, w = el.offsetWidth, h = el.offsetHeight;
    const c = card();
    let scroll = 0, next: Place;
    if (!c) {
      next = { x: (vw - w) / 2, y: Math.max(8, vw < 640 ? vh - h - 16 : (vh - h) / 2), hole: null, glide };
    } else {
      const r = c.getBoundingClientRect(), pad = 7;
      const top = r.top + scrollY;
      if (glide) {
        // smallest scroll that fits the card, the arrow and the bubble under each other
        scroll = Math.max(0, Math.round(top + r.height + pad + h + 14 - vh));
        const free = document.documentElement.scrollHeight - (parseFloat(document.body.style.paddingBottom) || 0);
        // the reduced-motion rule in app.css turns every change into a transition: without this the room comes too late to scroll into
        document.body.style.transitionProperty = "none";
        document.body.style.paddingBottom = Math.max(0, scroll + vh - free) + "px";
      }
      const y = glide ? top - scroll : r.top;
      // on small phones the card can slide under the sticky header: the window stops there
      const bar = document.querySelector(".band")?.getBoundingClientRect().bottom ?? 0;
      const from = Math.min(Math.max(bar + 5, y - pad), y + r.height);
      next = {
        x: Math.min(Math.max(12, r.left + r.width / 2 - w / 2), vw - w - 12), y: y + r.height + pad,
        hole: { x: r.left - pad, y: from, w: r.width + pad * 2, h: y + r.height + pad - from }, glide,
      };
    }
    setPlace(next);
    if (glide) {
      settleAt.current = performance.now() + GLIDE;
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: scroll, behavior: still ? "auto" : "smooth" });
    }
  }, [card]);

  // New step or language: place it, and read the question out (focus on the heading).
  useEffect(() => {
    if (!open) return;
    setTalking(true);
    const f = requestAnimationFrame(() => { layout(true); heading.current?.focus({ preventScroll: true }); });
    const settle = setTimeout(() => layout(false), GLIDE + 250); // line up exactly, wherever the scroll ended
    const quiet = setTimeout(() => setTalking(false), 1600);
    return () => { cancelAnimationFrame(f); clearTimeout(settle); clearTimeout(quiet); };
  }, [open, id, lang, layout]);

  useEffect(() => {
    if (!open) return;
    const follow = () => { if (performance.now() > settleAt.current) layout(false); };
    // a phone's address bar sliding away is also a resize: follow it, don't scroll against the user
    let width = innerWidth;
    const refit = () => { const turned = innerWidth !== width; width = innerWidth; layout(turned); };
    addEventListener("scroll", follow, { passive: true });
    addEventListener("resize", refit);
    return () => { removeEventListener("scroll", follow); removeEventListener("resize", refit); };
  }, [open, layout]);

  useEffect(() => { if (open) return () => { document.body.style.paddingBottom = document.body.style.transitionProperty = ""; }; }, [open]);

  const close = useCallback(() => {
    setLeaving(true);
    setTimeout(() => {
      setLeaving(false); setTrail([]); setPlace(null);
      window.scrollTo({ top: 0, behavior: "auto" });
      requestAnimationFrame(() => dock.current?.focus({ preventScroll: true }));
    }, 280);
  }, []);

  // Escape skips; Tab moves between the bubble and the lit card only.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      if (e.key !== "Tab" || !box.current) return;
      const c = card();
      const stops = [...(c ? [c] : []), ...box.current.querySelectorAll<HTMLElement>("button")];
      const at = stops.indexOf(document.activeElement as HTMLElement);
      const next = at < 0 ? (e.shiftKey ? stops.length - 1 : c ? 1 : 0) : (at + (e.shiftKey ? -1 : 1) + stops.length) % stops.length;
      e.preventDefault();
      stops[next].focus({ preventScroll: true });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, card, close]);

  const to = (s: StepId) => setTrail((t) => [...t, s]);

  return createPortal(
    !step ? (
      <button type="button" className="guide-dock" ref={dock} onClick={() => setTrail(["past"])}
        aria-label={tr("Butuh panduan? Mulai tutorial bersama Timsa", "Need a guide? Start the tutorial with Timsa")}>
        <span className="guide-dock-say">{tr("Butuh panduan?", "Need a guide?")}</span>
        <span className="guide-dock-peek"><Mascot pose="idle" /></span>
      </button>
    ) : (
      <div className={"guide-root" + (leaving ? " leaving" : "") + (place?.glide ? " glide" : "") + (place ? "" : " unplaced")}>
        <div className="guide-veil" style={{ clipPath: windowPath(place?.hole ?? null) }} />
        {place?.hole && <div className="guide-ring" style={{ transform: `translate(${place.hole.x}px, ${place.hole.y}px)`, width: place.hole.w, height: place.hole.h }} />}
        <div className={"guide" + (target ? " at-card" : "")} ref={box} role="dialog" aria-modal="true" aria-labelledby="guide-h" aria-describedby="guide-p"
          style={{ transform: `translate(${place?.x ?? 0}px, ${place?.y ?? 0}px)` }}>
          <div className="guide-stage" aria-hidden="true">
            {target && (
              <svg className="guide-arrow" key={id} viewBox="0 0 80 110">
                <path pathLength={1} d="M66 102C28 96 16 62 34 14" />
                <path pathLength={1} d="M14 32L35 10L52 35" />
              </svg>
            )}
            <div className="guide-tm"><Mascot pose={step.pose} talking={talking} /></div>
          </div>
          <div className="guide-say">
            <div className="guide-bar">
              {trail.length > 1
                ? <button type="button" className="btn quiet sm" onClick={() => setTrail((t) => t.slice(0, -1))}><Icon name="arrowL" size="s" />{tr("Kembali", "Back")}</button>
                : <LangToggle />}
              <button type="button" className="btn quiet sm guide-skip" onClick={close}>{tr("Lewati", "Skip")}<Icon name="arrowR" size="s" /></button>
            </div>
            <div className="guide-line" key={id}>
              <h2 id="guide-h" ref={heading} tabIndex={-1}>{tr(...step.h)}</h2>
              <p id="guide-p">{tr(...step.p)}</p>
              <div className="guide-do">
                {step.answers?.map((a, i) => (
                  <button type="button" key={a.to} className={"btn" + (i ? " ghost" : "")} onClick={() => to(a.to)}>{tr(...a.t)}</button>
                ))}
                {step.go && <button type="button" className="btn ok" onClick={() => nav(target!)}>{tr(...step.go)}<Icon name="arrowR" /></button>}
                {step.go && id !== "help" && <button type="button" className="btn ghost" onClick={() => to("help")}>{tr("Ada pertanyaan?", "Any questions?")}</button>}
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    document.body,
  );
}
