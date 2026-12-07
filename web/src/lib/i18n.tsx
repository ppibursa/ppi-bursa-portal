import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "id" | "en";
type Ctx = { lang: Lang; setLang: (l: Lang) => void };
const LangCtx = createContext<Ctx>({ lang: "id", setLang: () => {} });

function initial(): Lang {
  try {
    const v = localStorage.getItem("ppi.lang");
    if (v === "id" || v === "en") return v;
  } catch { /* storage blocked */ }
  return "id";
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { localStorage.setItem("ppi.lang", l); } catch { /* ignore */ }
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  return <LangCtx.Provider value={{ lang, setLang }}>{children}</LangCtx.Provider>;
}

/** Bahasa Indonesia first: tr("Teks", "English text"). */
export function useT() {
  const { lang } = useContext(LangCtx);
  return useCallback((id: string, en: string) => (lang === "en" ? en : id), [lang]);
}

export function useLang() {
  return useContext(LangCtx);
}

export function LangToggle() {
  const { lang, setLang } = useLang();
  return (
    <div className="lang" role="group" aria-label="Bahasa / Language">
      <button type="button" aria-pressed={lang === "id"} onClick={() => setLang("id")}>ID</button>
      <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
    </div>
  );
}
