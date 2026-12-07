import { createContext, useContext } from "react";
import type { AdminInfo } from "./Gate";
import type { Config } from "./util";

export type AdminCtx = { info: AdminInfo; signOut: () => void; cfg: Config | null; bump: () => void; reloadCfg: () => void };
export const Ctx = createContext<AdminCtx>(null as unknown as AdminCtx);
export const useAdmin = () => useContext(Ctx);
