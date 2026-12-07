import type { CSSProperties, ReactNode } from "react";

/**
 * The finish-line moment: a large green check that draws itself in.
 * Sequence: ring draws → disc fills → check strokes in → one ripple and a small burst.
 * Shown only on terminal "done" screens, so it gets the full celebration budget.
 */
export function SuccessMark({ size = 136 }: { size?: number }) {
  return (
    <div className="success-mark" style={{ "--s": size + "px" } as CSSProperties} aria-hidden="true">
      <span className="sm-ripple" />
      <span className="sm-burst">
        {Array.from({ length: 12 }, (_, i) => <i key={i} style={{ "--a": i * 30 + "deg", "--d": (i % 3) * 14 + "px" } as CSSProperties} />)}
      </span>
      <svg viewBox="0 0 120 120">
        <circle className="sm-disc" cx="60" cy="60" r="54" />
        <circle className="sm-ring" cx="60" cy="60" r="54" pathLength={1} />
        <path className="sm-check" d="M37 61.5l15.5 15.5L84 45.5" pathLength={1} />
      </svg>
    </div>
  );
}

/** Centred hero for a finished flow: the check, a headline and a short line under it. */
export function SuccessHero({ title, children, size }: { title: string; children?: ReactNode; size?: number }) {
  return (
    <div className="success-hero">
      <SuccessMark size={size} />
      <h1>{title}</h1>
      {children && <div className="success-sub">{children}</div>}
    </div>
  );
}
