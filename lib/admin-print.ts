"use client";

import { useSyncExternalStore } from "react";

export type PrintDocType =
  | "id-card"
  | "registration-slip"
  | "registration-form"
  | "case-paper"
  | "patient-summary"
  | "patient-list";

export type PaperSize = "A4" | "A5" | "THERMAL_80" | "CARD_CR80";
export type PageOrientation = "portrait" | "landscape";
export type ColorMode = "color" | "monochrome";
export type HeaderAlign = "left" | "center" | "right";
export type FontScale = "compact" | "normal" | "large";
export type CardOrientation = "horizontal" | "vertical";
export type CardSideMode = "both" | "front" | "back";

export type MarginMm = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

export type SummarySections = {
  personalInfo: boolean;
  medicalHistory: boolean;
  allergies: boolean;
  consultations: boolean;
  prescriptions: boolean;
  vitals: boolean;
  labSummary: boolean;
  followUps: boolean;
  billingSummary: boolean;
  internalNotes: boolean; // Excluded by default
};

export type PrintTemplateConfig = {
  docType: PrintDocType;
  paperSize: PaperSize;
  orientation: PageOrientation;
  margins: MarginMm;
  showLetterhead: boolean;
  showLogo: boolean;
  headerAlign: HeaderAlign;
  footerText: string;
  fontScale: FontScale;
  signatureSpaceMm: number;
  colorMode: ColorMode;
  prePrintedLetterhead: boolean;
  prePrintedHeaderMm: number;
  prePrintedFooterMm: number;
  cardOrientation: CardOrientation;
  cardSide: CardSideMode;
  blankForm: boolean;
  summarySections: SummarySections;
};

export type PrintPreferencesState = {
  defaultDocType: PrintDocType;
  templates: Record<Exclude<PrintDocType, "patient-list">, PrintTemplateConfig>;
};

export const PRINT_TEMPLATE_META: ReadonlyArray<{
  id: Exclude<PrintDocType, "patient-list">;
  title: string;
  subtitle: string;
  supportedPapers: PaperSize[];
  tag: string;
}> = [
  {
    id: "id-card",
    title: "Patient ID Card",
    subtitle: "Wallet-sized CR80 card (85.6 × 53.98 mm) with barcode & QR",
    supportedPapers: ["CARD_CR80", "A4"],
    tag: "CR80 / A4 Sheet",
  },
  {
    id: "registration-slip",
    title: "Registration Slip",
    subtitle: "Compact visit & token slip for A5 or 80mm thermal printers",
    supportedPapers: ["THERMAL_80", "A5"],
    tag: "80mm / A5",
  },
  {
    id: "registration-form",
    title: "Patient Registration Form",
    subtitle: "Complete A4 intake sheet — prefilled or blank printable form",
    supportedPapers: ["A4"],
    tag: "A4 Document",
  },
  {
    id: "case-paper",
    title: "Case Registration Paper",
    subtitle: "Handwriting-friendly consultation pad with vitals & clinical blocks",
    supportedPapers: ["A4", "A5"],
    tag: "A4 / A5 Pad",
  },
  {
    id: "patient-summary",
    title: "Patient Summary",
    subtitle: "Multi-section EMR printout excluding internal doctor notes by default",
    supportedPapers: ["A4", "A5"],
    tag: "Multi-Page A4",
  },
];

export const ALL_PRINT_DOC_LABELS: Record<PrintDocType, string> = {
  "id-card": "Patient ID Card",
  "registration-slip": "Registration Slip",
  "registration-form": "Patient Registration Form",
  "case-paper": "Case Registration Paper",
  "patient-summary": "Patient Summary",
  "patient-list": "Patient Directory List",
};

export const PAPER_SIZE_LABELS: Record<PaperSize, string> = {
  A4: "A4 (210 × 297 mm)",
  A5: "A5 (148 × 210 mm)",
  THERMAL_80: "80mm Thermal Roll",
  CARD_CR80: "ID Card (85.6 × 53.98 mm)",
};

export const DEFAULT_SUMMARY_SECTIONS: SummarySections = {
  personalInfo: true,
  medicalHistory: true,
  allergies: true,
  consultations: true,
  prescriptions: true,
  vitals: true,
  labSummary: true,
  followUps: true,
  billingSummary: true,
  internalNotes: false,
};

export const DEFAULT_PRINT_PREFERENCES: PrintPreferencesState = {
  defaultDocType: "id-card",
  templates: {
    "id-card": {
      docType: "id-card",
      paperSize: "CARD_CR80",
      orientation: "landscape",
      margins: { top: 0, right: 0, bottom: 0, left: 0 },
      showLetterhead: true,
      showLogo: true,
      headerAlign: "left",
      footerText: "Please carry this card on every visit.",
      fontScale: "normal",
      signatureSpaceMm: 10,
      colorMode: "color",
      prePrintedLetterhead: false,
      prePrintedHeaderMm: 0,
      prePrintedFooterMm: 0,
      cardOrientation: "horizontal",
      cardSide: "both",
      blankForm: false,
      summarySections: { ...DEFAULT_SUMMARY_SECTIONS },
    },
    "registration-slip": {
      docType: "registration-slip",
      paperSize: "THERMAL_80",
      orientation: "portrait",
      margins: { top: 4, right: 4, bottom: 4, left: 4 },
      showLetterhead: true,
      showLogo: true,
      headerAlign: "center",
      footerText: "Please arrive 10 minutes before your appointment time.",
      fontScale: "normal",
      signatureSpaceMm: 10,
      colorMode: "monochrome",
      prePrintedLetterhead: false,
      prePrintedHeaderMm: 24,
      prePrintedFooterMm: 12,
      cardOrientation: "horizontal",
      cardSide: "both",
      blankForm: false,
      summarySections: { ...DEFAULT_SUMMARY_SECTIONS },
    },
    "registration-form": {
      docType: "registration-form",
      paperSize: "A4",
      orientation: "portrait",
      margins: { top: 10, right: 10, bottom: 10, left: 10 },
      showLetterhead: true,
      showLogo: true,
      headerAlign: "left",
      footerText: "Aastha Clinic · Patient Registration Record",
      fontScale: "normal",
      signatureSpaceMm: 16,
      colorMode: "color",
      prePrintedLetterhead: false,
      prePrintedHeaderMm: 32,
      prePrintedFooterMm: 18,
      cardOrientation: "horizontal",
      cardSide: "both",
      blankForm: false,
      summarySections: { ...DEFAULT_SUMMARY_SECTIONS },
    },
    "case-paper": {
      docType: "case-paper",
      paperSize: "A4",
      orientation: "portrait",
      margins: { top: 10, right: 10, bottom: 10, left: 10 },
      showLetterhead: true,
      showLogo: true,
      headerAlign: "left",
      footerText: "Please bring this case paper during your next follow-up.",
      fontScale: "normal",
      signatureSpaceMm: 18,
      colorMode: "color",
      prePrintedLetterhead: false,
      prePrintedHeaderMm: 34,
      prePrintedFooterMm: 18,
      cardOrientation: "horizontal",
      cardSide: "both",
      blankForm: false,
      summarySections: { ...DEFAULT_SUMMARY_SECTIONS },
    },
    "patient-summary": {
      docType: "patient-summary",
      paperSize: "A4",
      orientation: "portrait",
      margins: { top: 10, right: 10, bottom: 10, left: 10 },
      showLetterhead: true,
      showLogo: true,
      headerAlign: "left",
      footerText: "Confidential clinical summary prepared at Aastha Clinic.",
      fontScale: "normal",
      signatureSpaceMm: 16,
      colorMode: "color",
      prePrintedLetterhead: false,
      prePrintedHeaderMm: 32,
      prePrintedFooterMm: 18,
      cardOrientation: "horizontal",
      cardSide: "both",
      blankForm: false,
      summarySections: { ...DEFAULT_SUMMARY_SECTIONS },
    },
  },
};

export const PATIENT_LIST_DEFAULT_CONFIG: PrintTemplateConfig = {
  docType: "patient-list",
  paperSize: "A4",
  orientation: "landscape",
  margins: { top: 10, right: 10, bottom: 10, left: 10 },
  showLetterhead: true,
  showLogo: true,
  headerAlign: "left",
  footerText: "Aastha Clinic · Selected Patient Directory",
  fontScale: "normal",
  signatureSpaceMm: 12,
  colorMode: "color",
  prePrintedLetterhead: false,
  prePrintedHeaderMm: 28,
  prePrintedFooterMm: 15,
  cardOrientation: "horizontal",
  cardSide: "both",
  blankForm: false,
  summarySections: { ...DEFAULT_SUMMARY_SECTIONS },
};

/**
 * Generates an opaque, non-sensitive QR reference for a patient ID.
 * Never encodes phone numbers, diagnoses, or private health details.
 */
export function buildOpaquePatientRef(patientId: string): string {
  const clean = patientId.trim().toUpperCase();
  return `AC-REF:${clean}`;
}

export function getPaperDimensionsMm(
  paperSize: PaperSize,
  orientation: PageOrientation,
  cardOrientation: CardOrientation = "horizontal",
): { widthMm: number; heightMm: number; minHeightMm: number } {
  if (paperSize === "CARD_CR80") {
    const isVert = cardOrientation === "vertical";
    return {
      widthMm: isVert ? 53.98 : 85.6,
      heightMm: isVert ? 85.6 : 53.98,
      minHeightMm: isVert ? 85.6 : 53.98,
    };
  }
  if (paperSize === "THERMAL_80") {
    return { widthMm: 80, heightMm: 165, minHeightMm: 130 };
  }
  if (paperSize === "A5") {
    return orientation === "landscape"
      ? { widthMm: 210, heightMm: 148, minHeightMm: 148 }
      : { widthMm: 148, heightMm: 210, minHeightMm: 210 };
  }
  return orientation === "landscape"
    ? { widthMm: 297, heightMm: 210, minHeightMm: 210 }
    : { widthMm: 210, heightMm: 297, minHeightMm: 297 };
}

export function getDefaultConfigForType(docType: PrintDocType): PrintTemplateConfig {
  if (docType === "patient-list") return { ...PATIENT_LIST_DEFAULT_CONFIG };
  const base = DEFAULT_PRINT_PREFERENCES.templates[docType];
  return {
    ...base,
    margins: { ...base.margins },
    summarySections: { ...base.summarySections },
  };
}

export const MARGIN_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  margins: MarginMm;
}> = [
  { id: "none", label: "None (0mm)", margins: { top: 0, right: 0, bottom: 0, left: 0 } },
  { id: "narrow", label: "Narrow (6mm)", margins: { top: 6, right: 6, bottom: 6, left: 6 } },
  { id: "normal", label: "Normal (10mm)", margins: { top: 10, right: 10, bottom: 10, left: 10 } },
  { id: "wide", label: "Wide (16mm)", margins: { top: 16, right: 16, bottom: 16, left: 16 } },
];

export const FONT_SCALE_CSS: Record<FontScale, number> = {
  compact: 0.9,
  normal: 1,
  large: 1.1,
};

const STORAGE_KEY = "aastha_print_templates_v1";
const EVENT_NAME = "aastha-print-prefs-change";

let cachedRaw: string | null = null;
let cachedParsed: PrintPreferencesState = DEFAULT_PRINT_PREFERENCES;

function parsePreferences(raw: string | null): PrintPreferencesState {
  if (!raw) return DEFAULT_PRINT_PREFERENCES;
  try {
    const parsed = JSON.parse(raw) as Partial<PrintPreferencesState>;
    const mergedTemplates = { ...DEFAULT_PRINT_PREFERENCES.templates };
    for (const key of Object.keys(mergedTemplates) as Array<
      keyof PrintPreferencesState["templates"]
    >) {
      const saved = parsed.templates?.[key];
      if (saved) {
        mergedTemplates[key] = {
          ...mergedTemplates[key],
          ...saved,
          margins: {
            ...mergedTemplates[key].margins,
            ...(saved.margins ?? {}),
          },
          summarySections: {
            ...mergedTemplates[key].summarySections,
            ...(saved.summarySections ?? {}),
          },
        };
      }
    }
    return {
      defaultDocType: parsed.defaultDocType ?? DEFAULT_PRINT_PREFERENCES.defaultDocType,
      templates: mergedTemplates,
    };
  } catch {
    return DEFAULT_PRINT_PREFERENCES;
  }
}

export function loadPrintPreferences(): PrintPreferencesState {
  if (typeof window === "undefined") return DEFAULT_PRINT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    cachedParsed = parsePreferences(raw);
    return cachedParsed;
  } catch {
    return DEFAULT_PRINT_PREFERENCES;
  }
}

export function savePrintPreferences(next: PrintPreferencesState) {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedParsed = next;
    window.dispatchEvent(new Event(EVENT_NAME));
  } catch {
    // ignore storage quota errors
  }
}

export function updateTemplatePreference(
  docType: Exclude<PrintDocType, "patient-list">,
  patch: Partial<PrintTemplateConfig>,
) {
  const current = loadPrintPreferences();
  const prev = current.templates[docType];
  savePrintPreferences({
    ...current,
    templates: {
      ...current.templates,
      [docType]: {
        ...prev,
        ...patch,
        margins: patch.margins ? { ...patch.margins } : { ...prev.margins },
        summarySections: patch.summarySections
          ? { ...patch.summarySections }
          : { ...prev.summarySections },
      },
    },
  });
}

export function setDefaultPrintTemplate(
  docType: Exclude<PrintDocType, "patient-list">,
) {
  const current = loadPrintPreferences();
  savePrintPreferences({
    ...current,
    defaultDocType: docType,
  });
}

export function resetTemplatePreference(
  docType: Exclude<PrintDocType, "patient-list">,
) {
  const current = loadPrintPreferences();
  const fresh = getDefaultConfigForType(docType);
  savePrintPreferences({
    ...current,
    templates: {
      ...current.templates,
      [docType]: fresh,
    },
  });
}

function subscribePrefs(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(EVENT_NAME, cb);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(EVENT_NAME, cb);
  };
}

export function usePrintPreferences(): PrintPreferencesState {
  return useSyncExternalStore(
    subscribePrefs,
    loadPrintPreferences,
    () => DEFAULT_PRINT_PREFERENCES,
  );
}
