"use client";
import { createContext, useContext, useSyncExternalStore } from "react";
import { roleKey } from "@/lib/admin-roles";
export const SimpleContext = createContext(false);
export const useSimple = () => useContext(SimpleContext);
const subscribe = () => () => {};
export function useSimpleMode() {
  return useSyncExternalStore(
    subscribe,
    () => sessionStorage.getItem("aastha_workspace") !== "advanced",
    () => true,
  );
}
export function changeWorkspace(advanced: boolean, nurse = false) {
  sessionStorage.setItem("aastha_workspace", advanced ? "advanced" : "simple");
  sessionStorage.setItem(roleKey, nurse ? "Receptionist" : "Doctor");
  // Remount the shell to clear open drawers and previous role state.
  window.location.replace("/admin/dashboard");
}
