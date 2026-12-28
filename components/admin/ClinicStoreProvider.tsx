"use client";

import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  clinicActions,
  computeClinicStats,
  getClinicStoreServerSnapshot,
  getClinicStoreSnapshot,
  subscribeClinicStore,
} from "@/lib/admin-store";
import type { ClinicStats, ClinicStoreState } from "@/lib/admin-types";

type ClinicStoreContextValue = {
  state: ClinicStoreState | null;
  stats: ClinicStats;
  ready: boolean;
  actions: typeof clinicActions;
};

const EMPTY_STATS = computeClinicStats(null);

const ClinicStoreContext = createContext<ClinicStoreContextValue>({
  state: null,
  stats: EMPTY_STATS,
  ready: false,
  actions: clinicActions,
});

export function ClinicStoreProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(
    subscribeClinicStore,
    getClinicStoreSnapshot,
    getClinicStoreServerSnapshot,
  );

  const stats = useMemo(() => computeClinicStats(state), [state]);

  const value = useMemo<ClinicStoreContextValue>(
    () => ({
      state,
      stats,
      ready: state !== null,
      actions: clinicActions,
    }),
    [state, stats],
  );

  return (
    <ClinicStoreContext.Provider value={value}>
      {children}
    </ClinicStoreContext.Provider>
  );
}

export function useClinicStore(): ClinicStoreContextValue {
  return useContext(ClinicStoreContext);
}
