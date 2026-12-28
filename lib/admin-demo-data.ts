import type { LucideIcon } from "lucide-react";
import {
  CalendarPlus,
  FilePlus2,
  ReceiptText,
  Stethoscope,
  UserPlus,
} from "lucide-react";

export type QuickCreateAction = {
  id: string;
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
};

export type DoctorAvailabilityId =
  | "available"
  | "in-consultation"
  | "on-break"
  | "unavailable";

export type DoctorAvailabilityOption = {
  id: DoctorAvailabilityId;
  label: string;
  description: string;
  dotColor: string;
  softBg: string;
  textColor: string;
};

export const QUICK_CREATE_ACTIONS: QuickCreateAction[] = [
  {
    id: "new-patient",
    label: "New Patient",
    description: "Register a patient profile",
    href: "/admin/patients/new",
    icon: UserPlus,
  },
  {
    id: "new-appointment",
    label: "New Appointment",
    description: "Schedule a consultation slot",
    href: "/admin/appointments/new",
    icon: CalendarPlus,
  },
  {
    id: "new-case",
    label: "New Case",
    description: "Open a clinical case paper",
    href: "/admin/case-papers/new",
    icon: Stethoscope,
  },
  {
    id: "new-prescription",
    label: "New Prescription",
    description: "Draft remedies and dosage",
    href: "/admin/prescriptions/new",
    icon: FilePlus2,
  },
  {
    id: "new-invoice",
    label: "New Invoice",
    description: "Create a consultation bill",
    href: "/admin/billing/new",
    icon: ReceiptText,
  },
];

export const DOCTOR_AVAILABILITY_OPTIONS: DoctorAvailabilityOption[] = [
  {
    id: "available",
    label: "Available",
    description: "Ready for consultations",
    dotColor: "#16a34a",
    softBg: "#eefaf2",
    textColor: "#15803d",
  },
  {
    id: "in-consultation",
    label: "In Consultation",
    description: "Currently seeing a patient",
    dotColor: "#d97706",
    softBg: "#fff8eb",
    textColor: "#b45309",
  },
  {
    id: "on-break",
    label: "On Break",
    description: "Temporarily stepped away",
    dotColor: "#2563eb",
    softBg: "#eff6ff",
    textColor: "#1d4ed8",
  },
  {
    id: "unavailable",
    label: "Unavailable",
    description: "Not accepting walk-ins",
    dotColor: "#dc2626",
    softBg: "#fef2f2",
    textColor: "#b91c1c",
  },
];

export const AVAILABILITY_STORAGE_KEY = "aastha_admin_availability";
export const RECENT_SEARCHES_STORAGE_KEY = "aastha_admin_recent_searches";

export function readDoctorAvailability(): DoctorAvailabilityId {
  if (typeof window === "undefined") return "available";
  try {
    const raw = window.localStorage.getItem(AVAILABILITY_STORAGE_KEY);
    if (
      raw === "available" ||
      raw === "in-consultation" ||
      raw === "on-break" ||
      raw === "unavailable"
    ) {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return "available";
}

export function writeDoctorAvailability(next: DoctorAvailabilityId): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AVAILABILITY_STORAGE_KEY, next);
  } catch {
    // Ignore storage errors
  }
}

export function readRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0)
      .slice(0, 5);
  } catch {
    return [];
  }
}

export function saveRecentSearch(term: string): string[] {
  const cleaned = term.trim();
  if (!cleaned) return readRecentSearches();
  const existing = readRecentSearches().filter(
    (entry) => entry.toLowerCase() !== cleaned.toLowerCase(),
  );
  const next = [cleaned, ...existing].slice(0, 5);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function clearRecentSearches(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(RECENT_SEARCHES_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
