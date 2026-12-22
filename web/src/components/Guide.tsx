import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LangToggle, useLang, useT } from "../lib/i18n";
import { Icon } from "./Icon";
import { Mascot, type MascotPose } from "./Mascot";
import "../styles/guide.css";

/**
 * The start-page tutorial. Timsa walks everyone past all three path cards, one "Lanjut" at a time:
 * a red overlay opens a window around each card and an arrow points at it. The first time there is
 * no way to skip, so everyone has seen what each card does; replays can be skipped. Afterwards he sits
 * in the corner of the page, watches the pointer, and starts the tutorial again on a tap.
 *
 * The cards are found by `data-guide="<route>"` (see member/Home.tsx).
 */
type Text = [string, string];
type Step = { pose: MascotPose; h: Text; p: Text; /** route of the card to light up */ target?: string };

const STEPS: Step[] = [
  {
    pose: "ask",
    h: ["Apakah kamu pernah mengisi data PPI Bursa beberapa tahun ke belakang?", "Have you filled in your PPI Bursa data in the past few years?"],
    p: ["Halo, aku Timsa! Pernah atau belum, ikuti aku sebentar. Ada tiga jalur di halaman ini, dan aku tunjukkan semuanya.", "Hi, I'm Timsa! Whether you have or not, follow me for a moment. This page has three paths and I'll show you all of them."],
  },
  {
    pose: "point", target: "/masuk",
    h: ["Kalau pernah, lewat sini", "If you have, go this way"],
    p: ["Data dari spreadsheet lama sudah dipindahkan ke portal ini. Masuk dengan nomor paspor atau TC Kimlik, periksa datamu, lalu lakukan Pembayaran Kas.", "The old spreadsheet's records have moved to this portal. Sign in with your passport or TC Kimlik number, check your data, then pay the contribution."],
  },
  {
    pose: "point", target: "/daftar",
    h: ["Warga baru PPI Bursa? Daftar di sini", "New to PPI Bursa? Register here"],
    p: ["Untuk kamu yang baru tiba di Bursa, atau sudah lama tapi belum terdaftar. Siapkan surat keterangan mahasiswa dan bukti Pembayaran Kas.", "For anyone who just arrived in Bursa, or has been here a while and never registered. Have your student certificate and proof of payment ready."],
  },
  {
    pose: "help", target: "/bantuan",
    h: ["Ada pertanyaan? Tanya pengurus di sini", "Any questions? Ask the board here"],
    p: ["Tinggalkan nama dan nomor WhatsApp atau email. Pengurus biasanya membalas dalam 1\u2060–\u20603 hari.", "Leave your name and a WhatsApp number or email. The board usually replies within 1\u2060–\u20603 days."],
  },
];

/** Opens by itself once a year per device. Only finishing it counts; after that, replays can be skipped. */
const KEY = "ppi.guide.done", STAMP = String(new Date().getFullYear());
const lastDone = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const markDone = () => { try { localStorage.setItem(KEY, STAMP); } catch { /* storage blocked */ } };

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
  const [at, setAt] = useState(-1); // -1: he's in the corner
  const [canSkip, setCanSkip] = useState(() => lastDone() !== null);
  const [leaving, setLeaving] = useState(false);
  const [talking, setTalking] = useState(false);
  const [place, setPlace] = useState<Place | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const dock = useRef<HTMLButtonElement>(null);
  const settleAt = useRef(0);

  const open = at >= 0;
  const step = STEPS[at] as Step | undefined;
  const last = at === STEPS.length - 1;
  const target = step?.target;
  const card = useCallback(() => (target ? document.querySelector<HTMLElement>(`[data-guide="${target}"]`) : null), [target]);

  // First visit: let the page settle, then he walks in.
  useEffect(() => {
    if (!autoOpen || lastDone() === STAMP) return;
    const t = setTimeout(() => setAt(0), 700);
    return () => clearTimeout(t);
  }, [autoOpen]);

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
  }, [open, at, lang, layout]);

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
      setLeaving(false); setAt(-1); setPlace(null);
      window.scrollTo({ top: 0, behavior: "auto" });
      requestAnimationFrame(() => dock.current?.focus({ preventScroll: true }));
    }, 280);
  }, []);

  const finish = () => { markDone(); setCanSkip(true); close(); };

  // Tab stays between the bubble and the lit card. Escape and the card itself work once he has been heard out.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && canSkip) { e.preventDefault(); close(); }
      if (e.key !== "Tab" || !box.current) return;
      const c = canSkip ? card() : null;
      const stops = [...(c ? [c] : []), ...box.current.querySelectorAll<HTMLElement>("button")];
      const now = stops.indexOf(document.activeElement as HTMLElement);
      const next = now < 0 ? (e.shiftKey ? stops.length - 1 : c ? 1 : 0) : (now + (e.shiftKey ? -1 : 1) + stops.length) % stops.length;
      e.preventDefault();
      stops[next].focus({ preventScroll: true });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, card, close, canSkip]);

  return createPortal(
    !step ? (
      <button type="button" className="guide-dock" ref={dock} onClick={() => setAt(0)}
        aria-label={tr("Butuh panduan? Mulai tutorial bersama Timsa", "Need a guide? Start the tutorial with Timsa")}>
        <span className="guide-dock-say">{tr("Butuh panduan?", "Need a guide?")}</span>
        <span className="guide-dock-peek"><Mascot pose="idle" watch mirrored /></span>
      </button>
    ) : (
      <div className={"guide-root" + (leaving ? " leaving" : "") + (place?.glide ? " glide" : "") + (place ? "" : " unplaced")}>
        <div className="guide-veil" style={{ clipPath: windowPath(place?.hole ?? null) }} />
        {place?.hole && <div className={"guide-ring" + (canSkip ? "" : " locked")} style={{ transform: `translate(${place.hole.x}px, ${place.hole.y}px)`, width: place.hole.w, height: place.hole.h }} />}
        <div className={"guide" + (target ? " at-card" : "")} ref={box} role="dialog" aria-modal="true" aria-labelledby="guide-h" aria-describedby="guide-p"
          style={{ transform: `translate(${place?.x ?? 0}px, ${place?.y ?? 0}px)` }}>
          <div className="guide-stage" aria-hidden="true">
            {target && (
              <svg className="guide-arrow" key={at} viewBox="0 0 80 110">
                <path pathLength={1} d="M66 102C28 96 16 62 34 14" />
                <path pathLength={1} d="M14 32L35 10L52 35" />
              </svg>
            )}
            <div className="guide-tm"><Mascot pose={step.pose} talking={talking} /></div>
          </div>
          <div className="guide-say">
            <div className="guide-bar">
              <LangToggle />
              <span className="guide-count" aria-hidden="true">{STEPS.map((_, i) => <i key={i} className={i <= at ? "on" : ""} />)}</span>
              {canSkip && <button type="button" className="btn quiet sm guide-skip" onClick={close}>{tr("Lewati", "Skip")}<Icon name="arrowR" size="s" /></button>}
            </div>
            <div className="guide-line" key={at}>
              <p className="sr">{tr(`Langkah ${at + 1} dari ${STEPS.length}`, `Step ${at + 1} of ${STEPS.length}`)}</p>
              <h2 id="guide-h" ref={heading} tabIndex={-1}>{tr(...step.h)}</h2>
              <p id="guide-p">{tr(...step.p)}</p>
              <div className="guide-do">
                {at > 0 && <button type="button" className="btn ghost back" onClick={() => setAt(at - 1)}><Icon name="arrowL" />{tr("Kembali", "Back")}</button>}
                <button type="button" className={"btn" + (last ? " ok" : "")} onClick={() => (last ? finish() : setAt(at + 1))}>
                  {last ? tr("Selesai", "Finish") : tr("Lanjut", "Continue")}<Icon name={last ? "check" : "arrowR"} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    document.body,
  );
}
