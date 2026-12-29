import type { DigitalPrescription, PrescriptionDraft } from "./admin-rx-types";

export const RX_DRAFTS_STORAGE_KEY = "aastha_rx_drafts_v1";
const RX_DRAFT_SYNC_CHANNEL = "aastha_rx_drafts_sync_v1";

const TAB_ID =
  typeof window !== "undefined"
    ? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    : "server";

let cachedRaw: string | null | undefined;
let cachedMap: Record<string, PrescriptionDraft> = {};
let syncChannel: BroadcastChannel | null = null;

function getDraftKey(prescriptionId: string, patientId: string): string {
  return `${patientId}::${prescriptionId}`;
}

function getChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!syncChannel) {
    try {
      syncChannel = new BroadcastChannel(RX_DRAFT_SYNC_CHANNEL);
    } catch {
      syncChannel = null;
    }
  }
  return syncChannel;
}

export function readAllRxDrafts(): Record<string, PrescriptionDraft> {
  if (typeof window === "undefined") return cachedMap;
  try {
    const raw = window.localStorage.getItem(RX_DRAFTS_STORAGE_KEY);
    if (raw === cachedRaw) return cachedMap;
    cachedRaw = raw;
    if (!raw) {
      cachedMap = {};
      return cachedMap;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      cachedMap = parsed as Record<string, PrescriptionDraft>;
      return cachedMap;
    }
  } catch {
    // Graceful fallback — never fake save success or crash UI
  }
  cachedMap = {};
  return cachedMap;
}

export function readRxDraft(
  prescriptionId: string,
  patientId: string,
): PrescriptionDraft | null {
  const all = readAllRxDrafts();
  const entry = all[getDraftKey(prescriptionId, patientId)];
  if (!entry) return null;
  // Strict patient + prescription isolation guard
  if (entry.patientId !== patientId || entry.prescriptionId !== prescriptionId) {
    return null;
  }
  return entry;
}

export function findLatestDraftForContext(params: {
  patientId: string;
  caseId?: string;
  visitId?: string;
}): PrescriptionDraft | null {
  const all = Object.values(readAllRxDrafts()).filter((d) => {
    if (d.patientId !== params.patientId) return false;
    if (params.visitId && d.visitId === params.visitId) return true;
    if (params.caseId && d.caseId === params.caseId) return true;
    return !params.caseId && !params.visitId;
  });
  if (all.length === 0) return null;
  return all.sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1))[0];
}

export function saveRxDraft(params: {
  prescription: DigitalPrescription;
  baseRevision: number;
}):
  | { ok: true; draft: PrescriptionDraft; conflict?: PrescriptionDraft }
  | { ok: false; error: string } {
  if (typeof window === "undefined") {
    return { ok: false, error: "Browser storage unavailable." };
  }
  const rx = params.prescription;
  const key = getDraftKey(rx.id, rx.patientId);
  try {
    const all = { ...readAllRxDrafts() };
    const existing = all[key];
    if (
      existing &&
      existing.tabId !== TAB_ID &&
      existing.baseRevision > params.baseRevision
    ) {
      return { ok: true, draft: existing, conflict: existing };
    }
    const draft: PrescriptionDraft = {
      draftKey: key,
      prescriptionId: rx.id,
      patientId: rx.patientId,
      caseId: rx.caseId,
      visitId: rx.visitId,
      assignedDoctor: rx.assignedDoctor,
      baseRevision: params.baseRevision,
      savedAt: new Date().toISOString(),
      tabId: TAB_ID,
      prescription: rx,
    };
    all[key] = draft;
    const raw = JSON.stringify(all);
    window.localStorage.setItem(RX_DRAFTS_STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedMap = all;
    getChannel()?.postMessage({ type: "rx-draft-updated", key, tabId: TAB_ID });
    return { ok: true, draft };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Unable to save prescription draft to browser storage.",
    };
  }
}

export function deleteRxDraft(prescriptionId: string, patientId: string): void {
  if (typeof window === "undefined") return;
  const key = getDraftKey(prescriptionId, patientId);
  try {
    const all = { ...readAllRxDrafts() };
    if (!(key in all)) return;
    delete all[key];
    const raw = JSON.stringify(all);
    window.localStorage.setItem(RX_DRAFTS_STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedMap = all;
    getChannel()?.postMessage({ type: "rx-draft-deleted", key, tabId: TAB_ID });
  } catch {
    // Ignore storage cleanup error
  }
}
