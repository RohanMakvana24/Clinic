import type { CaseDraft, ConsultationVisit } from "./admin-case-types";

export const CASE_DRAFTS_STORAGE_KEY = "aastha_case_drafts_v1";
const DRAFT_SYNC_CHANNEL = "aastha_case_drafts_sync_v1";

const TAB_ID =
  typeof window !== "undefined"
    ? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    : "server";

let cachedRaw: string | null | undefined;
let cachedMap: Record<string, CaseDraft> = {};
let syncChannel: BroadcastChannel | null = null;

function getDraftKey(caseId: string, visitId: string): string {
  return `${caseId}::${visitId}`;
}

function getChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!syncChannel) {
    try {
      syncChannel = new BroadcastChannel(DRAFT_SYNC_CHANNEL);
    } catch {
      syncChannel = null;
    }
  }
  return syncChannel;
}

export function readAllCaseDrafts(): Record<string, CaseDraft> {
  if (typeof window === "undefined") return cachedMap;
  try {
    const raw = window.localStorage.getItem(CASE_DRAFTS_STORAGE_KEY);
    if (raw === cachedRaw) return cachedMap;
    cachedRaw = raw;
    if (!raw) {
      cachedMap = {};
      return cachedMap;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      cachedMap = parsed as Record<string, CaseDraft>;
      return cachedMap;
    }
  } catch {
    // Graceful fallback — never crash UI on storage issues
  }
  cachedMap = {};
  return cachedMap;
}

export function readCaseDraft(
  caseId: string,
  visitId: string,
  patientId?: string,
): CaseDraft | null {
  const all = readAllCaseDrafts();
  const entry = all[getDraftKey(caseId, visitId)];
  if (!entry) return null;
  // Strict patient + visit isolation guard
  if (patientId && entry.patientId !== patientId) return null;
  return entry;
}

export function saveCaseDraft(params: {
  caseId: string;
  visitId: string;
  patientId: string;
  baseRevision: number;
  visit: ConsultationVisit;
}):
  | { ok: true; draft: CaseDraft; conflict?: CaseDraft }
  | { ok: false; error: string } {
  if (typeof window === "undefined") {
    return { ok: false, error: "Browser storage unavailable." };
  }
  const key = getDraftKey(params.caseId, params.visitId);
  try {
    const all = { ...readAllCaseDrafts() };
    const existing = all[key];
    // Cross-tab conflict detection: warn if another tab saved a newer revision
    if (
      existing &&
      existing.tabId !== TAB_ID &&
      existing.baseRevision > params.baseRevision
    ) {
      return { ok: true, draft: existing, conflict: existing };
    }
    const draft: CaseDraft = {
      draftKey: key,
      caseId: params.caseId,
      visitId: params.visitId,
      patientId: params.patientId,
      baseRevision: params.baseRevision,
      savedAt: new Date().toISOString(),
      tabId: TAB_ID,
      visit: params.visit,
    };
    all[key] = draft;
    const raw = JSON.stringify(all);
    window.localStorage.setItem(CASE_DRAFTS_STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedMap = all;
    getChannel()?.postMessage({ type: "draft-updated", key, tabId: TAB_ID });
    return { ok: true, draft };
  } catch (err) {
    // Never fake save success when quota or storage errors happen
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Unable to save draft to browser storage.",
    };
  }
}

export function deleteCaseDraft(caseId: string, visitId: string): void {
  if (typeof window === "undefined") return;
  const key = getDraftKey(caseId, visitId);
  try {
    const all = { ...readAllCaseDrafts() };
    if (!(key in all)) return;
    delete all[key];
    const raw = JSON.stringify(all);
    window.localStorage.setItem(CASE_DRAFTS_STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedMap = all;
    getChannel()?.postMessage({ type: "draft-deleted", key, tabId: TAB_ID });
  } catch {
    // Ignore storage cleanup errors
  }
}
