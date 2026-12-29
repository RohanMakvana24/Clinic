// Isolated Billing Draft Persistence (debounced auto-save + recovery)
// Uses its own localStorage key so it never interferes with main clinic records.

import type { BillingDraft } from "./admin-billing-types";

export const BILLING_DRAFTS_KEY = "aastha_billing_drafts_v1";

type DraftStoreShape = {
  version: number;
  drafts: Record<string, BillingDraft>;
};

export function loadBillingDrafts(): {
  available: boolean;
  drafts: Record<string, BillingDraft>;
} {
  if (typeof window === "undefined") return { available: false, drafts: {} };
  try {
    const raw = window.localStorage.getItem(BILLING_DRAFTS_KEY);
    if (!raw) return { available: true, drafts: {} };
    const parsed = JSON.parse(raw) as Partial<DraftStoreShape>;
    if (!parsed || typeof parsed !== "object" || !parsed.drafts) {
      return { available: true, drafts: {} };
    }
    return { available: true, drafts: parsed.drafts };
  } catch {
    return { available: false, drafts: {} };
  }
}

export function saveBillingDraft(key: string, draft: BillingDraft): boolean {
  if (typeof window === "undefined") return false;
  try {
    const current = loadBillingDrafts();
    const next: DraftStoreShape = {
      version: 1,
      drafts: {
        ...current.drafts,
        [key]: { ...draft, savedAt: new Date().toISOString() },
      },
    };
    window.localStorage.setItem(BILLING_DRAFTS_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

export function removeBillingDraft(key: string): void {
  if (typeof window === "undefined") return;
  try {
    const current = loadBillingDrafts();
    if (!(key in current.drafts)) return;
    const nextDrafts = { ...current.drafts };
    delete nextDrafts[key];
    const next: DraftStoreShape = { version: 1, drafts: nextDrafts };
    window.localStorage.setItem(BILLING_DRAFTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage error
  }
}

export function getLatestBillingDraft(key = "new"): BillingDraft | null {
  const { drafts } = loadBillingDrafts();
  return drafts[key] ?? null;
}
