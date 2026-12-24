"use client";
import { useSyncExternalStore, useMemo } from "react";
import { rajkotTime } from "@/lib/clinic-schedule";

function subscribe(update: () => void) {
  let id: number;
  function sync() {
    clearTimeout(id);
    if (document.hidden) return;
    update();
    id = window.setTimeout(sync, 60000 - (Date.now() % 60000) + 5);
  }
  sync();
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pageshow", sync);
  return () => {
    clearTimeout(id);
    document.removeEventListener("visibilitychange", sync);
    window.removeEventListener("pageshow", sync);
  };
}
export function useISTTime() {
  const minute = useSyncExternalStore(
    subscribe,
    () => Math.floor(Date.now() / 60000),
    () => null,
  );
  return useMemo(
    () => (minute === null ? null : rajkotTime(minute * 60000)),
    [minute],
  );
}
