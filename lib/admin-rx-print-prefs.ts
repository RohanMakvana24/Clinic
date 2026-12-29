import type { PrescriptionPrintSettings } from "./admin-rx-types";

export const RX_PRINT_PREFS_KEY = "aastha_rx_print_prefs_v1";

export const DEFAULT_RX_PRINT_SETTINGS: PrescriptionPrintSettings = {
  templateId: "standard-a4",
  paperSize: "A4",
  headerHeightMm: 28,
  footerHeightMm: 16,
  showLogo: true,
  showDoctorInfo: true,
  clinicAlign: "left",
  patientLayout: "grid",
  fontScale: "normal",
  rowSpacing: "normal",
  language: "English",
  signatureSpaceMm: 16,
  showFollowUp: true,
  showAdvice: true,
  showInvestigations: true,
  showReferral: true,
  showReference: true,
  prePrintedLetterhead: false,
  monochrome: false,
  showStrength: true,
  showDosage: true,
  showTiming: true,
  showDuration: true,
  showInstructions: true,
  includeInstructionSheet: false,
  instructionLargeText: false,
};

export function loadRxPrintSettings(): PrescriptionPrintSettings {
  if (typeof window === "undefined") return DEFAULT_RX_PRINT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(RX_PRINT_PREFS_KEY);
    if (!raw) return DEFAULT_RX_PRINT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PrescriptionPrintSettings>;
    return { ...DEFAULT_RX_PRINT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_RX_PRINT_SETTINGS;
  }
}

export function saveRxPrintSettings(next: PrescriptionPrintSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RX_PRINT_PREFS_KEY, JSON.stringify(next));
  } catch {
    // Graceful fallback
  }
}
