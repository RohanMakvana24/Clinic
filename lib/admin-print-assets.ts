"use client";

import { useSyncExternalStore } from "react";
import { deleteDocumentBlob, getDocumentBlob, saveDocumentBlob } from "./admin-doc-db";
import { DEFAULT_CUSTOM_PRINT_TEMPLATES, DEFAULT_GLOBAL_PRINT_SETTINGS, DEFAULT_PAPER_PRESETS } from "./admin-documents";
import type { CustomPrintTemplate, GlobalPrintSettings, PaperPreset, PrintActivityAction, PrintActivityEntry } from "./admin-documents-types";

const CUSTOM_TEMPLATES_KEY = "aastha_custom_templates_v1";
const GLOBAL_PRINT_SETTINGS_KEY = "aastha_global_print_settings_v1";
const PAPER_PRESETS_KEY = "aastha_paper_presets_v1";
const PRINT_ACTIVITY_KEY = "aastha_print_activity_v1";
const CHANGE_EVENT = "aastha-phase9-print-assets-change";
const LOGO_ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp"];
const LOGO_MAX_BYTES = 2 * 1024 * 1024;

function emitChange() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === CUSTOM_TEMPLATES_KEY || e.key === GLOBAL_PRINT_SETTINGS_KEY || e.key === PAPER_PRESETS_KEY || e.key === PRINT_ACTIVITY_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, cb);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, cb);
  };
}

export function validateLogoFile(file: File): string | null {
  if (!LOGO_ALLOWED_TYPES.includes(file.type)) return "Upload a PNG, JPG, or WebP logo image.";
  if (file.size > LOGO_MAX_BYTES) return "Logo image must be 2 MB or smaller.";
  return null;
}

export async function saveClinicLogoBlob(file: File, key = "clinic-logo-primary"): Promise<{ blobKey: string }> {
  const err = validateLogoFile(file);
  if (err) throw new Error(err);
  await saveDocumentBlob(key, file);
  emitChange();
  return { blobKey: key };
}

export async function loadClinicLogoBlob(key = "clinic-logo-primary"): Promise<Blob | null> {
  return getDocumentBlob(key);
}

export async function deleteClinicLogoBlob(key = "clinic-logo-primary"): Promise<void> {
  await deleteDocumentBlob(key);
  emitChange();
}

let cachedTemplatesRaw: string | null | undefined;
let cachedTemplatesVal: CustomPrintTemplate[] = DEFAULT_CUSTOM_PRINT_TEMPLATES;

export function getCustomPrintTemplates(): CustomPrintTemplate[] {
  if (typeof window === "undefined") return DEFAULT_CUSTOM_PRINT_TEMPLATES;
  try {
    const raw = window.localStorage.getItem(CUSTOM_TEMPLATES_KEY);
    if (raw === cachedTemplatesRaw) return cachedTemplatesVal;
    cachedTemplatesRaw = raw;
    if (!raw) { cachedTemplatesVal = DEFAULT_CUSTOM_PRINT_TEMPLATES; return cachedTemplatesVal; }
    const parsed = JSON.parse(raw) as CustomPrintTemplate[];
    cachedTemplatesVal = Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CUSTOM_PRINT_TEMPLATES;
    return cachedTemplatesVal;
  } catch {
    return DEFAULT_CUSTOM_PRINT_TEMPLATES;
  }
}

export function saveCustomPrintTemplates(list: CustomPrintTemplate[]): void {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(list);
    window.localStorage.setItem(CUSTOM_TEMPLATES_KEY, raw);
    cachedTemplatesRaw = raw;
    cachedTemplatesVal = list;
    emitChange();
  } catch { /* ignore */ }
}

export function upsertCustomPrintTemplate(tpl: CustomPrintTemplate): void {
  const current = getCustomPrintTemplates();
  const exists = current.some((t) => t.id === tpl.id);
  const next = exists
    ? current.map((t) => (t.id === tpl.id ? { ...tpl, version: tpl.version + 1, updatedAt: new Date().toISOString() } : t))
    : [{ ...tpl, updatedAt: new Date().toISOString() }, ...current];
  saveCustomPrintTemplates(next);
}

export function useCustomPrintTemplates(): CustomPrintTemplate[] {
  return useSyncExternalStore(subscribe, getCustomPrintTemplates, () => DEFAULT_CUSTOM_PRINT_TEMPLATES);
}

let cachedSettingsRaw: string | null | undefined;
let cachedSettingsVal: GlobalPrintSettings = DEFAULT_GLOBAL_PRINT_SETTINGS;

export function getGlobalPrintSettings(): GlobalPrintSettings {
  if (typeof window === "undefined") return DEFAULT_GLOBAL_PRINT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(GLOBAL_PRINT_SETTINGS_KEY);
    if (raw === cachedSettingsRaw) return cachedSettingsVal;
    cachedSettingsRaw = raw;
    if (!raw) { cachedSettingsVal = DEFAULT_GLOBAL_PRINT_SETTINGS; return cachedSettingsVal; }
    const parsed = JSON.parse(raw) as Partial<GlobalPrintSettings>;
    cachedSettingsVal = {
      ...DEFAULT_GLOBAL_PRINT_SETTINGS,
      ...parsed,
      prePrintedProfiles: { ...DEFAULT_GLOBAL_PRINT_SETTINGS.prePrintedProfiles, ...(parsed.prePrintedProfiles ?? {}) },
      perDocumentDefaults: { ...DEFAULT_GLOBAL_PRINT_SETTINGS.perDocumentDefaults, ...(parsed.perDocumentDefaults ?? {}) },
    };
    return cachedSettingsVal;
  } catch {
    return DEFAULT_GLOBAL_PRINT_SETTINGS;
  }
}

export function saveGlobalPrintSettings(next: GlobalPrintSettings): void {
  if (typeof window === "undefined") return;
  try {
    const merged: GlobalPrintSettings = { ...next, updatedAt: new Date().toISOString() };
    const raw = JSON.stringify(merged);
    window.localStorage.setItem(GLOBAL_PRINT_SETTINGS_KEY, raw);
    cachedSettingsRaw = raw;
    cachedSettingsVal = merged;
    emitChange();
  } catch { /* ignore */ }
}

export function useGlobalPrintSettings(): GlobalPrintSettings {
  return useSyncExternalStore(subscribe, getGlobalPrintSettings, () => DEFAULT_GLOBAL_PRINT_SETTINGS);
}

let cachedPresetsRaw: string | null | undefined;
let cachedPresetsVal: PaperPreset[] = DEFAULT_PAPER_PRESETS;

export function getPaperPresets(): PaperPreset[] {
  if (typeof window === "undefined") return DEFAULT_PAPER_PRESETS;
  try {
    const raw = window.localStorage.getItem(PAPER_PRESETS_KEY);
    if (raw === cachedPresetsRaw) return cachedPresetsVal;
    cachedPresetsRaw = raw;
    if (!raw) { cachedPresetsVal = DEFAULT_PAPER_PRESETS; return cachedPresetsVal; }
    const parsed = JSON.parse(raw) as PaperPreset[];
    cachedPresetsVal = Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_PAPER_PRESETS;
    return cachedPresetsVal;
  } catch {
    return DEFAULT_PAPER_PRESETS;
  }
}

export function usePaperPresets(): PaperPreset[] {
  return useSyncExternalStore(subscribe, getPaperPresets, () => DEFAULT_PAPER_PRESETS);
}

const PRINT_ACTION_LABELS: Record<PrintActivityAction, string> = {
  print_dialog_opened: "Print dialog opened",
  pdf_export_initiated: "PDF export initiated (browser print)",
  reprint_dialog_opened: "Reprint dialog opened",
  bulk_print_dialog_opened: "Bulk print dialog opened",
  alignment_test_opened: "Alignment test sheet opened",
};

let cachedActivityRaw: string | null | undefined;
const EMPTY_ACTIVITY: PrintActivityEntry[] = [];
let cachedActivityVal: PrintActivityEntry[] = EMPTY_ACTIVITY;

export function getPrintActivityLog(): PrintActivityEntry[] {
  if (typeof window === "undefined") return EMPTY_ACTIVITY;
  try {
    const raw = window.localStorage.getItem(PRINT_ACTIVITY_KEY);
    if (raw === cachedActivityRaw) return cachedActivityVal;
    cachedActivityRaw = raw;
    if (!raw) { cachedActivityVal = EMPTY_ACTIVITY; return cachedActivityVal; }
    const parsed = JSON.parse(raw) as PrintActivityEntry[];
    cachedActivityVal = Array.isArray(parsed) ? parsed : EMPTY_ACTIVITY;
    return cachedActivityVal;
  } catch {
    return EMPTY_ACTIVITY;
  }
}

export function logPrintActivity(entry: Omit<PrintActivityEntry, "id" | "at" | "actionLabel">): PrintActivityEntry {
  const full: PrintActivityEntry = {
    ...entry,
    id: `pact-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    at: new Date().toISOString(),
    actionLabel: PRINT_ACTION_LABELS[entry.action],
  };
  if (typeof window !== "undefined") {
    try {
      const next = [full, ...getPrintActivityLog()].slice(0, 300);
      const raw = JSON.stringify(next);
      window.localStorage.setItem(PRINT_ACTIVITY_KEY, raw);
      cachedActivityRaw = raw;
      cachedActivityVal = next;
      emitChange();
    } catch { /* ignore */ }
  }
  return full;
}

export function clearPrintActivityLog(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PRINT_ACTIVITY_KEY, "[]");
    cachedActivityRaw = "[]";
    cachedActivityVal = EMPTY_ACTIVITY;
    emitChange();
  } catch { /* ignore */ }
}

export function usePrintActivityLog(): PrintActivityEntry[] {
  return useSyncExternalStore(subscribe, getPrintActivityLog, () => EMPTY_ACTIVITY);
}
