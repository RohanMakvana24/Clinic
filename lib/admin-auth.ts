import { clinic } from "@/lib/clinic-data";

export const ADMIN_SESSION_KEY = "aastha_admin_session";

export const DEMO_ADMIN_EMAIL = "admin@aasthaclinic.demo";
export const DEMO_ADMIN_CREDENTIAL = "Aastha@123";

export type AdminSession = {
  email: string;
  doctorName: string;
  remember: boolean;
  signedInAt: string;
};

function isValidSession(value: unknown): value is AdminSession {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.email === "string" &&
    candidate.email.length > 0 &&
    typeof candidate.doctorName === "string" &&
    candidate.doctorName.length > 0 &&
    typeof candidate.remember === "boolean" &&
    typeof candidate.signedInAt === "string"
  );
}

/**
 * Validates credentials against the frontend-only demo account.
 * Never persists or returns the password.
 */
export function verifyDemoCredentials(email: string, password: string): boolean {
  return (
    email.trim().toLowerCase() === DEMO_ADMIN_EMAIL.toLowerCase() &&
    password === DEMO_ADMIN_CREDENTIAL
  );
}

/**
 * Saves simulated session metadata only (never passwords).
 * Remember me -> localStorage; standard session -> sessionStorage.
 */
export function createAdminSession(email: string, remember: boolean): AdminSession {
  const session: AdminSession = {
    email: email.trim().toLowerCase(),
    doctorName: clinic.doctor,
    remember,
    signedInAt: new Date().toISOString(),
  };

  try {
    const serialized = JSON.stringify(session);
    if (remember) {
      window.localStorage.setItem(ADMIN_SESSION_KEY, serialized);
      window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } else {
      window.sessionStorage.setItem(ADMIN_SESSION_KEY, serialized);
      window.localStorage.removeItem(ADMIN_SESSION_KEY);
    }
  } catch {
    // Ignore storage quota/privacy-mode errors in demo mode
  }

  cachedRaw = undefined;
  cachedSession = session;
  emitSessionChange();
  return session;
}

/**
 * Reads the active simulated session from sessionStorage or localStorage.
 */
export function readAdminSession(): AdminSession | null {
  if (typeof window === "undefined") return null;

  const storages: Storage[] = [];
  try {
    storages.push(window.sessionStorage, window.localStorage);
  } catch {
    return null;
  }

  for (const storage of storages) {
    try {
      const raw = storage.getItem(ADMIN_SESSION_KEY);
      if (!raw) continue;
      const parsed: unknown = JSON.parse(raw);
      if (isValidSession(parsed)) return parsed;
      storage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      try {
        storage.removeItem(ADMIN_SESSION_KEY);
      } catch {
        // Ignore cleanup errors
      }
    }
  }

  return null;
}

const ADMIN_SESSION_EVENT = "aastha-admin-session-change";

function emitSessionChange(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ADMIN_SESSION_EVENT));
}

export function subscribeAdminSession(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === ADMIN_SESSION_KEY || event.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(ADMIN_SESSION_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(ADMIN_SESSION_EVENT, callback);
  };
}

let cachedRaw: string | null | undefined;
let cachedSession: AdminSession | null = null;

export function getAdminSessionSnapshot(): AdminSession | null | "loading" {
  if (typeof window === "undefined") return "loading";
  let raw: string | null = null;
  try {
    raw =
      window.sessionStorage.getItem(ADMIN_SESSION_KEY) ??
      window.localStorage.getItem(ADMIN_SESSION_KEY);
  } catch {
    return null;
  }
  if (raw === cachedRaw) return cachedSession;
  cachedRaw = raw;
  cachedSession = readAdminSession();
  return cachedSession;
}

export function getAdminSessionServerSnapshot(): "loading" {
  return "loading";
}

export function clearAdminSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
  cachedRaw = undefined;
  cachedSession = null;
  emitSessionChange();
}
