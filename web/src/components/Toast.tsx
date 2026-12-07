import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Icon } from "./Icon";

type T = { id: number; msg: string; icon: string; bad?: boolean };
const Ctx = createContext<(msg: string, icon?: string, bad?: boolean) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<T[]>([]);
  const push = useCallback((msg: string, icon = "check", bad = false) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, msg, icon, bad }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 3200);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="toast-wrap" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={"toast" + (t.bad ? " bad" : "")}><Icon name={t.icon} /><span>{t.msg}</span></div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
export const useToast = () => useContext(Ctx);
