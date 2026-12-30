"use client";

import { DailyClinic } from "./simple/DailyClinic";
import { SimpleContext, useSimpleMode, changeWorkspace } from "./simple/Mode";
import { StaffShell, useRole } from "./management/Roles";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  clearAdminSession,
  getAdminSessionServerSnapshot,
  getAdminSessionSnapshot,
  subscribeAdminSession,
} from "@/lib/admin-auth";
import { AdminActionsProvider } from "./actions/AdminActionsProvider";
import { AdminSidebar } from "./AdminSidebar";
import { AdminToast } from "./AdminToast";
import { AdminTopbar } from "./AdminTopbar";
import { ClinicStoreProvider } from "./ClinicStoreProvider";
import { GlobalSearchPalette } from "./GlobalSearchPalette";
import { LogoutConfirmModal } from "./LogoutConfirmModal";

const SIDEBAR_STORAGE_KEY = "aastha_admin_sidebar_collapsed";
const SIDEBAR_EVENT = "aastha-admin-sidebar-change";

function subscribeSidebarState(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === SIDEBAR_STORAGE_KEY || event.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(SIDEBAR_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(SIDEBAR_EVENT, callback);
  };
}

function getSidebarSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function getSidebarServerSnapshot(): boolean {
  return false;
}

function writeSidebarCollapsed(next: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "true" : "false");
  } catch {
    // Ignore storage failures
  }
  window.dispatchEvent(new Event(SIDEBAR_EVENT));
}

export function AdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const role = useRole();
  const simple = useSimpleMode();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const sessionState = useSyncExternalStore(
    subscribeAdminSession,
    getAdminSessionSnapshot,
    getAdminSessionServerSnapshot,
  );
  const collapsed = useSyncExternalStore(
    subscribeSidebarState,
    getSidebarSnapshot,
    getSidebarServerSnapshot,
  );

  useEffect(() => {
    if (sessionState === null) {
      router.replace("/admin");
    }
  }, [router, sessionState]);

  // Global Ctrl+K / Cmd+K shortcut to toggle command palette
  useEffect(() => {
    if (simple || role !== "Doctor" || sessionState === "loading" || sessionState === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sessionState, role, simple]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  const handleToggleCollapse = useCallback(() => {
    writeSidebarCollapsed(!getSidebarSnapshot());
  }, []);

  const handleOpenMobile = useCallback(() => setMobileOpen(true), []);
  const handleCloseMobile = useCallback(() => setMobileOpen(false), []);
  const handleOpenSearch = useCallback(() => {
    setMobileOpen(false);
    setSearchOpen(true);
  }, []);
  const handleCloseSearch = useCallback(() => setSearchOpen(false), []);
  const handleRequestLogout = useCallback(() => {
    setMobileOpen(false);
    setLogoutOpen(true);
  }, []);
  const handleCancelLogout = useCallback(() => setLogoutOpen(false), []);
  const handleConfirmLogout = useCallback(() => {
    setLogoutOpen(false);
    sessionStorage.removeItem("aastha_demo_role");
    sessionStorage.removeItem("aastha_workspace");
    clearAdminSession();
    router.replace("/admin");
  }, [router]);

  if (sessionState === "loading" || sessionState === null) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-[#f6f8fa] px-6 text-[14px] text-[#526063]">
        <Loader2
          className="mr-2.5 size-4 animate-spin text-[#046c4b]"
          aria-hidden="true"
        />
        <span>Verifying session…</span>
      </div>
    );
  }

  if (simple) return (
    <SimpleContext.Provider value={true}>
      <ClinicStoreProvider>
        <AdminActionsProvider>
          <DailyClinic logout={handleRequestLogout}>{children}</DailyClinic>
          {logoutOpen && <LogoutConfirmModal onCancel={handleCancelLogout} onConfirm={handleConfirmLogout} />}
        </AdminActionsProvider>
      </ClinicStoreProvider>
    </SimpleContext.Provider>
  );

  if (role !== "Doctor") return (
    <ClinicStoreProvider>
      <StaffShell logout={handleRequestLogout}>{children}</StaffShell>
      {logoutOpen && <LogoutConfirmModal onCancel={handleCancelLogout} onConfirm={handleConfirmLogout} />}
    </ClinicStoreProvider>
  );

  return (
    <ClinicStoreProvider>
      <AdminActionsProvider>
        <div className="admin-shell overflow-x-clip">
          <AdminSidebar
            collapsed={collapsed}
            mobileOpen={mobileOpen}
            onCloseMobile={handleCloseMobile}
            onRequestLogout={handleRequestLogout}
          />

          <div
            className={`admin-shell-main flex min-h-svh min-w-0 flex-col ${
              collapsed ? "lg:pl-[72px]" : "lg:pl-[252px]"
            }`}
          >
            <AdminTopbar
              collapsed={collapsed}
              onToggleCollapse={handleToggleCollapse}
              onOpenMobile={handleOpenMobile}
              onOpenSearch={handleOpenSearch}
              onRequestLogout={handleRequestLogout}
              onNotify={showToast}
            />

            <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 sm:py-7 lg:px-7">
              <button className="admin-print-hidden mb-4 cursor-pointer text-sm font-semibold text-emerald-800" onClick={() => changeWorkspace(false)}>← Return to simple view</button>
              {children}
            </main>
          </div>

          {searchOpen && <GlobalSearchPalette onClose={handleCloseSearch} />}

          {logoutOpen && (
            <LogoutConfirmModal
              onCancel={handleCancelLogout}
              onConfirm={handleConfirmLogout}
            />
          )}

          {toastMessage && (
            <AdminToast
              message={toastMessage}
              onDismiss={() => setToastMessage(null)}
            />
          )}
        </div>
      </AdminActionsProvider>
    </ClinicStoreProvider>
  );
}
