import type { DocumentDraft } from "./admin-documents-types";

const DRAFT_STORAGE_KEY = "aastha_doc_drafts_v1";
const TAB_ID_KEY = "aastha_doc_tab_id";

function getTabId(): string {
  if (typeof window === "undefined") return "server";
  try {
    let id = window.sessionStorage.getItem(TAB_ID_KEY);
    if (!id) {
      id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      window.sessionStorage.setItem(TAB_ID_KEY, id);
    }
    return id;
  } catch {
    return "tab-default";
  }
}

function readAllDrafts(): Record<string, DocumentDraft> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, DocumentDraft>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllDrafts(drafts: Record<string, DocumentDraft>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(drafts));
  } catch {
    // ignore quota errors
  }
}

export function makeDocumentDraftKey(params: { documentId?: string; patientId?: string; type: string }): string {
  if (params.documentId) return `edit:${params.documentId}`;
  return `new:${params.type}:${params.patientId || "unselected"}`;
}

export function saveDocumentDraft(draft: Omit<DocumentDraft, "savedAt" | "tabId">): DocumentDraft {
  const full: DocumentDraft = { ...draft, savedAt: new Date().toISOString(), tabId: getTabId() };
  const all = readAllDrafts();
  all[draft.draftKey] = full;
  writeAllDrafts(all);
  return full;
}

export function loadDocumentDraft(draftKey: string): DocumentDraft | null {
  return readAllDrafts()[draftKey] ?? null;
}

export function loadDocumentDraftForPatient(draftKey: string, expectedPatientId: string): DocumentDraft | null {
  const draft = loadDocumentDraft(draftKey);
  if (!draft) return null;
  if (expectedPatientId && draft.patientId && draft.patientId !== expectedPatientId) return null;
  return draft;
}

export function deleteDocumentDraft(draftKey: string): void {
  const all = readAllDrafts();
  if (!(draftKey in all)) return;
  delete all[draftKey];
  writeAllDrafts(all);
}
