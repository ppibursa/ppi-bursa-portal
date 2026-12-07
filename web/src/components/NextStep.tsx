import type { ReactNode } from "react";
import { useT } from "../lib/i18n";
import { Icon } from "./Icon";

/** The closing instruction on every screen: what happens next, and what to do if something is wrong. */
export function NextStep({ children }: { children: ReactNode }) {
  const tr = useT();
  return (
    <div className="next-step">
      <span className="tile"><Icon name="signpost" /></span>
      <p><span className="k">{tr("Langkah berikutnya", "What happens next")}</span>{children}</p>
    </div>
  );
}
