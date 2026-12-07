import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ApiError, api, session, type Me } from "../lib/api";

/** Loads the signed-in member's own record. Sends them back to the start when the session is gone. */
export function useMe() {
  const nav = useNavigate();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session.get()) { nav("/masuk", { replace: true, state: { expired: true } }); return; }
    try {
      setMe(await api.me());
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "network";
      if (code === "session_expired") nav("/masuk", { replace: true, state: { expired: true } });
      else setError(code);
    }
  }, [nav]);

  useEffect(() => { load(); }, [load]);
  return { me, setMe, error, reload: load };
}
