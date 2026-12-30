import {currentRole} from "./admin-roles";
import { expenseChange, pettyCash, supplierPaid } from "./admin-reports";
import { initPharmacy, addDemoMedicines, processStock, alerts as pharmacyAlerts, clinicDay, type Task, type Fields } from "./admin-pharmacy";
import { addDaysISO, formatId } from "./admin-format";
import {
  canTransitionQueueStatus,
  findDuplicateActiveToken,
  formatTokenNumber,
  getActiveDoctorToken,
  getKolkataDateISO,
  getNextCallableToken,
  getNextDailyTokenNumber,
  isTokenOnDate,
} from "./admin-queue";
import { buildPhase6SeedData } from "./admin-case-seed";
import { buildPhase7SeedData, getDefaultPrescriptionTemplates, getDefaultInstructionSnippets } from "./admin-rx-seed";
import { buildPhase8SeedAndMigration } from "./admin-billing-seed";
import { buildPhase9SeedAndMigration, PHASE9_MIGRATION_VERSION } from "./admin-documents-seed";
import {
  calculateInclusiveDays,
  createDefaultLetterhead,
  getDocumentTypeDef,
  nextDocumentNumber,
  sanitizeDocumentHtml,
  stripHtmlToPlainText,
  TYPOGRAPHY_PRESETS,
  validateDocumentForFinalization,
} from "./admin-documents";
import type {
  DocumentFields,
  DocumentLanguage,
  DocumentSnapshot,
  DocumentStoreMeta,
  DocumentTemplateDef,
  ExtendedPaperSize,
  GeneratedDocument,
  GeneratedDocumentStatus,
  GeneratedDocumentType,
  InvestigationStatus,
  LetterheadConfiguration,
  MarginMm,
  ReferralRecipient,
  TypographyConfig,
} from "./admin-documents-types";
import {
  calculateInvoiceTotalsPaise,
  computeDailyCollectionSummary,
  computeInvoiceFinancialState,
  DEFAULT_BILLING_PREFERENCES,
  getKolkataTime24,
  nextBillingNumber,
  paiseToRupees,
  reconcileInvoice,
  validateRefundPaise,
} from "./admin-billing";
import type {
  BillingInvoice,
  BillingInvoiceCategory,
  BillingInvoiceItem,
  BillingPayment,
  BillingPaymentMethod,
  BillingPreferences,
  BillingRefund,
  BillingService,
  CashDenominationCount,
  CashMovement,
  CashMovementType,
  DailyClosing,
  InvoiceAdjustment,
  InvoiceDiscount,
  PaymentAllocation,
  PaymentComponent,
  PaymentComponentStatus,
  PaymentReceipt,
  RefundKind,
  RefundReason,
} from "./admin-billing-types";
import {
  buildLegacyPrescriptionSummary,
  getFollowUpTimeBadge,
  getFollowUpWorkflowStatus,
} from "./admin-rx";
import type {
  DigitalPrescription,
  FollowUpContactAttempt,
  FollowUpReminderState,
  FollowUpWorkflowStatus,
  InstructionSnippet,
  MedicineCatalogEntry,
  PrescriptionRevision,
  PrescriptionTemplate,
  SavedMedicineEntry,
} from "./admin-rx-types";
import type {
  CaseActivity,
  CaseCategory,
  CaseRevision,
  CaseRevisionChange,
  CaseTemplate,
  ClinicalCase,
  ConsultationMode,
  ConsultationVisit,
  DoctorTextSnippet,
  VisitType,
} from "./admin-case-types";
import {
  buildCasePaperSummaryFromVisit,
  cToF,
  createEmptyVisit,
  formatCaseNumber,
  formatVisitId,
  getVisitPrimaryComplaintText,
  getVisitPrimaryDiagnosisText,
  getDefaultCaseTemplates,
} from "./admin-cases";
import {
  CLINIC_STORE_VERSION,
  createSeedClinicState,
  clinicProfile,
} from "./admin-seed";
import type {
  ActivityLog,
  Appointment,
  CasePaper,
  ClinicStats,
  ClinicStoreState,
  DoctorNote,
  Expense,
  FollowUp,
  Invoice,
  Medicine,
  Patient,
  PatientDocument,
  Payment,
  Prescription,
  QueueToken,
  StaffMember,
  Supplier,
  VitalRecord,
} from "./admin-types";

export const CLINIC_STORE_KEY = "aastha_admin_store_v1";
const CLINIC_STORE_EVENT = "aastha-admin-store-change";
const CLINIC_BROADCAST_CHANNEL = "aastha_clinic_sync_v1";

type ClinicSyncMessage = {
  type: "store-updated" | "new-online-request";
  at: number;
  appointmentId?: string;
  patientName?: string;
};

const onlineArrivalListeners = new Set<
  (payload: { appointmentId: string; patientName: string }) => void
>();
let sharedChannel: BroadcastChannel | null = null;

function getSyncChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!sharedChannel) {
    try {
      sharedChannel = new BroadcastChannel(CLINIC_BROADCAST_CHANNEL);
      sharedChannel.onmessage = (event: MessageEvent<ClinicSyncMessage>) => {
        const data = event.data;
        if (!data || typeof data !== "object") return;
        cachedRaw = undefined;
        emitStoreChange();
        if (
          data.type === "new-online-request" &&
          data.appointmentId &&
          data.patientName
        ) {
          onlineArrivalListeners.forEach((fn) =>
            fn({
              appointmentId: data.appointmentId!,
              patientName: data.patientName!,
            }),
          );
        }
      };
    } catch {
      return null;
    }
  }
  return sharedChannel;
}

function broadcastSync(msg: ClinicSyncMessage): void {
  const ch = getSyncChannel();
  if (!ch) return;
  try {
    ch.postMessage(msg);
  } catch {
    // Ignore channel errors in restricted contexts
  }
}

export function subscribeOnlineRequestArrivals(
  callback: (payload: { appointmentId: string; patientName: string }) => void,
): () => void {
  if (typeof window === "undefined") return () => {};
  getSyncChannel();
  onlineArrivalListeners.add(callback);
  return () => {
    onlineArrivalListeners.delete(callback);
  };
}

let memoryStore: ClinicStoreState | null = null;
let cachedRaw: string | null | undefined;

export function nextSequenceId(
  prefix: Parameters<typeof formatId>[0],
  existingIds: readonly string[],
  digits = 5,
): string {
  let maxSeq = 0;
  for (const id of existingIds) {
    const parts = id.split("-");
    const numeric = Number(parts[parts.length - 1]);
    if (Number.isFinite(numeric) && numeric > maxSeq) {
      maxSeq = numeric;
    }
  }
  return formatId(prefix, maxSeq + 1, digits);
}

function isValidStore(value: unknown): value is ClinicStoreState {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.version === CLINIC_STORE_VERSION &&
    Array.isArray(candidate.patients) &&
    Array.isArray(candidate.appointments) &&
    Array.isArray(candidate.invoices) &&
    Array.isArray(candidate.payments) &&
    Array.isArray(candidate.medicines) &&
    Array.isArray(candidate.notifications) &&
    Array.isArray(candidate.activityLogs) &&
    Array.isArray(candidate.vitals) &&
    Array.isArray(candidate.documents) &&
    Array.isArray(candidate.patientNotes)
  );
}

function emitStoreChange(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(CLINIC_STORE_EVENT));
}

function persistStore(
  state: ClinicStoreState,
  syncMsg?: ClinicSyncMessage,
  emit = true,
  requireStorage = false,
): void {
  const inventoryChanged = memoryStore?.pharmacy && state.pharmacy !== memoryStore.pharmacy;
  if (typeof window === "undefined") { memoryStore = state; return; }
  try {
    const serialized = JSON.stringify(state);
    window.localStorage.setItem(CLINIC_STORE_KEY, serialized);
    cachedRaw = serialized;
  } catch {
    if (requireStorage) throw new Error("Browser storage unavailable. Visit not saved.");
    if (!inventoryChanged && memoryStore && state.expenses !== memoryStore.expenses) throw new Error("Storage unavailable. Expense was not saved.");
    if (inventoryChanged) throw new Error("Storage unavailable. No inventory changes saved.");
    // Graceful fallback when localStorage is unavailable or quota exceeded:
    // keep cachedRaw as null so repeated getSnapshot calls reuse memoryStore.
    cachedRaw = null;
  }
  memoryStore = state;
  if (emit) {
    emitStoreChange();
    broadcastSync(syncMsg ?? { type: "store-updated", at: Date.now() });
  }
}

const sampleInstructions = new Set(["RXSN-00001", "RXSN-00002", "RXSN-00003"]);
function defaultInstructions(date: string) {
  return getDefaultInstructionSnippets(date).filter((row) => !sampleInstructions.has(row.id));
}
function emptyClinic(): ClinicStoreState {
  const seededAt = new Date().toISOString();
  const clinic: ClinicStoreState = {
    version: CLINIC_STORE_VERSION,
    seededAt,
    demoRemoved: true,
    doctor: clinicProfile(),
    staff: [],
    patients: [],
    appointments: [],
    queueTokens: [],
    casePapers: [],
    prescriptions: [],
    followUps: [],
    invoices: [],
    payments: [],
    medicines: [],
    suppliers: [],
    expenses: [],
    notifications: [],
    activityLogs: [],
    vitals: [],
    documents: [],
    patientNotes: [],
    clinicalCases: [],
    consultationVisits: [],
    caseRevisions: [],
    caseActivityLogs: [],
    doctorSnippets: [],
    caseTemplates: getDefaultCaseTemplates(seededAt),
    digitalPrescriptions: [],
    prescriptionRevisions: [],
    medicineCatalog: [],
    savedMedicineEntries: [],
    prescriptionTemplates: getDefaultPrescriptionTemplates(seededAt),
    instructionSnippets: defaultInstructions(seededAt),
  };
  const billing = buildPhase8SeedAndMigration(clinic, false);
  const documents = buildPhase9SeedAndMigration(clinic);
  const fresh = initPharmacy({
    ...clinic,
    ...billing,
    documentTemplates: documents.documentTemplates,
    documentMeta: documents.documentMeta,
    generatedDocuments: [],
    referralRecipients: [],
  });
  addDemoMedicines(fresh);
  return fresh;
}

function prepareRegister(state: ClinicStoreState) {
  const clinic = removeSamples(state);
  addDemoMedicines(clinic);
  persistStore(clinic, undefined, false);
}

// Old registers mixed sample and manually added records in the same arrays.
// Match the original fixture IDs only in a confirmed legacy demo register.
function removeSamples(state: ClinicStoreState): ClinicStoreState {
  if (state.demoRemoved) return state;
  state.demoRemoved = true;
  if (
    !state.activityLogs?.some((log) => log.entityId === "SEED-V1") &&
    !state.patients.some((p) => p.id === "AC-00001" && p.name === "Priya Patel")
  )
    return state;
  const baseSeeded = createSeedClinicState(new Date(state.seededAt));
  const p6Seed = buildPhase6SeedData(baseSeeded);
  const withP6: ClinicStoreState = { ...baseSeeded, ...p6Seed };
  const p7Seed = buildPhase7SeedData(withP6);
  const withP7: ClinicStoreState = { ...withP6, ...p7Seed };
  const p8Seed = buildPhase8SeedAndMigration(withP7);
  const withP8: ClinicStoreState = { ...withP7, ...p8Seed };
  const p9Seed = buildPhase9SeedAndMigration(withP8);
  const seeded: ClinicStoreState = {
    ...withP8,
    generatedDocuments: p9Seed.generatedDocuments,
    documentTemplates: p9Seed.documentTemplates,
    referralRecipients: p9Seed.referralRecipients,
    documentMeta: p9Seed.documentMeta,
  };
  initPharmacy(seeded, true);

  const patientIds = new Set(
    seeded.patients
      .filter((sample) => state.patients.some((p) => p.id === sample.id && p.name === sample.name))
      .map((p) => p.id),
  );
  const pharmacy = state.pharmacy;
  const stockInUse =
    pharmacy &&
    (pharmacy.moves.some((m) => m.kind !== "Opening") ||
      pharmacy.orders.length > 0 ||
      pharmacy.counts.length > 0 ||
      pharmacy.entries.length > 0 ||
      pharmacy.supplies.length > 0);
  const keep = new Set([
    "caseTemplates",
    "prescriptionTemplates",
    "instructionSnippets",
    "documentTemplates",
    "billingServices",
  ]);
  if (stockInUse) {
    // Preserve the stock ledger and its foreign keys once the clinic has posted transactions.
    for (const key of ["medicineCatalog", "medicines", "suppliers"]) keep.add(key);
  }
  state.billingServices = state.billingServices?.map((service) => ({
    ...service,
    description: service.description.replace(" (demo rate).", "."),
  }));
  state.instructionSnippets = state.instructionSnippets?.filter(
    (x) =>
      !sampleInstructions.has(x.id) ||
      !seeded.instructionSnippets?.some(
        (item) => item.id === x.id && item.title === x.title && item.content === x.content,
      ),
  );
  for (const key of Object.keys(seeded) as (keyof ClinicStoreState)[]) {
    const rows = state[key],
      samples = seeded[key];
    if (!Array.isArray(rows) || !Array.isArray(samples) || keep.has(key)) continue;
    const ids = new Map<string, { id: string; name?: string; patientId?: string }>(
      samples.map((row) => [row.id, row]),
    );
    const retained = rows.filter((row) => {
      const sample = ids.get(row.id);
      if (!sample) return true;
      if (sample.name && "name" in row && row.name !== sample.name) return true;
      if ("patientId" in row && row.patientId && !patientIds.has(row.patientId)) return true;
      if (
        sample.patientId &&
        "patientId" in row &&
        (row.patientId !== sample.patientId || !patientIds.has(row.patientId))
      )
        return true;
      return false;
    });
    Object.assign(state, { [key]: retained });
  }
  if (pharmacy && seeded.pharmacy && !stockInUse) {
    const seedLots = new Set(seeded.pharmacy.lots.map((l) => l.id));
    pharmacy.lots = pharmacy.lots.filter((l) => !seedLots.has(l.id));
    pharmacy.moves = pharmacy.moves.filter((m) => !seedLots.has(m.lot));
    const catalog = new Set(state.medicineCatalog?.map((m) => m.id));
    pharmacy.variants = pharmacy.variants.filter((v) => catalog.has(v.medicine));
  }
  return state;
}

export function loadClinicStore(): ClinicStoreState {
  if (typeof window === "undefined") {
    return memoryStore ?? emptyClinic();
  }

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(CLINIC_STORE_KEY);
  } catch {
    if (!memoryStore) memoryStore = emptyClinic();
    return memoryStore;
  }

  if (raw === cachedRaw && memoryStore) {
    return memoryStore;
  }

  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isValidStore(parsed)) {
        if (
          !Array.isArray(parsed.clinicalCases) ||
          !Array.isArray(parsed.consultationVisits) ||
          !Array.isArray(parsed.digitalPrescriptions) ||
          !Array.isArray(parsed.medicineCatalog) ||
          !Array.isArray(parsed.billingInvoices) ||
          !Array.isArray(parsed.billingServices) ||
          !Array.isArray(parsed.generatedDocuments) ||
          !Array.isArray(parsed.documentTemplates) ||
          !Array.isArray(parsed.referralRecipients) ||
          !parsed.documentMeta ||
          (parsed.documentMeta.phase9MigrationVersion ?? 0) < PHASE9_MIGRATION_VERSION
        ) {
          let enriched: ClinicStoreState = { ...parsed };
          if (!Array.isArray(parsed.clinicalCases) || !Array.isArray(parsed.consultationVisits)) {
            const p6 = buildPhase6SeedData(enriched);
            enriched = {
              ...enriched,
              clinicalCases: p6.clinicalCases,
              consultationVisits: p6.consultationVisits,
              caseTemplates: Array.isArray(enriched.caseTemplates)
                ? enriched.caseTemplates
                : p6.caseTemplates,
              caseRevisions: Array.isArray(enriched.caseRevisions)
                ? enriched.caseRevisions
                : p6.caseRevisions,
              caseActivityLogs: Array.isArray(enriched.caseActivityLogs)
                ? enriched.caseActivityLogs
                : p6.caseActivityLogs,
              doctorSnippets: Array.isArray(enriched.doctorSnippets)
                ? enriched.doctorSnippets
                : p6.doctorSnippets,
            };
          }
          if (!Array.isArray(parsed.digitalPrescriptions) || !Array.isArray(parsed.medicineCatalog)) {
            const p7 = buildPhase7SeedData(enriched);
            enriched = {
              ...enriched,
              digitalPrescriptions: Array.isArray(enriched.digitalPrescriptions)
                ? enriched.digitalPrescriptions
                : p7.digitalPrescriptions,
              prescriptionRevisions: Array.isArray(enriched.prescriptionRevisions)
                ? enriched.prescriptionRevisions
                : p7.prescriptionRevisions,
              medicineCatalog: Array.isArray(enriched.medicineCatalog)
                ? enriched.medicineCatalog
                : [],
              savedMedicineEntries: Array.isArray(enriched.savedMedicineEntries)
                ? enriched.savedMedicineEntries
                : [],
              prescriptionTemplates: Array.isArray(enriched.prescriptionTemplates)
                ? enriched.prescriptionTemplates
                : p7.prescriptionTemplates,
              instructionSnippets: Array.isArray(enriched.instructionSnippets)
                ? enriched.instructionSnippets
                : defaultInstructions(enriched.seededAt),
              followUps: p7.followUps,
            };
          }
          if (!Array.isArray(parsed.billingInvoices) || !Array.isArray(parsed.billingServices)) {
            const p8 = buildPhase8SeedAndMigration(enriched, false);
            enriched = { ...enriched, ...p8 };
          }
          if (
            !Array.isArray(enriched.generatedDocuments) ||
            !Array.isArray(enriched.documentTemplates) ||
            !Array.isArray(enriched.referralRecipients) ||
            !enriched.documentMeta ||
            (enriched.documentMeta.phase9MigrationVersion ?? 0) < PHASE9_MIGRATION_VERSION
          ) {
            const p9 = buildPhase9SeedAndMigration({...enriched,patients:[]});
            enriched = {
              ...enriched,
              generatedDocuments: p9.generatedDocuments,
              documentTemplates: p9.documentTemplates,
              referralRecipients: enriched.referralRecipients ?? [],
              documentMeta: p9.documentMeta,
            };
          }
          initPharmacy(enriched);
          prepareRegister(enriched);
          return enriched;
        }
        if (!parsed.pharmacy || !parsed.demoRemoved || !parsed.demoMedicinesAdded) {
          initPharmacy(parsed);
          prepareRegister(parsed);
          return parsed;
        }
        cachedRaw = raw;
        memoryStore = parsed;
        return parsed;
      }
      // Seamless one-time upgrade from v1, v2, or v3 -> v4 preserving existing records
      if (
        parsed &&
        typeof parsed === "object" &&
        ((parsed as Record<string, unknown>).version === 1 ||
          (parsed as Record<string, unknown>).version === 2 ||
          (parsed as Record<string, unknown>).version === 3) &&
        Array.isArray((parsed as Record<string, unknown>).patients) &&
        Array.isArray((parsed as Record<string, unknown>).medicines)
      ) {
        const legacy = parsed as ClinicStoreState;
        const upgraded: ClinicStoreState = {
          ...legacy,
          version: CLINIC_STORE_VERSION,
          vitals: legacy.vitals ?? [],
          documents: legacy.documents ?? [],
          patientNotes: legacy.patientNotes ?? [],
        };
        initPharmacy(upgraded);
        prepareRegister(upgraded);
        return upgraded;
      }
    } catch {
      // Invalid stored data must not be overwritten by a new register.
      return (memoryStore ??= emptyClinic());
    }
  }

  const fresh = emptyClinic();
  persistStore(fresh, undefined, false);
  return fresh;
}

export function subscribeClinicStore(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  getSyncChannel();
  const onStorage = (event: StorageEvent) => {
    if (event.key === CLINIC_STORE_KEY || event.key === null) {
      cachedRaw = undefined;
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CLINIC_STORE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CLINIC_STORE_EVENT, callback);
  };
}

export function getClinicStoreSnapshot(): ClinicStoreState | null {
  if (typeof window === "undefined") return null;
  return loadClinicStore();
}

export function getClinicStoreServerSnapshot(): null {
  return null;
}

/**
 * Recomputes invoice paidAmount, balanceDue, and status from linked payments
 * so financial totals remain mathematically consistent across all mutations.
 */
export function reconcileInvoices(
  invoices: Invoice[],
  payments: Payment[],
  today = addDaysISO(new Date(), 0),
): Invoice[] {
  const paidByInvoice = new Map<string, number>();
  for (const payment of payments) {
    if (payment.status !== "Success") continue;
    paidByInvoice.set(
      payment.invoiceId,
      (paidByInvoice.get(payment.invoiceId) ?? 0) + payment.amount,
    );
  }

  return invoices.map((inv) => {
    const lineSubtotal = inv.lineItems.reduce((sum, item) => sum + item.amount, 0);
    const totalAmount = Math.max(0, lineSubtotal - inv.discount);
    const paidAmount = Math.min(totalAmount, paidByInvoice.get(inv.id) ?? 0);
    const balanceDue = Math.max(0, totalAmount - paidAmount);
    const status: Invoice["status"] =
      balanceDue === 0
        ? "Paid"
        : paidAmount > 0
          ? "Partial"
          : inv.dueDate < today
            ? "Overdue"
            : "Pending";

    return {
      ...inv,
      subtotal: lineSubtotal,
      totalAmount,
      paidAmount,
      balanceDue,
      status,
    };
  });
}

function demoActor(state: ClinicStoreState) {
  const role = currentRole();
  if (role === "Receptionist" && window.sessionStorage.getItem("aastha_workspace") !== "advanced") return "Nurse (demo)";
  return role === "Doctor" ? state.doctor.name : role + " (demo)";
}

function appendActivityLog(
  state: ClinicStoreState,
  action: string,
  entityType: string,
  entityId: string,
  details: string,
  actor?: string,
): ActivityLog[] {
  const entry: ActivityLog = {
    id: nextSequenceId(
      "LOG",
      state.activityLogs.map((log) => log.id),
    ),
    actor: actor ?? demoActor(state),
    action,
    entityType,
    entityId,
    details,
    createdAt: new Date().toISOString(),
  };
  return [entry, ...state.activityLogs].slice(0, 100);
}

// Collect synchronous visit, prescription and billing updates into one store write.
let pendingVisit: ClinicStoreState | undefined;
export function saveVisitTogether(run: (current: ClinicStoreState) => void) {
  if (pendingVisit) throw new Error("Another visit is being saved.");
  const current = loadClinicStore();
  pendingVisit = current;
  let next: ClinicStoreState;
  try {
    run(current);
    next = pendingVisit;
  } finally {
    pendingVisit = undefined;
  }
  persistStore(next, undefined, true, true);
}

export function updateClinicStore(
  updater: (current: ClinicStoreState) => ClinicStoreState,
): ClinicStoreState {
  if (pendingVisit) return (pendingVisit = updater(pendingVisit));
  const current = loadClinicStore();
  const next = updater(current);
  persistStore(next);
  return next;
}

export function commitPharmacy(expected: ClinicStoreState, task: Task, fields: Fields) {
  const current = loadClinicStore();
  if (current !== expected || window.localStorage.getItem(CLINIC_STORE_KEY) !== cachedRaw)
    throw new Error("Clinic records changed. Close and reopen this action to review current balances.");
  const next = structuredClone(current);
  const reference = processStock(next, task, fields, new Date(), demoActor(current));
  persistStore(next);
  return reference;
}

export function refreshClinicStore(): ClinicStoreState {
  cachedRaw = undefined;
  const fresh = loadClinicStore();
  emitStoreChange();
  return fresh;
}

export function computeClinicStats(
  state: ClinicStoreState | null,
  today = addDaysISO(new Date(), 0),
): ClinicStats {
  if (!state) {
    return {
      totalPatients: 0,
      activePatients: 0,
      totalAppointments: 0,
      todaysAppointments: 0,
      upcomingAppointments: 0,
      waitingQueueCount: 0,
      openCasesCount: 0,
      activePrescriptionsCount: 0,
      dueFollowUpsCount: 0,
      overdueFollowUpsCount: 0,
      lowStockMedicinesCount: 0,
      outOfStockMedicinesCount: 0,
      totalBilled: 0,
      totalCollected: 0,
      totalOutstanding: 0,
      totalExpenses: 0,
      netCashFlow: 0,
      unreadNotificationsCount: 0,
      pendingOnlineRequestsCount: 0,
    };
  }

  const stockAlerts = state.pharmacy ? pharmacyAlerts(state.pharmacy, clinicDay()) : null;
  const hasPhase8 = Array.isArray(state.billingInvoices) && state.billingInvoices.length > 0;
  const p8Invoices = state.billingInvoices ?? [];
  const p8Payments = state.billingPayments ?? [];
  const p8Refunds = state.billingRefunds ?? [];
  const p8Adjustments = state.billingAdjustments ?? [];

  const totalBilled = hasPhase8
    ? paiseToRupees(
        p8Invoices
          .filter((inv) => inv.lifecycleStatus !== "Draft" && inv.lifecycleStatus !== "Cancelled")
          .reduce((sum, inv) => sum + inv.invoiceTotalPaise, 0),
      )
    : state.invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);

  const totalCollected = hasPhase8
    ? paiseToRupees(
        Math.max(
          0,
          p8Payments
            .filter((p) => p.status === "Successful")
            .reduce((sum, p) => sum + p.amountPaise, 0) -
            p8Refunds
              .filter((r) => r.status === "Completed")
              .reduce((sum, r) => sum + r.refundAmountPaise, 0),
        ),
      )
    : state.payments
        .filter((p) => p.status === "Success")
        .reduce((sum, p) => sum + p.amount, 0);

  const totalOutstanding = hasPhase8
    ? paiseToRupees(
        p8Invoices
          .filter((inv) => inv.lifecycleStatus !== "Draft" && inv.lifecycleStatus !== "Cancelled")
          .reduce(
            (sum, inv) =>
              sum +
              computeInvoiceFinancialState(inv, p8Payments, p8Refunds, p8Adjustments, today)
                .balanceDuePaise,
            0,
          ),
      )
    : state.invoices.reduce((sum, inv) => sum + inv.balanceDue, 0);

  const paidExpenses = state.expenses.reduce(
    (sum, exp) => sum + (exp.status === "Paid" ? Math.round(exp.amount * 100) : 0),
    0,
  );
  const totalExpenses = (paidExpenses + supplierPaid(state) + pettyCash(state)) / 100;

  return {
    totalPatients: state.patients.length,
    activePatients: state.patients.filter((p) => p.status === "Active").length,
    totalAppointments: state.appointments.length,
    todaysAppointments: state.appointments.filter(
      (a) => a.date === today && a.status !== "Cancelled",
    ).length,
    upcomingAppointments: state.appointments.filter(
      (a) => a.date > today && a.status !== "Cancelled",
    ).length,
    waitingQueueCount: state.queueTokens.filter((q) => q.status === "Waiting").length,
    openCasesCount: state.casePapers.filter((c) => c.status !== "Closed").length,
    activePrescriptionsCount: state.digitalPrescriptions
      ? state.digitalPrescriptions.filter(
          (r) => !r.archivedAt && (r.status === "Finalized" || r.status === "Revised"),
        ).length
      : state.prescriptions.filter((r) => r.status === "Active").length,
    dueFollowUpsCount: state.followUps.filter(
      (f) => getFollowUpTimeBadge(f, today) === "Due Today",
    ).length,
    overdueFollowUpsCount: state.followUps.filter(
      (f) => getFollowUpTimeBadge(f, today) === "Overdue",
    ).length,
    lowStockMedicinesCount: stockAlerts ? stockAlerts.filter(a => a.type === "Low stock").length : state.medicines.filter((m) => m.status === "Low Stock").length,
    outOfStockMedicinesCount: stockAlerts ? stockAlerts.filter(a => a.type === "Out of stock").length : state.medicines.filter((m) => m.status === "Out of Stock").length,
    totalBilled,
    totalCollected,
    totalOutstanding,
    totalExpenses,
    netCashFlow: totalCollected - totalExpenses,
    unreadNotificationsCount: state.notifications.filter((n) => n.unread).length,
    pendingOnlineRequestsCount: state.appointments.filter(
      (a) =>
        (a.onlineRequest || a.source === "Online") &&
        (a.status === "Requested" || a.status === "Scheduled"),
    ).length,
  };
}

// ───────────────────── Domain CRUD Actions ─────────────────────

export const clinicActions = {
  // Patients
  createPatient(
    input: Omit<Patient, "id" | "createdAt" | "totalVisits" | "lastVisit"> & {
      createdAt?: string;
    },
  ) {
    let created!: Patient;
    updateClinicStore((state) => {
      const today = addDaysISO(new Date(), 0);
      const regDate = input.createdAt?.trim() || today;
      created = {
        ...input,
        id: nextSequenceId(
          "AC",
          state.patients.map((p) => p.id),
        ),
        totalVisits: 0,
        lastVisit: regDate,
        createdAt: regDate,
      };
      return {
        ...state,
        patients: [created, ...state.patients],
        activityLogs: appendActivityLog(
          state,
          "Registered patient",
          "Patient",
          created.id,
          `Added ${created.name} (${created.area})`,
        ),
      };
    });
    return created;
  },

  updatePatient(id: string, patch: Partial<Omit<Patient, "id">>) {
    updateClinicStore((state) => {
      const existing = state.patients.find((p) => p.id === id);
      const label = patch.name ?? existing?.name ?? id;
      return {
        ...state,
        patients: state.patients.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        activityLogs: appendActivityLog(
          state,
          "Updated patient",
          "Patient",
          id,
          `Updated profile for ${label} (${id})`,
        ),
      };
    });
  },

  deletePatient(id: string) {
    updateClinicStore((state) => ({
      ...state,
      patients: state.patients.filter((p) => p.id !== id),
      activityLogs: appendActivityLog(
        state,
        "Deleted patient",
        "Patient",
        id,
        `Removed patient record ${id}`,
      ),
    }));
  },

  // Appointments
  createAppointment(input: Omit<Appointment, "id" | "createdAt">) {
    let created!: Appointment;
    updateClinicStore((state) => {
      const nowIso = new Date().toISOString();
      created = {
        ...input,
        id: nextSequenceId(
          "APT",
          state.appointments.map((a) => a.id),
        ),
        createdAt: addDaysISO(new Date(), 0),
        statusHistory:
          input.statusHistory && input.statusHistory.length > 0
            ? input.statusHistory
            : [
                {
                  status: input.status,
                  at: nowIso,
                  note: input.source ? `Booked via ${input.source}` : "Appointment created",
                  by: state.doctor.name,
                },
              ],
      };
      return {
        ...state,
        appointments: [created, ...state.appointments],
        activityLogs: appendActivityLog(
          state,
          "Scheduled appointment",
          "Appointment",
          created.id,
          `Booked ${created.patientName} on ${created.date}`,
        ),
      };
    });
    return created;
  },

  updateAppointment(
    id: string,
    patch: Partial<Omit<Appointment, "id">> & {
      historyEvent?: Omit<NonNullable<Appointment["statusHistory"]>[number], "at"> & {
        at?: string;
      };
    },
  ) {
    const { historyEvent, ...fields } = patch;
    updateClinicStore((state) => {
      const existing = state.appointments.find((a) => a.id === id);
      if (!existing) return state;

      // Prevent duplicate confirmation event if already confirmed and no other changes
      if (
        !historyEvent &&
        fields.status === "Confirmed" &&
        existing.status === "Confirmed" &&
        (!fields.date || fields.date === existing.date) &&
        (!fields.time || fields.time === existing.time)
      ) {
        return state;
      }

      const nowIso = new Date().toISOString();
      const nextHistory = [...(existing.statusHistory ?? [])];
      const dateChanged = Boolean(fields.date && fields.date !== existing.date);
      const timeChanged = Boolean(
        fields.time && fields.time.slice(0, 5) !== existing.time.slice(0, 5),
      );
      const rescheduled = dateChanged || timeChanged;

      const preserveOriginalDate =
        existing.originalDate ?? (rescheduled ? existing.date : undefined);
      const preserveOriginalTime =
        existing.originalTime ??
        (rescheduled ? existing.time.slice(0, 5) : undefined);

      if (fields.statusHistory) {
        // Explicit history supplied by caller
      } else if (historyEvent) {
        nextHistory.push({
          ...historyEvent,
          at: historyEvent.at ?? nowIso,
          by: historyEvent.by ?? demoActor(state),
        });
      } else if (rescheduled) {
        const nextDate = fields.date ?? existing.date;
        const nextTime = (fields.time ?? existing.time).slice(0, 5);
        nextHistory.push({
          status: fields.status ?? existing.status,
          action: "Rescheduled",
          at: nowIso,
          previousDate: existing.date,
          previousTime: existing.time.slice(0, 5),
          newDate: nextDate,
          newTime: nextTime,
          note: `Rescheduled from ${existing.date} ${existing.time.slice(0, 5)} to ${nextDate} ${nextTime}`,
          patientVisible: true,
          patientMessage: fields.patientMessage,
          internalRemark: fields.internalRemark,
          by: demoActor(state),
        });
      } else if (fields.status && fields.status !== existing.status) {
        const actionMap: Record<string, string> = {
          Requested: "Request Submitted",
          Scheduled: "Appointment Scheduled",
          Confirmed: "Appointment Confirmed",
          "Checked In": "Checked In",
          Waiting: "Added to Waiting Queue",
          "In Consultation": "Consultation Started",
          Completed: "Consultation Completed",
          Cancelled: fields.rejectReason
            ? "Appointment Rejected"
            : "Appointment Cancelled",
          "No Show": "Marked No Show",
        };
        nextHistory.push({
          status: fields.status,
          action: actionMap[fields.status] ?? fields.status,
          at: nowIso,
          note:
            fields.status === "Cancelled"
              ? (fields.rejectReason ?? fields.cancelReason)
              : undefined,
          patientVisible: true,
          patientMessage: fields.patientMessage,
          internalRemark: fields.internalRemark,
          by: demoActor(state),
        });
      }

      const logDetails = rescheduled
        ? `Rescheduled ${id} from ${existing.date} ${existing.time.slice(0, 5)} to ${fields.date ?? existing.date} ${(fields.time ?? existing.time).slice(0, 5)}`
        : fields.status
          ? `Status changed to ${fields.status}${fields.cancelReason ? ` (${fields.cancelReason})` : ""}`
          : historyEvent?.action
            ? `${historyEvent.action} on ${id}`
            : `Updated ${id}`;

      // Keep linked queue token session synced on reschedule
      const nextQueueTokens = rescheduled
        ? state.queueTokens.map((t) => {
            if (t.appointmentId !== id || t.status === "Completed" || t.status === "Skipped") {
              return t;
            }
            const hour = Number((fields.time ?? existing.time).slice(0, 2));
            return {
              ...t,
              session: hour < 15 ? ("Morning" as const) : ("Evening" as const),
            };
          })
        : state.queueTokens;

      return {
        ...state,
        appointments: state.appointments.map((a) =>
          a.id === id
            ? {
                ...a,
                ...fields,
                originalDate: preserveOriginalDate,
                originalTime: preserveOriginalTime,
                statusHistory:
                  fields.statusHistory ??
                  (nextHistory.length > 0 ? nextHistory : undefined),
              }
            : a,
        ),
        queueTokens: nextQueueTokens,
        activityLogs: appendActivityLog(
          state,
          rescheduled ? "Rescheduled appointment" : "Updated appointment",
          "Appointment",
          id,
          logDetails,
        ),
      };
    });
  },

  deleteAppointment(id: string) {
    updateClinicStore((state) => ({
      ...state,
      appointments: state.appointments.filter((a) => a.id !== id),
      activityLogs: appendActivityLog(
        state,
        "Deleted appointment",
        "Appointment",
        id,
        `Removed appointment ${id}`,
      ),
    }));
  },

  submitPublicOnlineRequest(input: {
    patientName: string;
    phone: string;
    age?: number;
    gender?: "Female" | "Male" | "Other";
    area?: string;
    patientGroup?: string;
    isExistingPatient: boolean;
    visitType: "New Consultation" | "Follow-up";
    concernTitle: string;
    date: string;
    time: string; // HH:mm
    notes?: string;
    hasReports?: boolean;
    takesMedicines?: boolean;
    clientRequestKey: string;
  }): { ok: true; appointment: Appointment } | { ok: false; reason: string } {
    const state = loadClinicStore();
    const normPhone = input.phone.replace(/\D/g, "").slice(-10);
    const time24 = input.time.slice(0, 5);

    // Prevent duplicate submissions by key or identical active phone/date/time
    const existingDup = state.appointments.find(
      (a) =>
        (a.clientRequestKey && a.clientRequestKey === input.clientRequestKey) ||
        (a.date === input.date &&
          a.time.slice(0, 5) === time24 &&
          a.status !== "Cancelled" &&
          a.status !== "No Show" &&
          (a.patientPhoneRaw ?? "").replace(/\D/g, "").slice(-10) === normPhone &&
          normPhone.length === 10),
    );
    if (existingDup) {
      return {
        ok: false,
        reason: `A request (${existingDup.id}) already exists for this phone number and slot.`,
      };
    }

    // Prevent booking over an already occupied active slot
    const slotConflict = state.appointments.find(
      (a) =>
        a.date === input.date &&
        a.time.slice(0, 5) === time24 &&
        a.status !== "Cancelled" &&
        a.status !== "No Show",
    );
    if (slotConflict) {
      return {
        ok: false,
        reason: "This time slot was just requested or booked. Please choose another available slot.",
      };
    }

    const nowIso = new Date().toISOString();
    const appointment: Appointment = {
      id: nextSequenceId(
        "APT",
        state.appointments.map((a) => a.id),
      ),
      patientId: "PENDING",
      patientName: input.patientName.trim(),
      doctorName: state.doctor.name,
      date: input.date,
      time: time24,
      durationMins: input.visitType === "Follow-up" ? 30 : 30,
      type: input.visitType,
      status: "Requested",
      mode: "Online",
      source: "Online",
      reason: input.concernTitle,
      notes: input.notes?.trim() || undefined,
      fee: input.visitType === "Follow-up" ? 300 : 500,
      createdAt: addDaysISO(new Date(), 0),
      onlineRequest: true,
      submittedAt: nowIso,
      patientPhoneRaw: input.phone.trim(),
      patientAge: input.age,
      patientGender: input.gender,
      patientArea: input.area?.trim() || "Rajkot",
      patientGroup: input.patientGroup,
      isExistingPatientClaim: input.isExistingPatient,
      patientLinked: false,
      hasReports: Boolean(input.hasReports),
      takesMedicines: Boolean(input.takesMedicines),
      clientRequestKey: input.clientRequestKey,
      statusHistory: [
        {
          status: "Requested",
          at: nowIso,
          note: "Submitted online via public appointment page",
          by: input.patientName.trim(),
        },
      ],
    };

    const notifId = `NTF-REQ-${appointment.id}`;
    const alreadyHasNotif = state.notifications.some((n) => n.id === notifId);
    const nextNotifications = alreadyHasNotif
      ? state.notifications
      : [
          {
            id: notifId,
            title: "New online appointment request",
            description: `${appointment.patientName} requested ${appointment.date} at ${appointment.time} (${appointment.id})`,
            createdAt: nowIso,
            category: "appointment" as const,
            unread: true,
            href: "/admin/appointments?tab=online",
          },
          ...state.notifications,
        ];

    const nextState: ClinicStoreState = {
      ...state,
      appointments: [appointment, ...state.appointments],
      notifications: nextNotifications,
      activityLogs: appendActivityLog(
        state,
        "Online request received",
        "Appointment",
        appointment.id,
        `${appointment.patientName} requested ${appointment.date} ${appointment.time} online`,
      ),
    };

    persistStore(nextState, {
      type: "new-online-request",
      at: Date.now(),
      appointmentId: appointment.id,
      patientName: appointment.patientName,
    });
    return { ok: true, appointment };
  },

  cancelPublicOnlineRequest(
    appointmentId: string,
  ): { ok: true } | { ok: false; reason: string } {
    const state = loadClinicStore();
    const target = state.appointments.find((a) => a.id === appointmentId);
    if (!target) {
      return { ok: false, reason: "Appointment request not found." };
    }
    if (
      target.status !== "Requested" &&
      target.status !== "Scheduled" &&
      target.status !== "Confirmed"
    ) {
      return {
        ok: false,
        reason: `Appointments marked "${target.status}" cannot be cancelled online.`,
      };
    }

    const nowIso = new Date().toISOString();
    const reason = "Cancelled by patient via website";
    const notifId = `NTF-CXL-${appointmentId}`;
    const nextNotifications = state.notifications.some((n) => n.id === notifId)
      ? state.notifications
      : [
          {
            id: notifId,
            title: "Online appointment cancelled",
            description: `${target.patientName} cancelled ${target.id} (${target.date} ${target.time})`,
            createdAt: nowIso,
            category: "appointment" as const,
            unread: true,
            href: "/admin/appointments?tab=online",
          },
          ...state.notifications,
        ];

    const nextState: ClinicStoreState = {
      ...state,
      appointments: state.appointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              status: "Cancelled",
              cancelReason: reason,
              cancelCategory: "Patient request",
              patientMessage: reason,
              statusHistory: [
                ...(a.statusHistory ?? []),
                {
                  status: "Cancelled",
                  action: "Appointment Cancelled",
                  at: nowIso,
                  note: reason,
                  patientMessage: reason,
                  patientVisible: true,
                  by: target.patientName,
                },
              ],
            }
          : a,
      ),
      queueTokens: state.queueTokens.map((t) =>
        t.appointmentId === appointmentId ? { ...t, status: "Skipped" } : t,
      ),
      notifications: nextNotifications,
      activityLogs: appendActivityLog(
        state,
        "Online request cancelled",
        "Appointment",
        appointmentId,
        `${target.patientName} cancelled ${appointmentId} from public portal`,
      ),
    };
    persistStore(nextState, { type: "store-updated", at: Date.now() });
    return { ok: true };
  },

  // Queue
  createQueueToken(input: Omit<QueueToken, "id" | "tokenNumber">) {
    let created!: QueueToken;
    updateClinicStore((state) => {
      const dateISO = input.dateISO ?? getKolkataDateISO();

      // Prevent duplicate active tokens for the same appointment or active patient visit today
      const existing = findDuplicateActiveToken(state.queueTokens, dateISO, {
        appointmentId: input.appointmentId,
        patientId: input.patientId,
      });
      if (existing) {
        created = existing;
        return state;
      }

      // Never reuse cancelled/skipped token numbers; reset each IST clinic day
      const nextNum = getNextDailyTokenNumber(state.queueTokens, dateISO);
      const tokenLabel = formatTokenNumber(nextNum);
      const nowIso = new Date().toISOString();
      const linkedAppt = input.appointmentId
        ? state.appointments.find((a) => a.id === input.appointmentId)
        : undefined;

      created = {
        ...input,
        id: nextSequenceId(
          "Q",
          state.queueTokens.map((t) => t.id),
        ),
        tokenNumber: nextNum,
        dateISO,
        checkedInAtIso: input.checkedInAtIso ?? nowIso,
        queueOrder: input.queueOrder ?? nextNum * 10,
        visitType: input.visitType ?? linkedAppt?.type ?? "New Consultation",
        doctorName: input.doctorName ?? linkedAppt?.doctorName ?? state.doctor.name,
        source: input.source ?? (input.appointmentId ? "Appointment" : "Walk-in"),
        consultationStartedAt:
          input.status === "In Consultation"
            ? (input.consultationStartedAt ?? nowIso)
            : input.consultationStartedAt,
        history: [
          {
            action: "Token Generated",
            status: input.status,
            at: nowIso,
            note: `Issued Token ${tokenLabel} (${input.priority})`,
            by: demoActor(state),
          },
        ],
      };

      const nextAppointments = input.appointmentId
        ? state.appointments.map((a) =>
            a.id === input.appointmentId
              ? {
                  ...a,
                  status:
                    a.status === "Requested" ||
                    a.status === "Scheduled" ||
                    a.status === "Confirmed" ||
                    a.status === "Checked In"
                      ? input.status === "In Consultation"
                        ? ("In Consultation" as const)
                        : ("Waiting" as const)
                      : a.status,
                  statusHistory: [
                    ...(a.statusHistory ?? []),
                    {
                      status:
                        input.status === "In Consultation"
                          ? ("In Consultation" as const)
                          : ("Waiting" as const),
                      action: "Token Generated",
                      at: nowIso,
                      note: `Queue token ${tokenLabel} issued (${created.session} Session)`,
                      patientMessage: `Queue token ${tokenLabel} assigned.`,
                      patientVisible: true,
                      by: demoActor(state),
                    },
                  ],
                }
              : a,
          )
        : state.appointments;

      return {
        ...state,
        appointments: nextAppointments,
        queueTokens: [...state.queueTokens, created],
        activityLogs: appendActivityLog(
          state,
          "Issued queue token",
          "Queue",
          created.id,
          `${created.patientName} assigned Token ${tokenLabel} (${created.source})`,
        ),
      };
    });
    return created;
  },

  updateQueueToken(
    id: string,
    patch: Partial<Omit<QueueToken, "id">> & {
      logAction?: string;
      logNote?: string;
    },
  ) {
    const { logAction, logNote, ...fields } = patch;
    updateClinicStore((state) => {
      const target = state.queueTokens.find((q) => q.id === id);
      if (!target) return state;
      const nowIso = new Date().toISOString();
      const tokenLabel = formatTokenNumber(target.tokenNumber);

      const statusChanged = Boolean(fields.status && fields.status !== target.status);
      const priorityChanged = Boolean(
        fields.priority && fields.priority !== target.priority,
      );

      const nextHistory = [...(target.history ?? [])];
      if (logAction || statusChanged || priorityChanged) {
        nextHistory.push({
          action:
            logAction ??
            (statusChanged
              ? `Marked ${fields.status}`
              : `Priority set to ${fields.priority}`),
          status: fields.status ?? target.status,
          at: nowIso,
          note: logNote ?? fields.cancelReason,
          by: state.doctor.name,
        });
      }

      const nextToken: QueueToken = {
        ...target,
        ...fields,
        consultationStartedAt:
          fields.status === "In Consultation" && !target.consultationStartedAt
            ? nowIso
            : (fields.consultationStartedAt ?? target.consultationStartedAt),
        completedAt:
          fields.status === "Completed" && !target.completedAt
            ? nowIso
            : (fields.completedAt ?? target.completedAt),
        cancelledAt:
          fields.status === "Cancelled" && !target.cancelledAt
            ? nowIso
            : (fields.cancelledAt ?? target.cancelledAt),
        history: nextHistory,
      };

      const nextLogs =
        logAction || statusChanged || priorityChanged
          ? appendActivityLog(
              state,
              logAction ?? `Updated Token ${tokenLabel}`,
              "Queue",
              id,
              logNote ??
                `${target.patientName} (Token ${tokenLabel}): ${
                  statusChanged
                    ? `${target.status} → ${fields.status}`
                    : `Priority → ${fields.priority}`
                }`,
            )
          : state.activityLogs;

      return {
        ...state,
        queueTokens: state.queueTokens.map((q) => (q.id === id ? nextToken : q)),
        activityLogs: nextLogs,
      };
    });
  },

  deleteQueueToken(id: string) {
    updateClinicStore((state) => ({
      ...state,
      queueTokens: state.queueTokens.filter((q) => q.id !== id),
    }));
  },

  // Doctor Desk Consultation Controls (Phase 5B — atomic & duplicate-safe)
  callNextPatient(): { ok: boolean; token?: QueueToken; error?: string } {
    let result: { ok: boolean; token?: QueueToken; error?: string } = {
      ok: false,
      error: "Queue unavailable",
    };
    updateClinicStore((state) => {
      if (state.doctorBreak?.onBreak) {
        result = {
          ok: false,
          error: "Doctor is currently on break. Resume availability before calling patients.",
        };
        return state;
      }
      const todayISO = getKolkataDateISO();
      const todaysTokens = state.queueTokens.filter((t) => isTokenOnDate(t, todayISO));
      const active = getActiveDoctorToken(todaysTokens);
      if (active) {
        result = {
          ok: false,
          error: `Token ${formatTokenNumber(active.tokenNumber)} (${active.patientName}) is currently ${active.status}. Complete or skip it first.`,
        };
        return state;
      }
      const next = getNextCallableToken(todaysTokens);
      if (!next) {
        result = { ok: false, error: "No waiting patients left in the queue." };
        return state;
      }
      const nowIso = new Date().toISOString();
      const label = formatTokenNumber(next.tokenNumber);
      const updatedToken: QueueToken = {
        ...next,
        status: "Called",
        calledAt: nowIso,
        recallCount: 0,
        history: [
          ...(next.history ?? []),
          {
            action: "Patient Called",
            status: "Called",
            at: nowIso,
            note: `Called Token ${label} (${next.patientName})`,
            by: state.doctor.name,
          },
        ],
      };
      result = { ok: true, token: updatedToken };

      const nextNotifications = [
        {
          id: nextSequenceId(
            "NOTIF",
            state.notifications.map((n) => n.id),
          ),
          title: `Token ${label} Called`,
          description: `${next.patientName} called to consultation room`,
          createdAt: nowIso,
          category: "system" as const,
          unread: true,
          href: "/admin/queue",
        },
        ...state.notifications,
      ];

      return {
        ...state,
        queueTokens: state.queueTokens.map((t) =>
          t.id === next.id ? updatedToken : t,
        ),
        notifications: nextNotifications,
        activityLogs: appendActivityLog(
          state,
          "Called patient",
          "Queue",
          next.id,
          `Called Token ${label} — ${next.patientName}`,
        ),
      };
    });
    return result;
  },

  recallPatient(tokenId: string): {
    ok: boolean;
    token?: QueueToken;
    error?: string;
  } {
    let result: { ok: boolean; token?: QueueToken; error?: string } = {
      ok: false,
      error: "Token not found",
    };
    updateClinicStore((state) => {
      if (state.doctorBreak?.onBreak) {
        result = {
          ok: false,
          error: "Doctor is currently on break. Resume availability first.",
        };
        return state;
      }
      const target = state.queueTokens.find((t) => t.id === tokenId);
      if (!target) return state;

      if (!canTransitionQueueStatus(target.status, "Called")) {
        result = {
          ok: false,
          error: `Cannot recall a ${target.status} token.`,
        };
        return state;
      }

      const todayISO = getKolkataDateISO();
      const todaysTokens = state.queueTokens.filter((t) => isTokenOnDate(t, todayISO));
      const active = getActiveDoctorToken(todaysTokens);
      if (active && active.id !== target.id) {
        result = {
          ok: false,
          error: `Another patient (Token ${formatTokenNumber(active.tokenNumber)}) is currently ${active.status}.`,
        };
        return state;
      }

      const nowIso = new Date().toISOString();
      const label = formatTokenNumber(target.tokenNumber);
      const nextRecalls = (target.recallCount ?? 0) + 1;
      const wasSkipped = target.status === "Skipped";

      const updatedToken: QueueToken = {
        ...target,
        status: "Called",
        calledAt: target.calledAt ?? nowIso,
        lastRecalledAt: nowIso,
        recallCount: nextRecalls,
        history: [
          ...(target.history ?? []),
          {
            action: wasSkipped ? "Recalled Skipped Patient" : "Patient Recalled",
            status: "Called",
            at: nowIso,
            note: `Recall #${nextRecalls} for Token ${label}`,
            by: state.doctor.name,
          },
        ],
      };
      result = { ok: true, token: updatedToken };

      return {
        ...state,
        queueTokens: state.queueTokens.map((t) =>
          t.id === target.id ? updatedToken : t,
        ),
        activityLogs: appendActivityLog(
          state,
          wasSkipped ? "Recalled skipped patient" : "Recalled patient",
          "Queue",
          target.id,
          `Token ${label} — ${target.patientName} (Recall #${nextRecalls})`,
        ),
      };
    });
    return result;
  },

  startConsultation(tokenId: string): {
    ok: boolean;
    token?: QueueToken;
    error?: string;
  } {
    let result: { ok: boolean; token?: QueueToken; error?: string } = {
      ok: false,
      error: "Token not found",
    };
    updateClinicStore((state) => {
      const target = state.queueTokens.find((t) => t.id === tokenId);
      if (!target) return state;

      if (target.status === "In Consultation") {
        result = { ok: true, token: target };
        return state;
      }
      if (!canTransitionQueueStatus(target.status, "In Consultation")) {
        result = {
          ok: false,
          error: `Cannot start consultation from ${target.status} state.`,
        };
        return state;
      }
      const todayISO = getKolkataDateISO();
      const todaysTokens = state.queueTokens.filter((t) => isTokenOnDate(t, todayISO));
      const activeConsult = todaysTokens.find(
        (t) => t.status === "In Consultation" && t.id !== target.id,
      );
      if (activeConsult) {
        result = {
          ok: false,
          error: `Complete Token ${formatTokenNumber(activeConsult.tokenNumber)} before starting another consultation.`,
        };
        return state;
      }

      const nowIso = new Date().toISOString();
      const label = formatTokenNumber(target.tokenNumber);
      const updatedToken: QueueToken = {
        ...target,
        status: "In Consultation",
        // Preserve existing start timestamp if already recorded so refresh keeps timer intact
        consultationStartedAt: target.consultationStartedAt ?? nowIso,
        history: [
          ...(target.history ?? []),
          {
            action: "Consultation Started",
            status: "In Consultation",
            at: nowIso,
            note: `Started consultation for Token ${label}`,
            by: state.doctor.name,
          },
        ],
      };
      result = { ok: true, token: updatedToken };

      const nextAppointments = target.appointmentId
        ? state.appointments.map((a) =>
            a.id === target.appointmentId
              ? {
                  ...a,
                  status: "In Consultation" as const,
                  statusHistory: [
                    ...(a.statusHistory ?? []),
                    {
                      status: "In Consultation" as const,
                      action: "Consultation Started",
                      at: nowIso,
                      note: `Started via Doctor Desk (Token ${label})`,
                      by: state.doctor.name,
                    },
                  ],
                }
              : a,
          )
        : state.appointments;

      return {
        ...state,
        queueTokens: state.queueTokens.map((t) =>
          t.id === target.id ? updatedToken : t,
        ),
        appointments: nextAppointments,
        activityLogs: appendActivityLog(
          state,
          "Started consultation",
          "Queue",
          target.id,
          `${target.patientName} (Token ${label}) entered consultation`,
        ),
      };
    });
    return result;
  },

  skipQueueToken(
    tokenId: string,
    reason?: string,
  ): { ok: boolean; error?: string } {
    let result: { ok: boolean; error?: string } = {
      ok: false,
      error: "Token not found",
    };
    updateClinicStore((state) => {
      const target = state.queueTokens.find((t) => t.id === tokenId);
      if (!target) return state;

      if (!canTransitionQueueStatus(target.status, "Skipped")) {
        result = {
          ok: false,
          error: `Cannot skip a ${target.status} token.`,
        };
        return state;
      }

      const nowIso = new Date().toISOString();
      const label = formatTokenNumber(target.tokenNumber);
      const note = reason?.trim() || "Patient did not respond / skipped at desk";

      const updatedToken: QueueToken = {
        ...target,
        status: "Skipped",
        history: [
          ...(target.history ?? []),
          {
            action: "Token Skipped",
            status: "Skipped",
            at: nowIso,
            note,
            by: state.doctor.name,
          },
        ],
      };
      result = { ok: true };

      return {
        ...state,
        queueTokens: state.queueTokens.map((t) =>
          t.id === target.id ? updatedToken : t,
        ),
        activityLogs: appendActivityLog(
          state,
          "Skipped queue token",
          "Queue",
          target.id,
          `Skipped Token ${label} (${target.patientName}) — ${note}`,
        ),
      };
    });
    return result;
  },

  completeConsultation(
    tokenId: string,
    opts?: {
      remarks?: string;
      followUpDate?: string;
      durationSeconds?: number;
    },
  ): { ok: boolean; token?: QueueToken; error?: string } {
    let result: { ok: boolean; token?: QueueToken; error?: string } = {
      ok: false,
      error: "Token not found",
    };
    updateClinicStore((state) => {
      const target = state.queueTokens.find((t) => t.id === tokenId);
      if (!target) return state;

      if (target.status === "Completed") {
        result = { ok: false, error: "This consultation is already completed." };
        return state;
      }
      if (!canTransitionQueueStatus(target.status, "Completed")) {
        result = {
          ok: false,
          error: `Cannot complete a ${target.status} token. Start consultation first.`,
        };
        return state;
      }

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const todayISO = getKolkataDateISO(nowMs);
      const label = formatTokenNumber(target.tokenNumber);
      const cleanRemarks = opts?.remarks?.trim() || undefined;
      const cleanFollowUp = opts?.followUpDate?.trim() || undefined;

      const startMs = target.consultationStartedAt
        ? new Date(target.consultationStartedAt).getTime()
        : nowMs;
      const computedDuration = Number.isFinite(startMs)
        ? Math.max(1, Math.floor((nowMs - startMs) / 1000))
        : 0;
      const durationSeconds = opts?.durationSeconds ?? computedDuration;

      const updatedToken: QueueToken = {
        ...target,
        status: "Completed",
        completedAt: nowIso,
        durationSeconds,
        consultationRemarks: cleanRemarks,
        followUpDate: cleanFollowUp,
        history: [
          ...(target.history ?? []),
          {
            action: "Consultation Completed",
            status: "Completed",
            at: nowIso,
            note: cleanRemarks
              ? `Completed (${Math.max(1, Math.round(durationSeconds / 60))}m) — ${cleanRemarks}`
              : `Completed in ${Math.max(1, Math.round(durationSeconds / 60))}m`,
            by: state.doctor.name,
          },
        ],
      };
      result = { ok: true, token: updatedToken };

      // Sync linked appointment to Completed (idempotent)
      const nextAppointments = target.appointmentId
        ? state.appointments.map((a) =>
            a.id === target.appointmentId
              ? {
                  ...a,
                  status: "Completed" as const,
                  statusHistory:
                    a.status === "Completed"
                      ? a.statusHistory
                      : [
                          ...(a.statusHistory ?? []),
                          {
                            status: "Completed" as const,
                            action: "Consultation Completed",
                            at: nowIso,
                            note: `Completed via Doctor Desk (Token ${label})`,
                            by: state.doctor.name,
                          },
                        ],
                }
              : a,
          )
        : state.appointments;

      // Update patient lastVisit and increment visit count once
      const nextPatients = state.patients.map((p) =>
        p.id === target.patientId
          ? {
              ...p,
              lastVisit: todayISO,
              totalVisits:
                p.lastVisit === todayISO && target.appointmentId
                  ? Math.max(1, p.totalVisits)
                  : p.totalVisits + 1,
            }
          : p,
      );

      // Optional Follow-up (prevent duplicate open follow-up on same date for same patient)
      const existingFollowUp = cleanFollowUp
        ? state.followUps.find(
            (f) =>
              f.patientId === target.patientId &&
              f.dueDate === cleanFollowUp &&
              (f.status === "Upcoming" || f.status === "Due Today"),
          )
        : undefined;
      const latestCase = state.casePapers
        .filter((c) => c.patientId === target.patientId)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      const nextFollowUps =
        cleanFollowUp && !existingFollowUp
          ? [
              {
                id: nextSequenceId(
                  "FU",
                  state.followUps.map((f) => f.id),
                ),
                patientId: target.patientId,
                patientName: target.patientName,
                caseId: latestCase?.id ?? "",
                dueDate: cleanFollowUp,
                purpose: cleanRemarks || "Consultation follow-up",
                status:
                  cleanFollowUp === todayISO
                    ? ("Due Today" as const)
                    : ("Upcoming" as const),
              },
              ...state.followUps,
            ]
          : state.followUps;

      // Optional Doctor Note (links remarks cleanly to patient timeline)
      const nextNotes = cleanRemarks
        ? [
            {
              id: nextSequenceId(
                "NOTE",
                state.patientNotes.map((n) => n.id),
              ),
              patientId: target.patientId,
              content: cleanRemarks,
              category: "Clinical" as const,
              author: state.doctor.name,
              createdAt: nowIso,
            },
            ...state.patientNotes,
          ]
        : state.patientNotes;

      return {
        ...state,
        queueTokens: state.queueTokens.map((t) =>
          t.id === target.id ? updatedToken : t,
        ),
        appointments: nextAppointments,
        patients: nextPatients,
        followUps: nextFollowUps,
        patientNotes: nextNotes,
        activityLogs: appendActivityLog(
          state,
          "Completed consultation",
          "Queue",
          target.id,
          `${target.patientName} (Token ${label}) completed in ${Math.max(
            1,
            Math.round(durationSeconds / 60),
          )}m${cleanFollowUp ? ` · Follow-up ${cleanFollowUp}` : ""}`,
        ),
      };
    });
    return result;
  },

  startDoctorBreak(reason?: string) {
    updateClinicStore((state) => {
      if (state.doctorBreak?.onBreak) return state;
      const nowIso = new Date().toISOString();
      const note = reason?.trim() || "Short break";
      return {
        ...state,
        doctorBreak: { onBreak: true, startedAt: nowIso, reason: note },
        activityLogs: appendActivityLog(
          state,
          "Doctor on break",
          "Settings",
          state.doctor.id,
          `${state.doctor.name} started break (${note})`,
        ),
      };
    });
  },

  resumeDoctorAvailability() {
    updateClinicStore((state) => {
      if (!state.doctorBreak?.onBreak) {
        return state;
      }
      return {
        ...state,
        doctorBreak: { onBreak: false },
        activityLogs: appendActivityLog(
          state,
          "Doctor resumed availability",
          "Settings",
          state.doctor.id,
          `${state.doctor.name} resumed consultations`,
        ),
      };
    });
  },

  // Case Papers
  createCasePaper(input: Omit<CasePaper, "id">) {
    let created!: CasePaper;
    updateClinicStore((state) => {
      created = {
        ...input,
        id: nextSequenceId(
          "CASE",
          state.casePapers.map((c) => c.id),
        ),
      };
      return {
        ...state,
        casePapers: [created, ...state.casePapers],
        activityLogs: appendActivityLog(
          state,
          "Created case paper",
          "Case Paper",
          created.id,
          `Opened for ${created.patientName}`,
        ),
      };
    });
    return created;
  },

  updateCasePaper(id: string, patch: Partial<Omit<CasePaper, "id">>) {
    updateClinicStore((state) => ({
      ...state,
      casePapers: state.casePapers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  },

  deleteCasePaper(id: string) {
    updateClinicStore((state) => ({
      ...state,
      casePapers: state.casePapers.filter((c) => c.id !== id),
    }));
  },

  // Prescriptions
  createPrescription(input: Omit<Prescription, "id">) {
    let created!: Prescription;
    updateClinicStore((state) => {
      created = {
        ...input,
        id: nextSequenceId(
          "RX",
          state.prescriptions.map((r) => r.id),
        ),
      };
      return {
        ...state,
        prescriptions: [created, ...state.prescriptions],
        activityLogs: appendActivityLog(
          state,
          "Created prescription",
          "Prescription",
          created.id,
          `Issued for ${created.patientName}`,
        ),
      };
    });
    return created;
  },

  updatePrescription(id: string, patch: Partial<Omit<Prescription, "id">>) {
    updateClinicStore((state) => ({
      ...state,
      prescriptions: state.prescriptions.map((r) =>
        r.id === id ? { ...r, ...patch } : r,
      ),
    }));
  },

  deletePrescription(id: string) {
    updateClinicStore((state) => ({
      ...state,
      prescriptions: state.prescriptions.filter((r) => r.id !== id),
    }));
  },

  // Follow-ups
  createFollowUp(input: Omit<FollowUp, "id">) {
    let created!: FollowUp;
    updateClinicStore((state) => {
      created = {
        ...input,
        id: nextSequenceId(
          "FU",
          state.followUps.map((f) => f.id),
        ),
      };
      return {
        ...state,
        followUps: [created, ...state.followUps],
      };
    });
    return created;
  },

  updateFollowUp(id: string, patch: Partial<Omit<FollowUp, "id">>) {
    updateClinicStore((state) => {
      const target = state.followUps.find((f) => f.id === id);
      const actionLabel =
        patch.status === "Completed"
          ? "Completed follow-up"
          : patch.dueDate
            ? "Rescheduled follow-up"
            : "Updated follow-up";
      const details = target
        ? patch.status === "Completed"
          ? `Marked follow-up completed for ${target.patientName}`
          : patch.dueDate
            ? `Moved ${target.patientName}'s review to ${patch.dueDate}`
            : `Updated review for ${target.patientName}`
        : `Updated ${id}`;
      return {
        ...state,
        followUps: state.followUps.map((f) => (f.id === id ? { ...f, ...patch } : f)),
        activityLogs: appendActivityLog(
          state,
          actionLabel,
          "Follow-up",
          id,
          details,
        ),
      };
    });
  },

  deleteFollowUp(id: string) {
    updateClinicStore((state) => ({
      ...state,
      followUps: state.followUps.filter((f) => f.id !== id),
    }));
  },

  // Invoices & Payments (reconciled automatically!)
  createInvoice(
    input: Omit<
      Invoice,
      "id" | "subtotal" | "totalAmount" | "paidAmount" | "balanceDue" | "status"
    >,
  ) {
    let created!: Invoice;
    updateClinicStore((state) => {
      const id = nextSequenceId(
        "INV",
        state.invoices.map((i) => i.id),
      );
      const draft: Invoice = {
        ...input,
        id,
        subtotal: 0,
        totalAmount: 0,
        paidAmount: 0,
        balanceDue: 0,
        status: "Pending",
      };
      const reconciled = reconcileInvoices([draft, ...state.invoices], state.payments);
      created = reconciled[0];
      return {
        ...state,
        invoices: reconciled,
        activityLogs: appendActivityLog(
          state,
          "Generated invoice",
          "Invoice",
          created.id,
          `Billed ${created.patientName} ₹${created.totalAmount}`,
        ),
      };
    });
    return created;
  },

  deleteInvoice(id: string) {
    updateClinicStore((state) => {
      const remainingPayments = state.payments.filter((p) => p.invoiceId !== id);
      const remainingInvoices = state.invoices.filter((i) => i.id !== id);
      return {
        ...state,
        invoices: remainingInvoices,
        payments: remainingPayments,
      };
    });
  },

  createPayment(input: Omit<Payment, "id">) {
    let created!: Payment;
    updateClinicStore((state) => {
      created = {
        ...input,
        id: nextSequenceId(
          "PAY",
          state.payments.map((p) => p.id),
        ),
      };
      const payments = [created, ...state.payments];
      return {
        ...state,
        payments,
        invoices: reconcileInvoices(state.invoices, payments),
        activityLogs: appendActivityLog(
          state,
          "Recorded payment",
          "Payment",
          created.id,
          `Received ₹${created.amount} for ${created.invoiceId}`,
        ),
      };
    });
    return created;
  },

  deletePayment(id: string) {
    updateClinicStore((state) => {
      const payments = state.payments.filter((p) => p.id !== id);
      return {
        ...state,
        payments,
        invoices: reconcileInvoices(state.invoices, payments),
      };
    });
  },

  // Medicines & Suppliers
  createMedicine(input: Omit<Medicine, "id" | "status">) {
    let created!: Medicine;
    updateClinicStore((state) => {
      const status: Medicine["status"] =
        input.quantity === 0
          ? "Out of Stock"
          : input.quantity <= input.reorderLevel
            ? "Low Stock"
            : "In Stock";
      created = {
        ...input,
        id: nextSequenceId(
          "MED",
          state.medicines.map((m) => m.id),
        ),
        status,
      };
      return {
        ...state,
        medicines: [created, ...state.medicines],
      };
    });
    return created;
  },

  updateMedicine(id: string, patch: Partial<Omit<Medicine, "id">>) {
    updateClinicStore((state) => ({
      ...state,
      medicines: state.medicines.map((m) => {
        if (m.id !== id) return m;
        const merged = { ...m, ...patch };
        const status: Medicine["status"] =
          merged.quantity === 0
            ? "Out of Stock"
            : merged.quantity <= merged.reorderLevel
              ? "Low Stock"
              : "In Stock";
        return { ...merged, status };
      }),
    }));
  },

  deleteMedicine(id: string) {
    updateClinicStore((state) => ({
      ...state,
      medicines: state.medicines.filter((m) => m.id !== id),
    }));
  },

  createSupplier(input: Omit<Supplier, "id">) {
    let created!: Supplier;
    updateClinicStore((state) => {
      created = {
        ...input,
        id: nextSequenceId(
          "SUP",
          state.suppliers.map((s) => s.id),
        ),
      };
      return { ...state, suppliers: [created, ...state.suppliers] };
    });
    return created;
  },

  updateSupplier(id: string, patch: Partial<Omit<Supplier, "id">>) {
    updateClinicStore((state) => ({
      ...state,
      suppliers: state.suppliers.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  },

  deleteSupplier(id: string) {
    updateClinicStore((state) => ({
      ...state,
      suppliers: state.suppliers.filter((s) => s.id !== id),
    }));
  },

  saveDoctorProfile(patch: Partial<Omit<ClinicStoreState["doctor"], "id">>) {
    updateClinicStore(state => ({
      ...state,
      doctor: { ...state.doctor, ...patch },
      activityLogs: appendActivityLog(state, "Updated profile", "Doctor", state.doctor.id, "Updated clinic contact and professional details"),
    }));
  },

  // Staff & Expenses
  createStaff(input: Omit<StaffMember, "id">) {
    let created!: StaffMember;
    updateClinicStore((state) => {
      created = {
        ...input,
        id: nextSequenceId(
          "STF",
          state.staff.map((s) => s.id),
        ),
      };
      return { ...state, staff: [...state.staff, created], activityLogs: appendActivityLog(state, "Added staff", "Staff", created.id, created.name) };
    });
    return created;
  },

  updateStaff(id: string, patch: Partial<Omit<StaffMember, "id">>) {
    updateClinicStore((state) => ({
      ...state,
      staff: state.staff.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      activityLogs: appendActivityLog(state, "Updated staff", "Staff", id, patch.name ?? id),
    }));
  },

  deleteStaff(id: string) {
    updateClinicStore((state) => ({
      ...state,
      staff: state.staff.filter((s) => s.id !== id),
    }));
  },

  createExpense(input: Omit<Expense, "id">) {
    let created!: Expense;
    updateClinicStore((state) => {
      created = {
        ...input,
        id: nextSequenceId(
          "EXP",
          state.expenses.map((e) => e.id),
        ),
      };
      const next = expenseChange(state, created.id, created, clinicDay());
      created = next.expenses[0];
      return { ...next, activityLogs: appendActivityLog(state, "Logged expense", "Expense", created.id, created.title) };
    });
    return created;
  },

  updateExpense(id: string, patch: Partial<Omit<Expense, "id">>) {
    updateClinicStore((state) => {
      const old = state.expenses.find(e => e.id === id);
      if (!old) throw new Error("Expense no longer exists.");
      const next = expenseChange(state, id, { ...old, ...patch }, clinicDay());
      return { ...next, activityLogs: appendActivityLog(state, "Updated expense", "Expense", id, old.title) };
    });
  },

  deleteExpense(id: string) {
    updateClinicStore(state => ({
      ...expenseChange(state, id, null, clinicDay()),
      activityLogs: appendActivityLog(state, "Removed expense", "Expense", id, id),
    }));
  },

  // Notifications
  markNotificationRead(id: string) {
    updateClinicStore((state) => ({
      ...state,
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, unread: false } : n,
      ),
    }));
  },

  markAllNotificationsRead() {
    updateClinicStore((state) => ({
      ...state,
      notifications: state.notifications.map((n) => ({ ...n, unread: false })),
    }));
  },

  // Vitals
  createVital(input: Omit<VitalRecord, "id">) {
    let created!: VitalRecord;
    updateClinicStore((state) => {
      created = {
        ...input,
        id: nextSequenceId(
          "VIT",
          state.vitals.map((v) => v.id),
        ),
      };
      return {
        ...state,
        vitals: [created, ...state.vitals],
        activityLogs: appendActivityLog(
          state,
          "Recorded vitals",
          "Patient",
          created.patientId,
          `Logged vitals ${created.id} for ${created.patientId}`,
        ),
      };
    });
    return created;
  },

  deleteVital(id: string) {
    updateClinicStore((state) => ({
      ...state,
      vitals: state.vitals.filter((v) => v.id !== id),
    }));
  },

  // Patient Documents
  createDocument(input: Omit<PatientDocument, "id">) {
    let created!: PatientDocument;
    updateClinicStore((state) => {
      created = {
        ...input,
        id: nextSequenceId(
          "DOC",
          state.documents.map((d) => d.id),
        ),
      };
      return {
        ...state,
        documents: [created, ...state.documents],
        activityLogs: appendActivityLog(
          state,
          "Added document",
          "Patient",
          created.patientId,
          `Linked ${created.name} (${created.category}) to ${created.patientId}`,
        ),
      };
    });
    return created;
  },

  updateDocument(id: string, patch: Partial<Omit<PatientDocument, "id">>) {
    updateClinicStore((state) => ({
      ...state,
      documents: state.documents.map((d) =>
        d.id === id ? { ...d, ...patch } : d,
      ),
      activityLogs: appendActivityLog(
        state,
        "Updated document",
        "Patient",
        patch.patientId ?? state.documents.find((d) => d.id === id)?.patientId ?? id,
        `Updated metadata for document ${id}`,
      ),
    }));
  },

  deleteDocument(id: string) {
    updateClinicStore((state) => ({
      ...state,
      documents: state.documents.filter((d) => d.id !== id),
    }));
  },

  // Doctor Notes
  createPatientNote(input: Omit<DoctorNote, "id" | "createdAt">) {
    let created!: DoctorNote;
    updateClinicStore((state) => {
      created = {
        ...input,
        id: nextSequenceId(
          "NOTE",
          state.patientNotes.map((n) => n.id),
        ),
        createdAt: new Date().toISOString(),
      };
      return {
        ...state,
        patientNotes: [created, ...state.patientNotes],
        activityLogs: appendActivityLog(
          state,
          "Added doctor note",
          "Patient",
          created.patientId,
          `Saved ${created.category.toLowerCase()} note for ${created.patientId}`,
        ),
      };
    });
    return created;
  },

  updatePatientNote(
    id: string,
    patch: Partial<Pick<DoctorNote, "content" | "category">>,
  ) {
    updateClinicStore((state) => ({
      ...state,
      patientNotes: state.patientNotes.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n,
      ),
    }));
  },

  deletePatientNote(id: string) {
    updateClinicStore((state) => ({
      ...state,
      patientNotes: state.patientNotes.filter((n) => n.id !== id),
    }));
  },

  // ── Phase 06: Digital Clinical Case Paper & Consultation Actions ──
  createClinicalCaseWithVisit(params: {
    patientId: string;
    mode: ConsultationMode;
    category: CaseCategory;
    visitType?: VisitType;
    templateId?: string;
    appointmentId?: string;
    queueTokenId?: string;
    date?: string;
    time?: string;
    allowDuplicateContext?: boolean;
  }): { clinicalCase: ClinicalCase; visit: ConsultationVisit; duplicate?: boolean } {
    let result!: { clinicalCase: ClinicalCase; visit: ConsultationVisit; duplicate?: boolean };
    updateClinicStore((state) => {
      const existingCases = state.clinicalCases ?? [];
      const existingVisits = state.consultationVisits ?? [];
      const patient = state.patients.find((p) => p.id === params.patientId);
      if (!patient) throw new Error("Patient not found");

      if (!params.allowDuplicateContext && (params.queueTokenId || params.appointmentId)) {
        const dupVisit = existingVisits.find(
          (v) =>
            v.patientId === params.patientId &&
            ((params.queueTokenId && v.queueTokenId === params.queueTokenId) ||
              (params.appointmentId && v.appointmentId === params.appointmentId)),
        );
        if (dupVisit) {
          const dupCase = existingCases.find((c) => c.id === dupVisit.caseId);
          if (dupCase) {
            result = { clinicalCase: dupCase, visit: dupVisit, duplicate: true };
            return state;
          }
        }
      }

      const now = new Date();
      const nowIso = now.toISOString();
      const date = params.date ?? getKolkataDateISO(now.getTime());
      const time =
        params.time ??
        `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const caseId = nextSequenceId("CASE", [
        ...state.casePapers.map((c) => c.id),
        ...existingCases.map((c) => c.id),
      ]);
      const caseNumber = formatCaseNumber(existingCases.map((c) => c.caseNumber));
      const visitId = formatVisitId(existingVisits.map((v) => v.id));
      const visit = createEmptyVisit({
        id: visitId,
        caseId,
        caseNumber,
        visitNumber: 1,
        patientId: patient.id,
        patientName: patient.name,
        assignedDoctor: state.doctor.name,
        mode: params.mode,
        visitType: params.visitType ?? "New Consultation",
        category: params.category,
        templateId: params.templateId,
        date,
        time,
        nowIso,
        appointmentId: params.appointmentId,
        queueTokenId: params.queueTokenId,
      });

      const clinicalCase: ClinicalCase = {
        id: caseId,
        caseNumber,
        patientId: patient.id,
        patientName: patient.name,
        assignedDoctor: state.doctor.name,
        category: params.category,
        defaultMode: params.mode,
        templateId: params.templateId,
        status: "Draft",
        visitIds: [visitId],
        appointmentId: params.appointmentId,
        queueTokenId: params.queueTokenId,
        firstConsultationDate: date,
        latestConsultationDate: date,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const activity: CaseActivity = {
        id: `CACT-${String((state.caseActivityLogs ?? []).length + 1).padStart(5, "0")}`,
        caseId,
        visitId,
        actor: demoActor(state),
        action: "Case created",
        details: `Created ${caseNumber} (${params.mode}) for ${patient.name}.`,
        createdAt: nowIso,
      };

      result = { clinicalCase, visit };
      return {
        ...state,
        clinicalCases: [clinicalCase, ...existingCases],
        consultationVisits: [visit, ...existingVisits],
        casePapers: [buildCasePaperSummaryFromVisit(caseId, visit), ...state.casePapers],
        caseActivityLogs: [activity, ...(state.caseActivityLogs ?? [])],
        queueTokens: params.queueTokenId
          ? state.queueTokens.map((t) =>
              t.id === params.queueTokenId ? { ...t, caseId, visitId } : t,
            )
          : state.queueTokens,
        activityLogs: appendActivityLog(
          state,
          "Created case paper",
          "Case Paper",
          caseId,
          `Opened ${caseNumber} for ${patient.name}`,
        ),
      };
    });
    return result;
  },

  startFollowUpVisit(params: {
    caseId: string;
    time?: string;
    referenceVisitId?: string;
    queueTokenId?: string;
    appointmentId?: string;
  }): ConsultationVisit {
    let created!: ConsultationVisit;
    updateClinicStore((state) => {
      const existingCases = state.clinicalCases ?? [];
      const existingVisits = state.consultationVisits ?? [];
      const targetCase = existingCases.find((c) => c.id === params.caseId);
      if (!targetCase) throw new Error("Case not found");

      const caseVisits = existingVisits
        .filter((v) => v.caseId === params.caseId)
        .sort((a, b) => b.visitNumber - a.visitNumber);
      const refVisit =
        (params.referenceVisitId
          ? caseVisits.find((v) => v.id === params.referenceVisitId)
          : undefined) ?? caseVisits[0];

      const now = new Date();
      const nowIso = now.toISOString();
      const date = getKolkataDateISO(now.getTime());
      const time = params.time ?? `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const visitId = formatVisitId(existingVisits.map((v) => v.id));
      const visitNumber = (caseVisits[0]?.visitNumber ?? 0) + 1;

      created = createEmptyVisit({
        id: visitId,
        caseId: targetCase.id,
        caseNumber: targetCase.caseNumber,
        visitNumber,
        patientId: targetCase.patientId,
        patientName: targetCase.patientName,
        assignedDoctor: targetCase.assignedDoctor,
        mode: "Follow-up Consultation",
        visitType: "Follow-up",
        category: targetCase.category,
        templateId: "TPL-FOLLOWUP",
        date,
        time,
        nowIso,
        appointmentId: params.appointmentId,
        queueTokenId: params.queueTokenId,
        referenceVisitId: refVisit?.id,
      });

      if (refVisit) {
        created.symptomProgress = refVisit.chiefComplaints
          .filter((cc) => cc.complaint.trim().length > 0)
          .map((cc, i) => ({
            id: `prog-${visitId}-${i + 1}`,
            symptom: cc.complaint,
            previousSeverity: cc.severity,
            status: "Unchanged",
          }));
      }

      const activity: CaseActivity = {
        id: `CACT-${String((state.caseActivityLogs ?? []).length + 1).padStart(5, "0")}`,
        caseId: targetCase.id,
        visitId,
        actor: demoActor(state),
        action: "Follow-up visit started",
        details: `Started Visit #${visitNumber} linked to ${targetCase.caseNumber}.`,
        createdAt: nowIso,
      };

      return {
        ...state,
        consultationVisits: [created, ...existingVisits],
        queueTokens: params.queueTokenId
          ? state.queueTokens.map((t) =>
              t.id === params.queueTokenId ? { ...t, caseId: created.caseId, visitId } : t,
            )
          : state.queueTokens,
        clinicalCases: existingCases.map((c) =>
          c.id === targetCase.id
            ? {
                ...c,
                visitIds: [...c.visitIds, visitId],
                latestConsultationDate: date,
                status: "In Progress",
                updatedAt: nowIso,
              }
            : c,
        ),
        caseActivityLogs: [activity, ...(state.caseActivityLogs ?? [])],
      };
    });
    return created;
  },

  saveConsultationVisit(
    visitInput: ConsultationVisit,
    statusOverride?: "Draft" | "In Progress",
  ): ConsultationVisit {
    let saved!: ConsultationVisit;
    updateClinicStore((state) => {
      const existingCases = state.clinicalCases ?? [];
      const existingVisits = state.consultationVisits ?? [];
      const nowIso = new Date().toISOString();
      const nextStatus = statusOverride ?? visitInput.status;
      saved = {
        ...visitInput,
        status: nextStatus === "Completed" ? "Completed" : nextStatus,
        revision: (visitInput.revision ?? 1) + 1,
        updatedAt: nowIso,
      };

      const nextVisits = existingVisits.some((v) => v.id === saved.id)
        ? existingVisits.map((v) => (v.id === saved.id ? saved : v))
        : [saved, ...existingVisits];

      const nextCases = existingCases.map((c) =>
        c.id === saved.caseId
          ? {
              ...c,
              category: saved.category,
              defaultMode: saved.visitNumber === 1 ? saved.mode : c.defaultMode,
              status:
                saved.status === "Draft" || saved.status === "In Progress"
                  ? saved.status
                  : c.status,
              primaryComplaint: getVisitPrimaryComplaintText(saved),
              primaryDiagnosis: getVisitPrimaryDiagnosisText(saved),
              nextFollowUpDate: saved.followUpPlan.date || c.nextFollowUpDate,
              latestConsultationDate:
                saved.date > c.latestConsultationDate ? saved.date : c.latestConsultationDate,
              updatedAt: nowIso,
            }
          : c,
      );

      const legacySummary = buildCasePaperSummaryFromVisit(
        saved.caseId,
        saved,
        state.casePapers.find((p) => p.id === saved.caseId)?.status,
      );
      const nextCasePapers = state.casePapers.some((p) => p.id === saved.caseId)
        ? state.casePapers.map((p) => (p.id === saved.caseId ? legacySummary : p))
        : [legacySummary, ...state.casePapers];

      return {
        ...state,
        consultationVisits: nextVisits,
        clinicalCases: nextCases,
        casePapers: nextCasePapers,
      };
    });
    return saved;
  },

  completeConsultationVisit(
    visitInput: ConsultationVisit,
    options?: { durationSeconds?: number; bookFollowUpAppointment?: boolean },
  ): { visit: ConsultationVisit; followUpId?: string; appointmentId?: string } {
    let result!: { visit: ConsultationVisit; followUpId?: string; appointmentId?: string };
    updateClinicStore((state) => {
      const existingCases = state.clinicalCases ?? [];
      const existingVisits = state.consultationVisits ?? [];
      const now = new Date();
      const nowIso = now.toISOString();
      const targetCase = existingCases.find((c) => c.id === visitInput.caseId);
      const existingVisit = existingVisits.find((v) => v.id === visitInput.id);
      const alreadyCompleted = existingVisit?.status === "Completed";

      const completedVisit: ConsultationVisit = {
        ...visitInput,
        status: "Completed",
        revision: (visitInput.revision ?? 1) + 1,
        completedAt: existingVisit?.completedAt ?? nowIso,
        durationSeconds: options?.durationSeconds ?? visitInput.durationSeconds,
        updatedAt: nowIso,
      };

      const nextVisits = existingVisits.some((v) => v.id === completedVisit.id)
        ? existingVisits.map((v) => (v.id === completedVisit.id ? completedVisit : v))
        : [completedVisit, ...existingVisits];

      const nextCases = existingCases.map((c) =>
        c.id === completedVisit.caseId
          ? {
              ...c,
              status: "Under Treatment" as const,
              primaryComplaint: getVisitPrimaryComplaintText(completedVisit),
              primaryDiagnosis: getVisitPrimaryDiagnosisText(completedVisit),
              nextFollowUpDate: completedVisit.followUpPlan.date || c.nextFollowUpDate,
              latestConsultationDate:
                completedVisit.date > c.latestConsultationDate
                  ? completedVisit.date
                  : c.latestConsultationDate,
              updatedAt: nowIso,
            }
          : c,
      );

      // Mirror summary to legacy casePapers
      const legacySummary = buildCasePaperSummaryFromVisit(
        completedVisit.caseId,
        completedVisit,
        state.casePapers.find((p) => p.id === completedVisit.caseId)?.status,
      );
      const nextCasePapers = state.casePapers.some((p) => p.id === completedVisit.caseId)
        ? state.casePapers.map((p) => (p.id === completedVisit.caseId ? legacySummary : p))
        : [legacySummary, ...state.casePapers];

      // Deduplicated vitals sync
      let nextVitals = state.vitals;
      const vt = completedVisit.vitals;
      if (
        vt.bpSystolic ||
        vt.bpDiastolic ||
        vt.pulse ||
        vt.temperature ||
        vt.spo2 ||
        vt.weightKg ||
        vt.heightCm ||
        vt.bloodSugar
      ) {
        const tempF =
          vt.temperature !== undefined
            ? vt.temperatureUnit === "C"
              ? cToF(vt.temperature)
              : vt.temperature
            : undefined;
        const existingVital = state.vitals.find((v) => v.visitId === completedVisit.id);
        const vitalPayload: VitalRecord = {
          id:
            existingVital?.id ??
            nextSequenceId("VIT", state.vitals.map((v) => v.id)),
          patientId: completedVisit.patientId,
          caseId: completedVisit.caseId,
          visitId: completedVisit.id,
          date: completedVisit.date,
          time: completedVisit.time,
          bpSystolic: vt.bpSystolic,
          bpDiastolic: vt.bpDiastolic,
          pulse: vt.pulse,
          temperatureF: tempF,
          respiratoryRate: vt.respiratoryRate,
          spo2: vt.spo2,
          weightKg: vt.weightKg,
          heightCm: vt.heightCm,
          bmi: vt.bmi,
          bloodSugar: vt.bloodSugar,
          bloodSugarType: vt.bloodSugarType,
          recordedBy: state.doctor.name,
          notes: vt.notes,
        };
        nextVitals = existingVital
          ? state.vitals.map((v) => (v.id === existingVital.id ? vitalPayload : v))
          : [vitalPayload, ...state.vitals];
      }

      // Idempotent queue token update
      let nextTokens = state.queueTokens;
      if (completedVisit.queueTokenId) {
        nextTokens = state.queueTokens.map((t) =>
          t.id === completedVisit.queueTokenId && t.status !== "Completed"
            ? {
                ...t,
                status: "Completed",
                completedAt: nowIso,
                durationSeconds: options?.durationSeconds ?? t.durationSeconds,
                caseId: completedVisit.caseId,
                visitId: completedVisit.id,
                history: [
                  ...(t.history ?? []),
                  {
                    action: "Consultation Completed",
                    status: "Completed",
                    at: nowIso,
                    note: `Completed via Case Paper ${completedVisit.caseNumber}`,
                    by: state.doctor.name,
                  },
                ],
              }
            : t,
        );
      }

      // Idempotent appointment update
      let nextAppointments = state.appointments;
      if (completedVisit.appointmentId) {
        nextAppointments = state.appointments.map((a) =>
          a.id === completedVisit.appointmentId && a.status !== "Completed"
            ? {
                ...a,
                status: "Completed",
                statusHistory: [
                  ...(a.statusHistory ?? []),
                  {
                    status: "Completed",
                    at: nowIso,
                    action: "Consultation Completed",
                    by: state.doctor.name,
                  },
                ],
              }
            : a,
        );
      }

      // Deduplicated follow-up record creation
      let nextFollowUps = state.followUps;
      let followUpId: string | undefined;
      if (completedVisit.followUpPlan.option !== "none" && completedVisit.followUpPlan.date) {
        const existingFU = state.followUps.find((f) => f.visitId === completedVisit.id);
        const todayIso = getKolkataDateISO(now.getTime());
        const fuStatus: FollowUp["status"] =
          completedVisit.followUpPlan.date === todayIso
            ? "Due Today"
            : completedVisit.followUpPlan.date < todayIso
              ? "Overdue"
              : "Upcoming";
        if (existingFU) {
          followUpId = existingFU.id;
          nextFollowUps = state.followUps.map((f) =>
            f.id === existingFU.id
              ? {
                  ...f,
                  dueDate: completedVisit.followUpPlan.date!,
                  purpose: completedVisit.followUpPlan.purpose || f.purpose,
                  status: fuStatus,
                  notes: completedVisit.followUpPlan.instructions,
                }
              : f,
          );
        } else {
          followUpId = nextSequenceId("FU", state.followUps.map((f) => f.id));
          nextFollowUps = [
            {
              id: followUpId,
              patientId: completedVisit.patientId,
              patientName: completedVisit.patientName,
              caseId: completedVisit.caseId,
              visitId: completedVisit.id,
              dueDate: completedVisit.followUpPlan.date,
              purpose: completedVisit.followUpPlan.purpose || "Follow-up review",
              status: fuStatus,
              notes: completedVisit.followUpPlan.instructions,
            },
            ...state.followUps,
          ];
        }
      }

      // Optional follow-up appointment booking (deduplicated via followUpPlan.appointmentId)
      let appointmentId = completedVisit.followUpPlan.appointmentId;
      if (
        options?.bookFollowUpAppointment &&
        completedVisit.followUpPlan.date &&
        completedVisit.followUpPlan.time &&
        !appointmentId
      ) {
        appointmentId = nextSequenceId("APT", nextAppointments.map((a) => a.id));
        const fuAppt: Appointment = {
          id: appointmentId,
          patientId: completedVisit.patientId,
          patientName: completedVisit.patientName,
          doctorName: completedVisit.assignedDoctor,
          date: completedVisit.followUpPlan.date,
          time: completedVisit.followUpPlan.time,
          durationMins: 15,
          type: "Follow-up",
          status: "Confirmed",
          mode: "Walk-in",
          source: "Walk-in",
          reason: completedVisit.followUpPlan.purpose || "Scheduled follow-up review",
          fee: 0,
          createdAt: nowIso,
        };
        nextAppointments = [fuAppt, ...nextAppointments];
        completedVisit.followUpPlan = {
          ...completedVisit.followUpPlan,
          appointmentId,
        };
      }

      // Increment patient visit count only once per newly completed visit
      const nextPatients = alreadyCompleted
        ? state.patients
        : state.patients.map((p) =>
            p.id === completedVisit.patientId
              ? {
                  ...p,
                  totalVisits: p.totalVisits + 1,
                  lastVisit:
                    completedVisit.date > p.lastVisit ? completedVisit.date : p.lastVisit,
                }
              : p,
          );

      const activity: CaseActivity = {
        id: `CACT-${String((state.caseActivityLogs ?? []).length + 1).padStart(5, "0")}`,
        caseId: completedVisit.caseId,
        visitId: completedVisit.id,
        actor: state.doctor.name,
        action: alreadyCompleted ? "Consultation updated" : "Consultation completed",
        details: `${targetCase?.caseNumber ?? completedVisit.caseNumber} Visit #${completedVisit.visitNumber} marked completed.`,
        createdAt: nowIso,
      };

      result = { visit: completedVisit, followUpId, appointmentId };
      return {
        ...state,
        clinicalCases: nextCases,
        consultationVisits: nextVisits,
        casePapers: nextCasePapers,
        vitals: nextVitals,
        queueTokens: nextTokens,
        appointments: nextAppointments,
        followUps: nextFollowUps,
        patients: nextPatients,
        caseActivityLogs: [activity, ...(state.caseActivityLogs ?? [])],
        activityLogs: appendActivityLog(
          state,
          "Completed consultation",
          "Case Paper",
          completedVisit.caseId,
          `Completed ${completedVisit.caseNumber} Visit #${completedVisit.visitNumber}`,
        ),
      };
    });
    return result;
  },

  addVisitAmendment(params: {
    caseId: string;
    visitId: string;
    reason: string;
    changes: CaseRevisionChange[];
    applyPatch: (visit: ConsultationVisit) => ConsultationVisit;
  }): CaseRevision {
    let created!: CaseRevision;
    updateClinicStore((state) => {
      const existingVisits = state.consultationVisits ?? [];
      const existingRevs = state.caseRevisions ?? [];
      const target = existingVisits.find((v) => v.id === params.visitId);
      if (!target) throw new Error("Visit not found");
      const nowIso = new Date().toISOString();
      const updatedVisit: ConsultationVisit = {
        ...params.applyPatch(target),
        status: "Amended",
        revision: (target.revision ?? 1) + 1,
        updatedAt: nowIso,
      };
      created = {
        id: `REV-${String(existingRevs.length + 1).padStart(5, "0")}`,
        caseId: params.caseId,
        visitId: params.visitId,
        visitNumber: target.visitNumber,
        reason: params.reason.trim(),
        changedBy: state.doctor.name,
        createdAt: nowIso,
        changes: params.changes,
      };
      const activity: CaseActivity = {
        id: `CACT-${String((state.caseActivityLogs ?? []).length + 1).padStart(5, "0")}`,
        caseId: params.caseId,
        visitId: params.visitId,
        actor: state.doctor.name,
        action: "Amendment added",
        details: `${created.id}: ${created.reason}`,
        createdAt: nowIso,
      };
      return {
        ...state,
        consultationVisits: existingVisits.map((v) =>
          v.id === updatedVisit.id ? updatedVisit : v,
        ),
        caseRevisions: [created, ...existingRevs],
        caseActivityLogs: [activity, ...(state.caseActivityLogs ?? [])],
        casePapers: state.casePapers.map((p) =>
          p.id === params.caseId
            ? buildCasePaperSummaryFromVisit(params.caseId, updatedVisit, p.status)
            : p,
        ),
        activityLogs: appendActivityLog(
          state,
          "Amended case paper",
          "Case Paper",
          params.caseId,
          `Added ${created.id}: ${created.reason}`,
        ),
      };
    });
    return created;
  },

  archiveClinicalCase(caseId: string, reason = "Archived by doctor") {
    updateClinicStore((state) => {
      const nowIso = new Date().toISOString();
      return {
        ...state,
        clinicalCases: (state.clinicalCases ?? []).map((c) =>
          c.id === caseId
            ? { ...c, status: "Archived", archivedAt: nowIso, archiveReason: reason, updatedAt: nowIso }
            : c,
        ),
        casePapers: state.casePapers.map((p) =>
          p.id === caseId ? { ...p, archived: true } : p,
        ),
        caseActivityLogs: [
          {
            id: `CACT-${String((state.caseActivityLogs ?? []).length + 1).padStart(5, "0")}`,
            caseId,
            actor: state.doctor.name,
            action: "Case archived",
            details: reason,
            createdAt: nowIso,
          },
          ...(state.caseActivityLogs ?? []),
        ],
        activityLogs: appendActivityLog(
          state,
          "Archived case paper",
          "Case Paper",
          caseId,
          reason,
        ),
      };
    });
  },

  restoreClinicalCase(caseId: string) {
    updateClinicStore((state) => {
      const nowIso = new Date().toISOString();
      return {
        ...state,
        clinicalCases: (state.clinicalCases ?? []).map((c) =>
          c.id === caseId
            ? { ...c, status: "Under Treatment", archivedAt: undefined, archiveReason: undefined, updatedAt: nowIso }
            : c,
        ),
        casePapers: state.casePapers.map((p) =>
          p.id === caseId ? { ...p, archived: false } : p,
        ),
      };
    });
  },

  saveCaseTemplate(tpl: CaseTemplate) {
    updateClinicStore((state) => {
      const list = state.caseTemplates ?? [];
      const next = list.some((t) => t.id === tpl.id)
        ? list.map((t) => (t.id === tpl.id ? tpl : t))
        : [tpl, ...list];
      return { ...state, caseTemplates: next };
    });
  },

  archiveCaseTemplate(id: string, archived = true) {
    updateClinicStore((state) => ({
      ...state,
      caseTemplates: (state.caseTemplates ?? []).map((t) =>
        t.id === id ? { ...t, archived, updatedAt: new Date().toISOString() } : t,
      ),
    }));
  },

  setDefaultCaseTemplate(id: string) {
    updateClinicStore((state) => ({
      ...state,
      caseTemplates: (state.caseTemplates ?? []).map((t) => ({
        ...t,
        isDefault: t.id === id,
      })),
    }));
  },

  saveDoctorSnippet(snippet: DoctorTextSnippet) {
    updateClinicStore((state) => {
      const list = state.doctorSnippets ?? [];
      const next = list.some((s) => s.id === snippet.id)
        ? list.map((s) => (s.id === snippet.id ? snippet : s))
        : [snippet, ...list];
      return { ...state, doctorSnippets: next };
    });
  },

  deleteDoctorSnippet(id: string) {
    updateClinicStore((state) => ({
      ...state,
      doctorSnippets: (state.doctorSnippets ?? []).filter((s) => s.id !== id),
    }));
  },

  // ── Phase 07: Digital Prescriptions, Medicine Catalogue, Templates & Follow-ups ──
  saveDigitalRxDraft(rxInput: DigitalPrescription): DigitalPrescription {
    let saved!: DigitalPrescription;
    updateClinicStore((state) => {
      const list = state.digitalPrescriptions ?? [];
      const nowIso = new Date().toISOString();
      const existing = list.find((r) => r.id === rxInput.id);
      saved = {
        ...rxInput,
        status: existing && existing.status !== "Draft" ? existing.status : "Draft",
        revision: (existing?.revision ?? rxInput.revision ?? 0) + (existing ? 1 : 0),
        updatedAt: nowIso,
      };
      const nextList = existing
        ? list.map((r) => (r.id === saved.id ? saved : r))
        : [saved, ...list];
      return {
        ...state,
        digitalPrescriptions: nextList,
      };
    });
    return saved;
  },

  finalizeDigitalRx(
    rxInput: DigitalPrescription,
    options?: { bookFollowUpAppointment?: boolean },
  ): { prescription: DigitalPrescription; followUpId?: string; appointmentId?: string } {
    let result!: { prescription: DigitalPrescription; followUpId?: string; appointmentId?: string };
    updateClinicStore((state) => {
      const list = state.digitalPrescriptions ?? [];
      const now = new Date();
      const nowIso = now.toISOString();
      const todayIso = getKolkataDateISO(now.getTime());
      const existing = list.find((r) => r.id === rxInput.id);

      const finalizedRx: DigitalPrescription = {
        ...rxInput,
        status: existing?.status === "Revised" ? "Revised" : "Finalized",
        revision: (existing?.revision ?? rxInput.revision ?? 0) + 1,
        items: rxInput.items.map((it) => ({
          ...it,
          snapshotUpdatedAt: nowIso,
        })),
        finalizedAt: existing?.finalizedAt ?? nowIso,
        updatedAt: nowIso,
      };

      const nextList = existing
        ? list.map((r) => (r.id === finalizedRx.id ? finalizedRx : r))
        : [finalizedRx, ...list];

      // Mirror summary to legacy state.prescriptions (idempotent)
      const legacySummary = buildLegacyPrescriptionSummary(finalizedRx);
      const nextLegacy = state.prescriptions.some((p) => p.id === finalizedRx.id)
        ? state.prescriptions.map((p) => (p.id === finalizedRx.id ? legacySummary : p))
        : [legacySummary, ...state.prescriptions];

      // Link prescriptionId on visit & case (without auto-completing consultation or deducting stock)
      const nextVisits = finalizedRx.visitId
        ? (state.consultationVisits ?? []).map((v) => {
            if (v.id !== finalizedRx.visitId) return v;
            const ids = v.prescriptionIds ?? [];
            return ids.includes(finalizedRx.id)
              ? v
              : { ...v, prescriptionIds: [...ids, finalizedRx.id] };
          })
        : state.consultationVisits;

      // Update lastUsedAt on used medicine catalog entries
      const usedMedIds = new Set(
        finalizedRx.items.map((i) => i.medicineId).filter((id): id is string => Boolean(id)),
      );
      const nextCatalog = (state.medicineCatalog ?? []).map((m) =>
        usedMedIds.has(m.id) ? { ...m, lastUsedAt: nowIso } : m,
      );

      // Deduplicated follow-up creation / linking
      let nextFollowUps = state.followUps;
      let nextAppointments = state.appointments;
      let followUpId = finalizedRx.followUpPlan.followUpId;
      let appointmentId = finalizedRx.followUpPlan.appointmentId;

      if (finalizedRx.followUpPlan.mode !== "none" && finalizedRx.followUpPlan.date) {
        const fuDate = finalizedRx.followUpPlan.date;
        const fuStatus: FollowUp["status"] =
          fuDate === todayIso ? "Due Today" : fuDate < todayIso ? "Overdue" : "Upcoming";

        // Optional confirmed appointment booking
        if (
          options?.bookFollowUpAppointment &&
          finalizedRx.followUpPlan.time &&
          !appointmentId
        ) {
          appointmentId = nextSequenceId("APT", nextAppointments.map((a) => a.id));
          nextAppointments = [
            {
              id: appointmentId,
              patientId: finalizedRx.patientId,
              patientName: finalizedRx.patientName,
              doctorName: finalizedRx.assignedDoctor,
              date: fuDate,
              time: finalizedRx.followUpPlan.time,
              durationMins: 15,
              type: "Follow-up",
              status: "Confirmed",
              mode: "Walk-in",
              source: "Walk-in",
              reason: finalizedRx.followUpPlan.reason || "Follow-up from prescription",
              fee: 0,
              createdAt: nowIso,
            },
            ...nextAppointments,
          ];
          finalizedRx.followUpPlan = {
            ...finalizedRx.followUpPlan,
            appointmentId,
          };
        }

        const existingFu =
          (followUpId ? state.followUps.find((f) => f.id === followUpId) : undefined) ??
          state.followUps.find((f) => f.prescriptionId === finalizedRx.id);

        if (existingFu) {
          followUpId = existingFu.id;
          nextFollowUps = state.followUps.map((f) =>
            f.id === existingFu.id
              ? {
                  ...f,
                  dueDate: fuDate,
                  preferredTime: finalizedRx.followUpPlan.time ?? f.preferredTime,
                  purpose: finalizedRx.followUpPlan.reason || f.purpose,
                  instructions: finalizedRx.followUpPlan.instructions ?? f.instructions,
                  status: fuStatus,
                  appointmentId: appointmentId ?? f.appointmentId,
                  workflowStatus: appointmentId ? "Appointment Booked" : f.workflowStatus ?? "Scheduled",
                  activityHistory: [
                    {
                      id: `fa-${Date.now()}`,
                      at: nowIso,
                      action: "Updated from prescription",
                      details: `Linked to ${finalizedRx.prescriptionNumber} (${fuDate}).`,
                      by: state.doctor.name,
                    },
                    ...(f.activityHistory ?? []),
                  ],
                }
              : f,
          );
        } else {
          followUpId = nextSequenceId("FU", state.followUps.map((f) => f.id));
          nextFollowUps = [
            {
              id: followUpId,
              patientId: finalizedRx.patientId,
              patientName: finalizedRx.patientName,
              caseId: finalizedRx.caseId || "GENERAL",
              visitId: finalizedRx.visitId,
              prescriptionId: finalizedRx.id,
              appointmentId,
              assignedDoctor: finalizedRx.assignedDoctor,
              dueDate: fuDate,
              preferredTime: finalizedRx.followUpPlan.time,
              purpose: finalizedRx.followUpPlan.reason || "Follow-up review",
              instructions: finalizedRx.followUpPlan.instructions,
              status: fuStatus,
              workflowStatus: appointmentId ? "Appointment Booked" : "Scheduled",
              priority: "Normal",
              activityHistory: [
                {
                  id: `fa-${Date.now()}`,
                  at: nowIso,
                  action: "Scheduled from prescription",
                  details: `Created with ${finalizedRx.prescriptionNumber} for ${fuDate}.`,
                  by: state.doctor.name,
                },
              ],
            },
            ...state.followUps,
          ];
        }
        finalizedRx.followUpPlan = {
          ...finalizedRx.followUpPlan,
          followUpId,
        };
      }

      const finalNextList = nextList.map((r) => (r.id === finalizedRx.id ? finalizedRx : r));
      result = { prescription: finalizedRx, followUpId, appointmentId };

      return {
        ...state,
        digitalPrescriptions: finalNextList,
        prescriptions: nextLegacy,
        consultationVisits: nextVisits,
        medicineCatalog: nextCatalog,
        followUps: nextFollowUps,
        appointments: nextAppointments,
        activityLogs: appendActivityLog(
          state,
          existing?.finalizedAt ? "Updated prescription" : "Finalized prescription",
          "Prescription",
          finalizedRx.id,
          `${finalizedRx.prescriptionNumber} for ${finalizedRx.patientName} (${finalizedRx.items.length} items)`,
        ),
      };
    });
    return result;
  },

  reviseDigitalRx(params: {
    prescriptionId: string;
    reason: string;
    updatedSummary: string;
    applyPatch: (current: DigitalPrescription) => DigitalPrescription;
  }): PrescriptionRevision {
    let created!: PrescriptionRevision;
    updateClinicStore((state) => {
      const list = state.digitalPrescriptions ?? [];
      const revs = state.prescriptionRevisions ?? [];
      const target = list.find((r) => r.id === params.prescriptionId);
      if (!target) throw new Error("Prescription not found");
      const nowIso = new Date().toISOString();

      created = {
        id: `RXREV-${String(revs.length + 1).padStart(5, "0")}`,
        prescriptionId: target.id,
        prescriptionNumber: target.prescriptionNumber,
        revisionNumber: target.revision,
        reason: params.reason.trim(),
        changedBy: state.doctor.name,
        createdAt: nowIso,
        previousSnapshot: {
          items: target.items,
          advice: target.advice,
          investigations: target.investigations,
          printLanguage: target.printLanguage,
          followUpDate: target.followUpPlan.date,
          category: target.category,
        },
        updatedSummary: params.updatedSummary,
      };

      const patched = params.applyPatch(target);
      const updatedRx: DigitalPrescription = {
        ...patched,
        status: "Revised",
        revision: target.revision + 1,
        updatedAt: nowIso,
      };

      const legacySummary = buildLegacyPrescriptionSummary(updatedRx);
      return {
        ...state,
        digitalPrescriptions: list.map((r) => (r.id === updatedRx.id ? updatedRx : r)),
        prescriptions: state.prescriptions.map((p) =>
          p.id === updatedRx.id ? legacySummary : p,
        ),
        prescriptionRevisions: [created, ...revs],
        activityLogs: appendActivityLog(
          state,
          "Revised prescription",
          "Prescription",
          updatedRx.id,
          `${created.id} (${updatedRx.prescriptionNumber}): ${created.reason}`,
        ),
      };
    });
    return created;
  },

  cancelDigitalRx(prescriptionId: string, reason: string) {
    updateClinicStore((state) => {
      const nowIso = new Date().toISOString();
      const target = (state.digitalPrescriptions ?? []).find((r) => r.id === prescriptionId);
      if (!target) return state;
      return {
        ...state,
        digitalPrescriptions: (state.digitalPrescriptions ?? []).map((r) =>
          r.id === prescriptionId
            ? { ...r, status: "Cancelled", cancelledAt: nowIso, cancelReason: reason.trim(), updatedAt: nowIso }
            : r,
        ),
        prescriptions: state.prescriptions.map((p) =>
          p.id === prescriptionId ? { ...p, status: "Completed" } : p,
        ),
        activityLogs: appendActivityLog(
          state,
          "Cancelled prescription",
          "Prescription",
          prescriptionId,
          `${target.prescriptionNumber}: ${reason.trim()}`,
        ),
      };
    });
  },

  archiveDigitalRx(prescriptionId: string, archived = true, reason = "Archived by doctor") {
    updateClinicStore((state) => {
      const nowIso = new Date().toISOString();
      return {
        ...state,
        digitalPrescriptions: (state.digitalPrescriptions ?? []).map((r) =>
          r.id === prescriptionId
            ? {
                ...r,
                status: archived ? "Archived" : r.finalizedAt ? "Finalized" : "Draft",
                archivedAt: archived ? nowIso : undefined,
                archiveReason: archived ? reason : undefined,
                updatedAt: nowIso,
              }
            : r,
        ),
      };
    });
  },

  saveMedicineCatalogEntry(entry: MedicineCatalogEntry) {
    updateClinicStore((state) => {
      const list = state.medicineCatalog ?? [];
      const next = list.some((m) => m.id === entry.id)
        ? list.map((m) => (m.id === entry.id ? entry : m))
        : [entry, ...list];
      return { ...state, medicineCatalog: next };
    });
  },

  toggleMedicineFavourite(id: string) {
    updateClinicStore((state) => ({
      ...state,
      medicineCatalog: (state.medicineCatalog ?? []).map((m) =>
        m.id === id
          ? { ...m, isFavourite: !m.isFavourite, updatedAt: new Date().toISOString() }
          : m,
      ),
    }));
  },

  archiveMedicineCatalogEntry(id: string, archived = true) {
    updateClinicStore((state) => ({
      ...state,
      medicineCatalog: (state.medicineCatalog ?? []).map((m) =>
        m.id === id ? { ...m, archived, updatedAt: new Date().toISOString() } : m,
      ),
    }));
  },

  saveSavedMedicineEntry(entry: SavedMedicineEntry) {
    updateClinicStore((state) => {
      const list = state.savedMedicineEntries ?? [];
      const next = list.some((s) => s.id === entry.id)
        ? list.map((s) => (s.id === entry.id ? entry : s))
        : [...list, entry];
      return { ...state, savedMedicineEntries: next };
    });
  },

  deleteSavedMedicineEntry(id: string) {
    updateClinicStore((state) => ({
      ...state,
      savedMedicineEntries: (state.savedMedicineEntries ?? []).filter((s) => s.id !== id),
    }));
  },

  reorderSavedMedicineEntries(orderedIds: string[]) {
    updateClinicStore((state) => {
      const list = state.savedMedicineEntries ?? [];
      const byId = new Map(list.map((s) => [s.id, s]));
      const next = orderedIds
        .map((id, idx) => {
          const item = byId.get(id);
          return item ? { ...item, sortOrder: idx + 1 } : null;
        })
        .filter((x): x is SavedMedicineEntry => Boolean(x));
      return { ...state, savedMedicineEntries: next };
    });
  },

  savePrescriptionTemplate(tpl: PrescriptionTemplate) {
    updateClinicStore((state) => {
      const list = state.prescriptionTemplates ?? [];
      const next = list.some((t) => t.id === tpl.id)
        ? list.map((t) => (t.id === tpl.id ? tpl : t))
        : [tpl, ...list];
      return { ...state, prescriptionTemplates: next };
    });
  },

  archivePrescriptionTemplate(id: string, archived = true) {
    updateClinicStore((state) => ({
      ...state,
      prescriptionTemplates: (state.prescriptionTemplates ?? []).map((t) =>
        t.id === id ? { ...t, archived, updatedAt: new Date().toISOString() } : t,
      ),
    }));
  },

  setDefaultPrescriptionTemplate(id: string) {
    updateClinicStore((state) => ({
      ...state,
      prescriptionTemplates: (state.prescriptionTemplates ?? []).map((t) => ({
        ...t,
        isDefault: t.id === id,
      })),
    }));
  },

  saveInstructionSnippet(snippet: InstructionSnippet) {
    updateClinicStore((state) => {
      const list = state.instructionSnippets ?? [];
      const next = list.some((s) => s.id === snippet.id)
        ? list.map((s) => (s.id === snippet.id ? snippet : s))
        : [snippet, ...list];
      return { ...state, instructionSnippets: next };
    });
  },

  archiveInstructionSnippet(id: string, archived = true) {
    updateClinicStore((state) => ({
      ...state,
      instructionSnippets: (state.instructionSnippets ?? []).map((s) =>
        s.id === id ? { ...s, archived, updatedAt: new Date().toISOString() } : s,
      ),
    }));
  },

  scheduleFollowUp(params: {
    patientId: string;
    caseId?: string;
    visitId?: string;
    prescriptionId?: string;
    dueDate: string;
    preferredTime?: string;
    purpose: string;
    priority?: FollowUp["priority"];
    instructions?: string;
    internalRemarks?: string;
    bookAppointment?: boolean;
  }): { followUp: FollowUp; appointmentId?: string } {
    let result!: { followUp: FollowUp; appointmentId?: string };
    updateClinicStore((state) => {
      const patient = state.patients.find((p) => p.id === params.patientId);
      if (!patient) throw new Error("Patient not found");
      const nowIso = new Date().toISOString();
      const todayIso = getKolkataDateISO(Date.now());
      let appointmentId: string | undefined;
      let nextAppointments = state.appointments;

      if (params.bookAppointment && params.preferredTime) {
        const conflict = state.appointments.some(
          (a) =>
            a.date === params.dueDate &&
            a.time === params.preferredTime &&
            a.status !== "Cancelled" &&
            a.status !== "No Show",
        );
        if (!conflict) {
          appointmentId = nextSequenceId("APT", state.appointments.map((a) => a.id));
          nextAppointments = [
            {
              id: appointmentId,
              patientId: patient.id,
              patientName: patient.name,
              doctorName: state.doctor.name,
              date: params.dueDate,
              time: params.preferredTime,
              durationMins: 15,
              type: "Follow-up",
              status: "Confirmed",
              mode: "Walk-in",
              source: "Walk-in",
              reason: params.purpose,
              fee: 0,
              createdAt: nowIso,
            },
            ...state.appointments,
          ];
        }
      }

      const id = nextSequenceId("FU", state.followUps.map((f) => f.id));
      const legacyStatus: FollowUp["status"] =
        params.dueDate === todayIso
          ? "Due Today"
          : params.dueDate < todayIso
            ? "Overdue"
            : "Upcoming";

      const followUp: FollowUp = {
        id,
        patientId: patient.id,
        patientName: patient.name,
        caseId: params.caseId || "GENERAL",
        visitId: params.visitId,
        prescriptionId: params.prescriptionId,
        appointmentId,
        assignedDoctor: state.doctor.name,
        dueDate: params.dueDate,
        preferredTime: params.preferredTime,
        purpose: params.purpose.trim() || "Follow-up review",
        priority: params.priority ?? "Normal",
        instructions: params.instructions?.trim() || undefined,
        internalRemarks: params.internalRemarks?.trim() || undefined,
        status: legacyStatus,
        workflowStatus: appointmentId ? "Appointment Booked" : "Scheduled",
        contactAttempts: [],
        activityHistory: [
          {
            id: `fa-${Date.now()}`,
            at: nowIso,
            action: "Follow-up scheduled",
            details: `Scheduled for ${params.dueDate}${appointmentId ? ` (Appointment ${appointmentId})` : " (Reminder only)"}.`,
            by: state.doctor.name,
          },
        ],
      };

      result = { followUp, appointmentId };
      return {
        ...state,
        followUps: [followUp, ...state.followUps],
        appointments: nextAppointments,
        activityLogs: appendActivityLog(
          state,
          "Scheduled follow-up",
          "Follow-up",
          followUp.id,
          `${patient.name} on ${params.dueDate}${appointmentId ? ` (${appointmentId})` : ""}`,
        ),
      };
    });
    return result;
  },

  updateFollowUpWorkflow(
    id: string,
    workflowStatus: FollowUpWorkflowStatus,
    note?: string,
  ) {
    updateClinicStore((state) => {
      const nowIso = new Date().toISOString();
      const todayIso = getKolkataDateISO(Date.now());
      return {
        ...state,
        followUps: state.followUps.map((f) => {
          if (f.id !== id) return f;
          const legacyStatus: FollowUp["status"] =
            workflowStatus === "Completed"
              ? "Completed"
              : workflowStatus === "Cancelled"
                ? "Cancelled"
                : f.dueDate === todayIso
                  ? "Due Today"
                  : f.dueDate < todayIso
                    ? "Overdue"
                    : "Upcoming";
          return {
            ...f,
            status: legacyStatus,
            workflowStatus,
            completedAt: workflowStatus === "Completed" ? nowIso : f.completedAt,
            cancelReason: workflowStatus === "Cancelled" ? note || f.cancelReason : f.cancelReason,
            activityHistory: [
              {
                id: `fa-${Date.now()}`,
                at: nowIso,
                action: `Marked ${workflowStatus}`,
                details: note || `Workflow status changed from ${getFollowUpWorkflowStatus(f)} to ${workflowStatus}.`,
                by: state.doctor.name,
              },
              ...(f.activityHistory ?? []),
            ],
          };
        }),
      };
    });
  },

  rescheduleFollowUp(id: string, newDate: string, newTime?: string, reason?: string) {
    updateClinicStore((state) => {
      const nowIso = new Date().toISOString();
      const todayIso = getKolkataDateISO(Date.now());
      const target = state.followUps.find((f) => f.id === id);
      if (!target) return state;

      const nextAppointments = target.appointmentId
        ? state.appointments.map((a) =>
            a.id === target.appointmentId
              ? { ...a, date: newDate, time: newTime || a.time, status: "Scheduled" as const }
              : a,
          )
        : state.appointments;

      return {
        ...state,
        appointments: nextAppointments,
        followUps: state.followUps.map((f) =>
          f.id === id
            ? {
                ...f,
                dueDate: newDate,
                preferredTime: newTime ?? f.preferredTime,
                status:
                  newDate === todayIso ? "Due Today" : newDate < todayIso ? "Overdue" : "Upcoming",
                workflowStatus: "Rescheduled",
                activityHistory: [
                  {
                    id: `fa-${Date.now()}`,
                    at: nowIso,
                    action: "Follow-up rescheduled",
                    details: `Moved from ${f.dueDate} to ${newDate}${reason ? ` — ${reason}` : ""}.`,
                    by: state.doctor.name,
                  },
                  ...(f.activityHistory ?? []),
                ],
              }
            : f,
        ),
      };
    });
  },

  bookAppointmentForFollowUp(
    followUpId: string,
    date: string,
    time: string,
  ): { ok: true; appointmentId: string } | { ok: false; error: string } {
    let outcome: { ok: true; appointmentId: string } | { ok: false; error: string } = {
      ok: false,
      error: "Follow-up not found",
    };
    updateClinicStore((state) => {
      const target = state.followUps.find((f) => f.id === followUpId);
      if (!target) return state;
      if (target.appointmentId) {
        outcome = { ok: true, appointmentId: target.appointmentId };
        return state;
      }
      const conflict = state.appointments.some(
        (a) =>
          a.date === date &&
          a.time === time &&
          a.status !== "Cancelled" &&
          a.status !== "No Show",
      );
      if (conflict) {
        outcome = { ok: false, error: "Selected slot is already booked." };
        return state;
      }
      const nowIso = new Date().toISOString();
      const apptId = nextSequenceId("APT", state.appointments.map((a) => a.id));
      const newAppt: Appointment = {
        id: apptId,
        patientId: target.patientId,
        patientName: target.patientName,
        doctorName: target.assignedDoctor ?? state.doctor.name,
        date,
        time,
        durationMins: 15,
        type: "Follow-up",
        status: "Confirmed",
        mode: "Walk-in",
        source: "Walk-in",
        reason: target.purpose,
        fee: 0,
        createdAt: nowIso,
      };
      outcome = { ok: true, appointmentId: apptId };
      return {
        ...state,
        appointments: [newAppt, ...state.appointments],
        followUps: state.followUps.map((f) =>
          f.id === followUpId
            ? {
                ...f,
                dueDate: date,
                preferredTime: time,
                appointmentId: apptId,
                workflowStatus: "Appointment Booked",
                activityHistory: [
                  {
                    id: `fa-${Date.now()}`,
                    at: nowIso,
                    action: "Appointment booked",
                    details: `Linked confirmed appointment ${apptId} (${date} ${time}).`,
                    by: state.doctor.name,
                  },
                  ...(f.activityHistory ?? []),
                ],
              }
            : f,
        ),
      };
    });
    return outcome;
  },

  addFollowUpContactAttempt(
    followUpId: string,
    attempt: Omit<FollowUpContactAttempt, "id" | "at" | "by">,
  ) {
    updateClinicStore((state) => {
      const nowIso = new Date().toISOString();
      const record: FollowUpContactAttempt = {
        ...attempt,
        id: `ca-${Date.now()}`,
        at: nowIso,
        by: state.doctor.name,
      };
      return {
        ...state,
        followUps: state.followUps.map((f) =>
          f.id === followUpId
            ? {
                ...f,
                contactAttempts: [record, ...(f.contactAttempts ?? [])],
                activityHistory: [
                  {
                    id: `fa-${Date.now()}`,
                    at: nowIso,
                    action: "Contact attempt logged",
                    details: `${attempt.method}: ${attempt.outcome}`,
                    by: state.doctor.name,
                  },
                  ...(f.activityHistory ?? []),
                ],
              }
            : f,
        ),
      };
    });
  },

  updateFollowUpReminderState(
    followUpId: string,
    patch: Partial<FollowUpReminderState>,
  ) {
    updateClinicStore((state) => ({
      ...state,
      followUps: state.followUps.map((f) =>
        f.id === followUpId
          ? { ...f, reminderState: { ...(f.reminderState ?? {}), ...patch } }
          : f,
      ),
    }));
  },

  // ==================== PHASE 08: BILLING, PAYMENTS, REFUNDS & DAILY CLOSING ====================

  saveBillingService(
    input: Omit<BillingService, "id" | "createdAt" | "updatedAt"> & { id?: string },
  ): BillingService {
    let saved!: BillingService;
    updateClinicStore((state) => {
      const nowIso = new Date().toISOString();
      const existing = state.billingServices ?? [];
      const id =
        input.id ??
        nextSequenceId("SUP", existing.map((s) => s.id)).replace("SUP-", "SRV-");
      const prev = existing.find((s) => s.id === id);
      saved = {
        ...input,
        id,
        defaultChargePaise: Math.max(0, Math.round(input.defaultChargePaise)),
        createdAt: prev?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };
      const nextServices = prev
        ? existing.map((s) => (s.id === id ? saved : s))
        : [saved, ...existing];
      return {
        ...state,
        billingServices: nextServices,
        activityLogs: [
          {
            id: nextSequenceId("LOG", state.activityLogs.map((l) => l.id)),
            actor: state.doctor.name,
            action: prev ? "Service charge updated" : "Service charge added",
            entityType: "service",
            entityId: id,
            details: `${saved.name} (${paiseToRupees(saved.defaultChargePaise)} INR)`,
            createdAt: nowIso,
          },
          ...state.activityLogs,
        ],
      };
    });
    return saved;
  },

  archiveBillingService(id: string, archive: boolean) {
    updateClinicStore((state) => ({
      ...state,
      billingServices: (state.billingServices ?? []).map((s) =>
        s.id === id
          ? { ...s, status: archive ? "Archived" : "Active", updatedAt: new Date().toISOString() }
          : s,
      ),
    }));
  },

  setDefaultServiceFee(
    id: string,
    role: "new_consultation" | "follow_up" | "case_taking" | "registration",
  ) {
    updateClinicStore((state) => ({
      ...state,
      billingServices: (state.billingServices ?? []).map((s) => {
        if (role === "new_consultation") return { ...s, isDefaultNewConsultation: s.id === id };
        if (role === "follow_up") return { ...s, isDefaultFollowUp: s.id === id };
        if (role === "case_taking") return { ...s, isDefaultCaseTaking: s.id === id };
        return { ...s, isDefaultRegistration: s.id === id };
      }),
    }));
  },

  saveBillingInvoice(input: {
    id?: string;
    idempotencyKey?: string;
    lifecycle: "Draft" | "Issued";
    category: BillingInvoiceCategory;
    patientId: string;
    assignedDoctor?: string;
    appointmentId?: string;
    caseId?: string;
    caseNumber?: string;
    visitId?: string;
    prescriptionId?: string;
    date: string;
    time?: string;
    dueDate?: string;
    items: Array<
      Omit<
        BillingInvoiceItem,
        "grossAmountPaise" | "discountPaise" | "taxableAmountPaise" | "taxRatePercent" | "taxPaise" | "netAmountPaise"
      >
    >;
    invoiceDiscount?: Omit<InvoiceDiscount, "computedPaise">;
    applyRoundOff?: boolean;
    explicitRoundOffPaise?: number;
    remarks?: string;
    internalNotes?: string;
    createdBy?: string;
  }): { ok: true; invoice: BillingInvoice; duplicate?: boolean } | { ok: false; error: string } {
    let outcome:
      | { ok: true; invoice: BillingInvoice; duplicate?: boolean }
      | { ok: false; error: string } = { ok: false, error: "Could not save invoice." };

    updateClinicStore((state) => {
      const processedKeys = state.billingMeta?.processedIdempotencyKeys ?? [];
      if (input.idempotencyKey && processedKeys.includes(input.idempotencyKey)) {
        const existingInv = (state.billingInvoices ?? []).find((i) => i.id === input.id);
        if (existingInv) {
          outcome = { ok: true, invoice: existingInv, duplicate: true };
        }
        return state;
      }

      const patient = state.patients.find((p) => p.id === input.patientId);
      if (!patient) {
        outcome = { ok: false, error: "Selected patient not found." };
        return state;
      }

      // An Rx line already linked to a charge must be reconciled on its original invoice.
      const overlap = input.items.find(line => line.prescriptionItemId && line.prescriptionId &&
        state.billingInvoices?.some(inv => inv.id !== input.id && inv.lifecycleStatus !== "Cancelled" &&
          inv.items.some(item => item.prescriptionItemId === line.prescriptionItemId &&
            (item.prescriptionId || inv.prescriptionId) === line.prescriptionId)));
      if (overlap) {
        outcome = { ok: false, error: "This medicine is already billed or in a draft. Review its linked invoice." };
        return state;
      }

      const validItems = input.items.filter((i) => i.name.trim() && i.quantity > 0);
      if (input.lifecycle === "Issued" && validItems.length === 0) {
        outcome = { ok: false, error: "Add at least one valid charge line before issuing." };
        return state;
      }

      const prefs = state.billingPreferences ?? DEFAULT_BILLING_PREFERENCES;
      const calc = calculateInvoiceTotalsPaise({
        items: validItems,
        invoiceDiscount: input.invoiceDiscount,
        taxConfig: prefs.tax,
        applyRoundOff: input.applyRoundOff,
        explicitRoundOffPaise: input.explicitRoundOffPaise,
      });

      const nowIso = new Date().toISOString();
      const todayISO = getKolkataDateISO(Date.now());
      const year = Number(input.date.slice(0, 4)) || new Date().getFullYear();
      const existingInvoices = state.billingInvoices ?? [];
      const prev = input.id ? existingInvoices.find((i) => i.id === input.id) : undefined;

      // Never allow silently overwriting an already-issued invoice via draft save
      if (prev && prev.lifecycleStatus !== "Draft") {
        outcome = {
          ok: false,
          error: "Issued invoices are immutable. Use Create Adjustment for post-issue corrections.",
        };
        return state;
      }

      const invId =
        prev?.id ??
        (input.lifecycle === "Draft"
          ? `DRAFT-${Date.now().toString().slice(-6)}`
          : nextBillingNumber(
              prefs.invoicePrefix,
              existingInvoices.map((i) => i.invoiceNumber),
              year,
              prefs.includeYearInNumber,
            ));

      const invoiceNumber =
        input.lifecycle === "Issued"
          ? prev && !prev.invoiceNumber.startsWith("DRAFT-")
            ? prev.invoiceNumber
            : nextBillingNumber(
                prefs.invoicePrefix,
                existingInvoices.map((i) => i.invoiceNumber),
                year,
                prefs.includeYearInNumber,
              )
          : prev?.invoiceNumber ?? invId;

      const actor = input.createdBy ?? state.staff?.[0]?.name ?? state.doctor.name;
      const time = input.time ?? getKolkataTime24(Date.now());
      const baseInvoice: BillingInvoice = {
        id: invId.startsWith("DRAFT-") && input.lifecycle === "Issued" ? invoiceNumber : invId,
        invoiceNumber,
        draftId: prev?.draftId ?? (input.lifecycle === "Draft" ? invId : undefined),
        lifecycleStatus: input.lifecycle,
        paymentStatus: "Unpaid",
        category: input.category,
        patientId: patient.id,
        patientName: patient.name,
        patientPhone: patient.phone,
        assignedDoctor: input.assignedDoctor ?? state.doctor.name,
        appointmentId: input.appointmentId,
        caseId: input.caseId,
        caseNumber: input.caseNumber,
        visitId: input.visitId,
        prescriptionId: input.prescriptionId,
        date: input.date,
        time,
        dueDate: input.dueDate || undefined,
        items: calc.items,
        issuedItemSnapshot: input.lifecycle === "Issued" ? calc.items.map((x) => ({ ...x })) : undefined,
        subtotalPaise: calc.subtotalPaise,
        itemDiscountsPaise: calc.itemDiscountsPaise,
        invoiceDiscount: calc.invoiceDiscount,
        invoiceDiscountPaise: calc.invoiceDiscountPaise,
        totalDiscountPaise: calc.totalDiscountPaise,
        taxEnabledSnapshot: prefs.tax.enabled,
        taxLabelSnapshot: prefs.tax.enabled ? prefs.tax.label : undefined,
        taxPaise: calc.taxPaise,
        roundOffPaise: calc.roundOffPaise,
        invoiceTotalPaise: calc.invoiceTotalPaise,
        creditAdjustmentsPaise: 0,
        netInvoiceValuePaise: input.lifecycle === "Issued" ? calc.invoiceTotalPaise : 0,
        grossPaidPaise: 0,
        refundedPaise: 0,
        netPaidPaise: 0,
        balanceDuePaise: input.lifecycle === "Issued" ? calc.invoiceTotalPaise : 0,
        creditBalancePaise: 0,
        remarks: input.remarks,
        internalNotes: input.internalNotes,
        activity: [
          {
            id: `act-${Date.now()}`,
            at: nowIso,
            by: actor,
            entityType: "invoice",
            entityId: invoiceNumber,
            action: input.lifecycle === "Issued" ? "Invoice issued" : "Draft saved",
            details: `${input.category} bill for ${patient.name} (${calc.items.length} items).`,
            amountPaise: calc.invoiceTotalPaise,
          },
          ...(prev?.activity ?? []),
        ],
        revisions: prev?.revisions ?? [],
        createdAt: prev?.createdAt ?? nowIso,
        updatedAt: nowIso,
        issuedAt: input.lifecycle === "Issued" ? nowIso : undefined,
        createdBy: prev?.createdBy ?? actor,
      };

      const reconciled = reconcileInvoice(
        baseInvoice,
        state.billingPayments ?? [],
        state.billingRefunds ?? [],
        state.billingAdjustments ?? [],
        todayISO,
      );

      const nextList = prev
        ? existingInvoices.map((i) => (i.id === prev.id ? reconciled : i))
        : [reconciled, ...existingInvoices];

      // Mirror issued invoice to legacy state.invoices (in rupees) for backwards compatibility
      const nextLegacyInvoices =
        input.lifecycle === "Issued"
          ? [
              {
                id: reconciled.id,
                patientId: reconciled.patientId,
                patientName: reconciled.patientName,
                appointmentId: reconciled.appointmentId,
                date: reconciled.date,
                dueDate: reconciled.dueDate ?? reconciled.date,
                lineItems: reconciled.items.map((it) => ({
                  description: it.name,
                  quantity: it.quantity,
                  unitPrice: paiseToRupees(it.unitPricePaise),
                  amount: paiseToRupees(it.grossAmountPaise),
                })),
                subtotal: paiseToRupees(reconciled.subtotalPaise),
                discount: paiseToRupees(reconciled.totalDiscountPaise),
                totalAmount: paiseToRupees(reconciled.invoiceTotalPaise),
                paidAmount: paiseToRupees(reconciled.netPaidPaise),
                balanceDue: paiseToRupees(reconciled.balanceDuePaise),
                status:
                  reconciled.balanceDuePaise === 0
                    ? ("Paid" as const)
                    : reconciled.netPaidPaise > 0
                      ? ("Partial" as const)
                      : ("Pending" as const),
              },
              ...state.invoices.filter((li) => li.id !== reconciled.id),
            ]
          : state.invoices;

      const nextMeta = {
        ...(state.billingMeta ?? { processedIdempotencyKeys: [] }),
        processedIdempotencyKeys: input.idempotencyKey
          ? [...processedKeys, input.idempotencyKey].slice(-200)
          : processedKeys,
      };

      const nextNotifications =
        input.lifecycle === "Issued"
          ? [
              {
                id: `notif-inv-${reconciled.id}`,
                title: `Invoice ${reconciled.invoiceNumber} issued`,
                description: `${patient.name} · ₹${paiseToRupees(reconciled.invoiceTotalPaise).toLocaleString("en-IN")}`,
                createdAt: nowIso,
                category: "billing" as const,
                unread: true,
                href: `/admin/billing/${reconciled.id}`,
              },
              ...state.notifications.filter((n) => n.id !== `notif-inv-${reconciled.id}`),
            ]
          : state.notifications;

      outcome = { ok: true, invoice: reconciled };
      return {
        ...state,
        billingMeta: nextMeta,
        billingInvoices: nextList,
        invoices: nextLegacyInvoices,
        notifications: nextNotifications,
        activityLogs: [
          {
            id: nextSequenceId("LOG", state.activityLogs.map((l) => l.id)),
            actor,
            action: input.lifecycle === "Issued" ? "Invoice issued" : "Invoice draft saved",
            entityType: "invoice",
            entityId: reconciled.invoiceNumber,
            details: `${patient.name} — ₹${paiseToRupees(reconciled.invoiceTotalPaise).toLocaleString("en-IN")}`,
            createdAt: nowIso,
          },
          ...state.activityLogs,
        ],
      };
    });
    return outcome;
  },

  discardBillingDraftInvoice(id: string) {
    updateClinicStore((state) => ({
      ...state,
      billingInvoices: (state.billingInvoices ?? []).filter(
        (i) => !(i.id === id && i.lifecycleStatus === "Draft"),
      ),
    }));
  },

  duplicateInvoiceAsDraft(invoiceId: string): BillingInvoice | null {
    let created: BillingInvoice | null = null;
    updateClinicStore((state) => {
      const src = (state.billingInvoices ?? []).find((i) => i.id === invoiceId);
      if (!src) return state;
      const nowIso = new Date().toISOString();
      const draftId = `DRAFT-${Date.now().toString().slice(-6)}`;
      created = {
        ...src,
        id: draftId,
        invoiceNumber: draftId,
        draftId,
        lifecycleStatus: "Draft",
        paymentStatus: "Unpaid",
        date: getKolkataDateISO(Date.now()),
        time: getKolkataTime24(Date.now()),
        issuedItemSnapshot: undefined,
        creditAdjustmentsPaise: 0,
        netInvoiceValuePaise: 0,
        grossPaidPaise: 0,
        refundedPaise: 0,
        netPaidPaise: 0,
        balanceDuePaise: 0,
        creditBalancePaise: 0,
        activity: [
          {
            id: `act-dup-${Date.now()}`,
            at: nowIso,
            by: state.staff?.[0]?.name ?? state.doctor.name,
            entityType: "invoice",
            entityId: draftId,
            action: "Duplicated as draft",
            details: `Copied from ${src.invoiceNumber}.`,
            amountPaise: src.invoiceTotalPaise,
          },
        ],
        revisions: [],
        createdAt: nowIso,
        updatedAt: nowIso,
        issuedAt: undefined,
      };
      return {
        ...state,
        billingInvoices: [created, ...(state.billingInvoices ?? [])],
      };
    });
    return created;
  },

  cancelBillingInvoice(
    invoiceId: string,
    reason: string,
  ): { ok: true } | { ok: false; error: string } {
    let outcome: { ok: true } | { ok: false; error: string } = { ok: false, error: "Invoice not found." };
    updateClinicStore((state) => {
      const list = state.billingInvoices ?? [];
      const target = list.find((i) => i.id === invoiceId);
      if (!target) return state;
      if (target.lifecycleStatus === "Cancelled") {
        outcome = { ok: false, error: "Invoice is already cancelled." };
        return state;
      }
      const fin = computeInvoiceFinancialState(
        target,
        state.billingPayments ?? [],
        state.billingRefunds ?? [],
        state.billingAdjustments ?? [],
      );
      if (fin.netPaidPaise > 0) {
        outcome = {
          ok: false,
          error:
            "Cannot cancel an invoice with active received payments. Refund or reverse the linked payments first so received money is never hidden.",
        };
        return state;
      }
      const nowIso = new Date().toISOString();
      const actor = state.doctor.name;
      outcome = { ok: true };
      return {
        ...state,
        billingInvoices: list.map((i) =>
          i.id === invoiceId
            ? reconcileInvoice(
                {
                  ...i,
                  lifecycleStatus: "Cancelled",
                  cancelReason: reason.trim() || "Cancelled by clinic",
                  cancelledAt: nowIso,
                  updatedAt: nowIso,
                  activity: [
                    {
                      id: `act-cncl-${Date.now()}`,
                      at: nowIso,
                      by: actor,
                      entityType: "invoice",
                      entityId: i.invoiceNumber,
                      action: "Invoice cancelled",
                      details: reason.trim() || "Cancelled by clinic",
                      amountPaise: i.invoiceTotalPaise,
                    },
                    ...i.activity,
                  ],
                },
                state.billingPayments ?? [],
                state.billingRefunds ?? [],
                state.billingAdjustments ?? [],
              )
            : i,
        ),
        invoices: state.invoices.filter((li) => li.id !== invoiceId),
      };
    });
    return outcome;
  },

  createInvoiceAdjustment(input: {
    invoiceId: string;
    type: InvoiceAdjustment["type"];
    adjustmentAmountPaise: number;
    reason: string;
    internalNote?: string;
    relatedRefundId?: string;
  }): { ok: true; adjustment: InvoiceAdjustment } | { ok: false; error: string } {
    let outcome: { ok: true; adjustment: InvoiceAdjustment } | { ok: false; error: string } = {
      ok: false,
      error: "Invoice not found.",
    };
    updateClinicStore((state) => {
      const target = (state.billingInvoices ?? []).find((i) => i.id === input.invoiceId);
      if (!target) return state;
      if (target.lifecycleStatus === "Draft" || target.lifecycleStatus === "Cancelled") {
        outcome = { ok: false, error: "Adjustments apply only to issued invoices." };
        return state;
      }
      const amt = Math.round(input.adjustmentAmountPaise);
      if (amt <= 0) {
        outcome = { ok: false, error: "Adjustment amount must be greater than ₹0." };
        return state;
      }
      const priorAdj = (state.billingAdjustments ?? [])
        .filter((a) => a.invoiceId === target.id)
        .reduce((s, a) => s + a.adjustmentAmountPaise, 0);
      const maxEligible = Math.max(0, target.invoiceTotalPaise - priorAdj);
      if (amt > maxEligible) {
        outcome = {
          ok: false,
          error: `Adjustment exceeds remaining eligible invoice value (₹${paiseToRupees(maxEligible).toLocaleString("en-IN")}).`,
        };
        return state;
      }

      const prefs = state.billingPreferences ?? DEFAULT_BILLING_PREFERENCES;
      const nowIso = new Date().toISOString();
      const adjId = nextBillingNumber(
        prefs.adjustmentPrefix,
        (state.billingAdjustments ?? []).map((a) => a.id),
      );
      const actor = state.doctor.name;
      const adj: InvoiceAdjustment = {
        id: adjId,
        invoiceId: target.id,
        invoiceNumber: target.invoiceNumber,
        type: input.type,
        originalAmountPaise: target.invoiceTotalPaise,
        adjustmentAmountPaise: amt,
        reason: input.reason.trim(),
        internalNote: input.internalNote?.trim(),
        relatedRefundId: input.relatedRefundId,
        createdAt: nowIso,
        createdBy: actor,
      };
      const nextAdjustments = [adj, ...(state.billingAdjustments ?? [])];
      const nextInvoices = (state.billingInvoices ?? []).map((i) =>
        i.id === target.id
          ? reconcileInvoice(
              {
                ...i,
                lifecycleStatus: "Adjusted",
                updatedAt: nowIso,
                revisions: [
                  {
                    id: `rev-${Date.now()}`,
                    invoiceId: i.id,
                    revisionNumber: i.revisions.length + 1,
                    at: nowIso,
                    by: actor,
                    reason: adj.reason,
                    previousTotalPaise: i.netInvoiceValuePaise,
                    newTotalPaise: Math.max(0, i.invoiceTotalPaise - priorAdj - amt),
                    summary: `Credit adjustment ${adj.id} (-₹${paiseToRupees(amt).toLocaleString("en-IN")})`,
                  },
                  ...i.revisions,
                ],
                activity: [
                  {
                    id: `act-adj-${Date.now()}`,
                    at: nowIso,
                    by: actor,
                    entityType: "adjustment",
                    entityId: adj.id,
                    action: "Credit adjustment recorded",
                    details: `${adj.reason}`,
                    amountPaise: amt,
                  },
                  ...i.activity,
                ],
              },
              state.billingPayments ?? [],
              state.billingRefunds ?? [],
              nextAdjustments,
            )
          : i,
      );

      outcome = { ok: true, adjustment: adj };
      return { ...state, billingAdjustments: nextAdjustments, billingInvoices: nextInvoices };
    });
    return outcome;
  },

  updateInvoiceDueDate(invoiceId: string, newDueDate: string | undefined, reason: string) {
    updateClinicStore((state) => {
      const nowIso = new Date().toISOString();
      const actor = state.staff?.[0]?.name ?? state.doctor.name;
      return {
        ...state,
        billingInvoices: (state.billingInvoices ?? []).map((i) =>
          i.id === invoiceId
            ? {
                ...i,
                dueDate: newDueDate || undefined,
                updatedAt: nowIso,
                dueDateHistory: [
                  {
                    previousDueDate: i.dueDate,
                    newDueDate: newDueDate || undefined,
                    reason: reason.trim() || "Updated due date",
                    at: nowIso,
                    by: actor,
                  },
                  ...(i.dueDateHistory ?? []),
                ],
              }
            : i,
        ),
      };
    });
  },

  addOutstandingContactAttempt(
    invoiceId: string,
    attempt: { method: "Phone" | "In Person" | "SMS (Demo)" | "Other"; outcome: string; note?: string },
  ) {
    updateClinicStore((state) => {
      const nowIso = new Date().toISOString();
      const actor = state.staff?.[0]?.name ?? state.doctor.name;
      return {
        ...state,
        billingInvoices: (state.billingInvoices ?? []).map((i) =>
          i.id === invoiceId
            ? {
                ...i,
                contactAttempts: [
                  {
                    id: `oca-${Date.now()}`,
                    at: nowIso,
                    by: actor,
                    ...attempt,
                  },
                  ...(i.contactAttempts ?? []),
                ],
              }
            : i,
        ),
      };
    });
  },

  /**
   * Duplicate-safe payment recording supporting Full, Partial, Split, Previous Outstanding
   * allocations, Cash change (records applied amount ONLY), and Pending/Failed/Cancelled UPI.
   */
  recordBillingPayment(input: {
    idempotencyKey?: string;
    patientId: string;
    date: string;
    time?: string;
    components: Array<{
      method: BillingPaymentMethod;
      amountPaise: number;
      tenderedPaise?: number;
      changeReturnedPaise?: number;
      reference?: string;
    }>;
    allocations: Array<{
      invoiceId: string;
      invoiceNumber: string;
      amountPaise: number;
      isPreviousOutstanding?: boolean;
    }>;
    status: PaymentComponentStatus;
    failureReason?: string;
    notes?: string;
    collectedBy?: string;
  }):
    | { ok: true; payment: BillingPayment; receipt: PaymentReceipt | null; duplicate?: boolean }
    | { ok: false; error: string } {
    let outcome:
      | { ok: true; payment: BillingPayment; receipt: PaymentReceipt | null; duplicate?: boolean }
      | { ok: false; error: string } = { ok: false, error: "Payment failed." };

    updateClinicStore((state) => {
      const processedKeys = state.billingMeta?.processedIdempotencyKeys ?? [];
      if (input.idempotencyKey && processedKeys.includes(input.idempotencyKey)) {
        const existing = (state.billingPayments ?? []).find(
          (p) => p.idempotencyKey === input.idempotencyKey,
        );
        if (existing) {
          const rec = (state.billingReceipts ?? []).find((r) => r.paymentId === existing.id) ?? null;
          outcome = { ok: true, payment: existing, receipt: rec, duplicate: true };
        }
        return state;
      }

      const patient = state.patients.find((p) => p.id === input.patientId);
      if (!patient) {
        outcome = { ok: false, error: "Patient not found." };
        return state;
      }

      const totalApplied = input.components.reduce((s, c) => s + Math.max(0, Math.round(c.amountPaise)), 0);
      const totalAllocated = input.allocations.reduce((s, a) => s + Math.max(0, Math.round(a.amountPaise)), 0);
      if (totalApplied <= 0) {
        outcome = { ok: false, error: "Payment amount must be greater than ₹0." };
        return state;
      }
      if (totalApplied !== totalAllocated) {
        outcome = {
          ok: false,
          error: "Combined payment method amounts must equal total invoice allocation.",
        };
        return state;
      }

      // Prevent overpayment on any allocated invoice when Successful
      if (input.status === "Successful") {
        for (const alloc of input.allocations) {
          const inv = (state.billingInvoices ?? []).find((i) => i.id === alloc.invoiceId);
          if (!inv) {
            outcome = { ok: false, error: `Invoice ${alloc.invoiceNumber} not found.` };
            return state;
          }
          const fin = computeInvoiceFinancialState(
            inv,
            state.billingPayments ?? [],
            state.billingRefunds ?? [],
            state.billingAdjustments ?? [],
          );
          if (Math.round(alloc.amountPaise) > fin.balanceDuePaise) {
            outcome = {
              ok: false,
              error: `Allocation for ${inv.invoiceNumber} exceeds its balance due.`,
            };
            return state;
          }
        }
      }

      const prefs = state.billingPreferences ?? DEFAULT_BILLING_PREFERENCES;
      const nowIso = new Date().toISOString();
      const time = input.time ?? getKolkataTime24(Date.now());
      const payId = nextBillingNumber(
        "PAY",
        (state.billingPayments ?? []).map((p) => p.id),
      );
      const receiptNumber =
        input.status === "Successful"
          ? nextBillingNumber(
              prefs.receiptPrefix,
              (state.billingReceipts ?? []).map((r) => r.id),
            )
          : "";
      const actor = input.collectedBy ?? state.staff?.[0]?.name ?? state.doctor.name;

      const components: PaymentComponent[] = input.components.map((c, idx) => ({
        id: `${payId}-C${idx + 1}`,
        method: c.method,
        amountPaise: Math.round(c.amountPaise),
        tenderedPaise: c.tenderedPaise !== undefined ? Math.round(c.tenderedPaise) : undefined,
        changeReturnedPaise:
          c.changeReturnedPaise !== undefined ? Math.round(c.changeReturnedPaise) : undefined,
        reference: c.reference?.trim() || `DEMO-${c.method.toUpperCase().replace(/\s+/g, "")}-${payId.slice(-5)}`,
        status: input.status,
      }));

      const allocations: PaymentAllocation[] = input.allocations.map((a, idx) => ({
        id: `${payId}-A${idx + 1}`,
        paymentId: payId,
        invoiceId: a.invoiceId,
        invoiceNumber: a.invoiceNumber,
        amountPaise: Math.round(a.amountPaise),
        isPreviousOutstanding: a.isPreviousOutstanding,
        createdAt: nowIso,
      }));

      const cashComp = components.find((c) => c.method === "Cash");
      const payment: BillingPayment = {
        id: payId,
        receiptNumber,
        collectionGroupId: components.length > 1 ? `GRP-${payId}` : undefined,
        idempotencyKey: input.idempotencyKey,
        patientId: patient.id,
        patientName: patient.name,
        date: input.date,
        time,
        amountPaise: totalApplied,
        tenderedCashPaise: cashComp?.tenderedPaise,
        changeReturnedPaise: cashComp?.changeReturnedPaise,
        primaryMethod: components[0]?.method ?? "Cash",
        components,
        allocations,
        reference: components.map((c) => c.reference).join(" / "),
        status: input.status,
        failureReason: input.failureReason,
        notes: input.notes,
        collectedBy: actor,
        createdAt: nowIso,
        updatedAt: nowIso,
        confirmedAt: input.status === "Successful" ? nowIso : undefined,
      };

      const nextPayments = [payment, ...(state.billingPayments ?? [])];
      const nextInvoices = (state.billingInvoices ?? []).map((inv) => {
        const alloc = allocations.find((a) => a.invoiceId === inv.id);
        if (!alloc) return inv;
        const reconciled = reconcileInvoice(
          inv,
          nextPayments,
          state.billingRefunds ?? [],
          state.billingAdjustments ?? [],
        );
        return {
          ...reconciled,
          updatedAt: nowIso,
          activity: [
            {
              id: `act-pay-${Date.now()}-${alloc.id}`,
              at: nowIso,
              by: actor,
              entityType: "payment" as const,
              entityId: payId,
              action:
                input.status === "Successful"
                  ? "Payment received"
                  : `Payment ${input.status.toLowerCase()}`,
              details: `${components.map((c) => c.method).join(" + ")}${
                receiptNumber ? ` · Receipt ${receiptNumber}` : ""
              }`,
              amountPaise: alloc.amountPaise,
            },
            ...inv.activity,
          ],
        };
      });

      const previousOutstandingPaise = allocations.reduce((sum, a) => {
        const inv = (state.billingInvoices ?? []).find((i) => i.id === a.invoiceId);
        if (!inv) return sum;
        return (
          sum +
          computeInvoiceFinancialState(
            inv,
            state.billingPayments ?? [],
            state.billingRefunds ?? [],
            state.billingAdjustments ?? [],
          ).balanceDuePaise
        );
      }, 0);

      const receipt: PaymentReceipt | null =
        input.status === "Successful"
          ? {
              id: receiptNumber,
              paymentId: payment.id,
              patientId: patient.id,
              patientName: patient.name,
              date: payment.date,
              time: payment.time,
              amountPaise: payment.amountPaise,
              primaryMethod: payment.primaryMethod,
              components: payment.components,
              allocations: payment.allocations,
              previousOutstandingPaise,
              remainingBalancePaise: Math.max(0, previousOutstandingPaise - payment.amountPaise),
              collectedBy: actor,
              issuedAt: nowIso,
            }
          : null;

      // Mirror successful payment to legacy state.payments (rupees)
      const nextLegacyPayments =
        input.status === "Successful"
          ? [
              ...allocations.map((a, idx) => ({
                id: allocations.length === 1 ? payId : `${payId}-${idx + 1}`,
                invoiceId: a.invoiceId,
                patientId: patient.id,
                patientName: patient.name,
                date: payment.date,
                amount: paiseToRupees(a.amountPaise),
                method:
                  payment.primaryMethod === "Debit Card" || payment.primaryMethod === "Credit Card"
                    ? ("Card" as const)
                    : payment.primaryMethod === "Other"
                      ? ("Online" as const)
                      : payment.primaryMethod,
                reference: payment.reference,
                status: "Success" as const,
              })),
              ...state.payments,
            ]
          : state.payments;

      const nextLegacyInvoices = reconcileInvoices(state.invoices, nextLegacyPayments);

      outcome = { ok: true, payment, receipt };
      return {
        ...state,
        billingMeta: {
          ...(state.billingMeta ?? { processedIdempotencyKeys: [] }),
          processedIdempotencyKeys: input.idempotencyKey
            ? [...processedKeys, input.idempotencyKey].slice(-200)
            : processedKeys,
        },
        billingPayments: nextPayments,
        billingReceipts: receipt ? [receipt, ...(state.billingReceipts ?? [])] : state.billingReceipts,
        billingInvoices: nextInvoices,
        payments: nextLegacyPayments,
        invoices: nextLegacyInvoices,
        notifications:
          input.status === "Successful"
            ? [
                {
                  id: `notif-pay-${payId}`,
                  title: `Payment received — ${receiptNumber}`,
                  description: `${patient.name} · ₹${paiseToRupees(payment.amountPaise).toLocaleString("en-IN")} (${payment.primaryMethod})`,
                  createdAt: nowIso,
                  category: "billing" as const,
                  unread: true,
                  href: `/admin/payments/${payId}`,
                },
                ...state.notifications,
              ]
            : state.notifications,
      };
    });
    return outcome;
  },

  confirmPendingPayment(
    paymentId: string,
    nextStatus: "Successful" | "Failed" | "Cancelled",
    failureReason?: string,
  ): { ok: true; payment: BillingPayment } | { ok: false; error: string } {
    let outcome: { ok: true; payment: BillingPayment } | { ok: false; error: string } = {
      ok: false,
      error: "Payment not found.",
    };
    updateClinicStore((state) => {
      const target = (state.billingPayments ?? []).find((p) => p.id === paymentId);
      if (!target) return state;
      if (target.status !== "Pending") {
        outcome = { ok: false, error: `Payment is already ${target.status}.` };
        return state;
      }
      const prefs = state.billingPreferences ?? DEFAULT_BILLING_PREFERENCES;
      const nowIso = new Date().toISOString();
      const receiptNumber =
        nextStatus === "Successful"
          ? nextBillingNumber(
              prefs.receiptPrefix,
              (state.billingReceipts ?? []).map((r) => r.id),
            )
          : "";
      const updated: BillingPayment = {
        ...target,
        status: nextStatus,
        receiptNumber,
        failureReason: nextStatus === "Failed" ? failureReason : undefined,
        components: target.components.map((c) => ({ ...c, status: nextStatus })),
        updatedAt: nowIso,
        confirmedAt: nextStatus === "Successful" ? nowIso : undefined,
      };
      const nextPayments = (state.billingPayments ?? []).map((p) =>
        p.id === paymentId ? updated : p,
      );
      const nextInvoices = (state.billingInvoices ?? []).map((inv) =>
        reconcileInvoice(inv, nextPayments, state.billingRefunds ?? [], state.billingAdjustments ?? []),
      );
      const receipt: PaymentReceipt | null =
        nextStatus === "Successful"
          ? {
              id: receiptNumber,
              paymentId: updated.id,
              patientId: updated.patientId,
              patientName: updated.patientName,
              date: updated.date,
              time: updated.time,
              amountPaise: updated.amountPaise,
              primaryMethod: updated.primaryMethod,
              components: updated.components,
              allocations: updated.allocations,
              previousOutstandingPaise: updated.amountPaise,
              remainingBalancePaise: 0,
              collectedBy: updated.collectedBy,
              issuedAt: nowIso,
            }
          : null;
      outcome = { ok: true, payment: updated };
      return {
        ...state,
        billingPayments: nextPayments,
        billingReceipts: receipt ? [receipt, ...(state.billingReceipts ?? [])] : state.billingReceipts,
        billingInvoices: nextInvoices,
      };
    });
    return outcome;
  },

  processBillingRefund(input: {
    idempotencyKey?: string;
    paymentId: string;
    invoiceId?: string;
    refundAmountPaise: number;
    refundMethod: BillingPaymentMethod;
    kind: RefundKind;
    reason: RefundReason;
    customReason?: string;
    internalNotes?: string;
    relatedAdjustmentId?: string;
  }): { ok: true; refund: BillingRefund; duplicate?: boolean } | { ok: false; error: string } {
    let outcome:
      | { ok: true; refund: BillingRefund; duplicate?: boolean }
      | { ok: false; error: string } = { ok: false, error: "Could not process refund." };

    updateClinicStore((state) => {
      const processedKeys = state.billingMeta?.processedIdempotencyKeys ?? [];
      if (input.idempotencyKey && processedKeys.includes(input.idempotencyKey)) {
        const existing = (state.billingRefunds ?? []).find(
          (r) => r.idempotencyKey === input.idempotencyKey,
        );
        if (existing) outcome = { ok: true, refund: existing, duplicate: true };
        return state;
      }

      const payment = (state.billingPayments ?? []).find((p) => p.id === input.paymentId);
      const validation = validateRefundPaise(
        payment,
        input.refundAmountPaise,
        state.billingRefunds ?? [],
      );
      if (!validation.ok) {
        outcome = validation;
        return state;
      }

      const invoiceId = input.invoiceId ?? payment!.allocations[0]?.invoiceId ?? "";
      const invoice = (state.billingInvoices ?? []).find((i) => i.id === invoiceId);
      const prefs = state.billingPreferences ?? DEFAULT_BILLING_PREFERENCES;
      const nowIso = new Date().toISOString();
      const refundId = nextBillingNumber(
        prefs.refundPrefix,
        (state.billingRefunds ?? []).map((r) => r.id),
      );
      const actor = state.doctor.name;
      const refund: BillingRefund = {
        id: refundId,
        idempotencyKey: input.idempotencyKey,
        paymentId: payment!.id,
        receiptNumber: payment!.receiptNumber,
        invoiceId,
        invoiceNumber: invoice?.invoiceNumber ?? invoiceId,
        patientId: payment!.patientId,
        patientName: payment!.patientName,
        originalPaymentAmountPaise: payment!.amountPaise,
        refundAmountPaise: Math.round(input.refundAmountPaise),
        refundMethod: input.refundMethod,
        kind: input.kind,
        reason: input.reason,
        customReason: input.customReason?.trim(),
        relatedAdjustmentId: input.relatedAdjustmentId,
        internalNotes: input.internalNotes?.trim(),
        approvedBy: actor,
        status: "Completed",
        date: getKolkataDateISO(Date.now()),
        time: getKolkataTime24(Date.now()),
        createdAt: nowIso,
        completedAt: nowIso,
        createdBy: state.staff?.[0]?.name ?? actor,
      };

      const nextRefunds = [refund, ...(state.billingRefunds ?? [])];
      const nextInvoices = (state.billingInvoices ?? []).map((inv) =>
        inv.id === invoiceId
          ? reconcileInvoice(
              {
                ...inv,
                updatedAt: nowIso,
                activity: [
                  {
                    id: `act-ref-${Date.now()}`,
                    at: nowIso,
                    by: actor,
                    entityType: "refund",
                    entityId: refund.id,
                    action: "Refund completed",
                    details: `Against ${payment!.receiptNumber} — ${input.reason}`,
                    amountPaise: refund.refundAmountPaise,
                  },
                  ...inv.activity,
                ],
              },
              state.billingPayments ?? [],
              nextRefunds,
              state.billingAdjustments ?? [],
            )
          : inv,
      );

      outcome = { ok: true, refund };
      return {
        ...state,
        billingMeta: {
          ...(state.billingMeta ?? { processedIdempotencyKeys: [] }),
          processedIdempotencyKeys: input.idempotencyKey
            ? [...processedKeys, input.idempotencyKey].slice(-200)
            : processedKeys,
        },
        billingRefunds: nextRefunds,
        billingInvoices: nextInvoices,
        notifications: [
          {
            id: `notif-ref-${refund.id}`,
            title: `Refund processed — ${refund.id}`,
            description: `${refund.patientName} · ₹${paiseToRupees(refund.refundAmountPaise).toLocaleString("en-IN")} (${refund.refundMethod})`,
            createdAt: nowIso,
            category: "billing" as const,
            unread: true,
            href: "/admin/refunds",
          },
          ...state.notifications,
        ],
      };
    });
    return outcome;
  },

  recordCashMovement(input: {
    date: string;
    type: CashMovementType;
    amountPaise: number;
    description: string;
    reason?: string;
    linkedExpenseId?: string;
  }): CashMovement {
    let created!: CashMovement;
    updateClinicStore((state) => {
      const nowIso = new Date().toISOString();
      const existing = state.cashMovements ?? [];
      // Prevent double-counting the same linked expense
      if (input.linkedExpenseId && existing.some((m) => m.linkedExpenseId === input.linkedExpenseId)) {
        created = existing.find((m) => m.linkedExpenseId === input.linkedExpenseId)!;
        return state;
      }
      const id = nextBillingNumber("CM", existing.map((m) => m.id));
      created = {
        id,
        date: input.date,
        time: getKolkataTime24(Date.now()),
        type: input.type,
        amountPaise: Math.max(0, Math.round(input.amountPaise)),
        description: input.description.trim(),
        reason: input.reason?.trim(),
        linkedExpenseId: input.linkedExpenseId,
        recordedBy: state.staff?.[0]?.name ?? state.doctor.name,
        createdAt: nowIso,
      };
      // Replace opening_cash for the same date instead of duplicating
      const filtered =
        input.type === "opening_cash"
          ? existing.filter((m) => !(m.date === input.date && m.type === "opening_cash"))
          : existing;
      return { ...state, cashMovements: [created, ...filtered] };
    });
    return created;
  },

  closeDailyRegister(input: {
    date: string;
    actualCashPaise: number;
    denominationCount?: CashDenominationCount;
    closingRemarks?: string;
    discrepancyReason?: string;
  }): { ok: true; closing: DailyClosing } | { ok: false; error: string } {
    let outcome: { ok: true; closing: DailyClosing } | { ok: false; error: string } = {
      ok: false,
      error: "Could not close day.",
    };
    updateClinicStore((state) => {
      const existing = state.dailyClosings ?? [];
      const prev = existing.find((dc) => dc.date === input.date);
      if (prev && prev.status === "Closed") {
        outcome = {
          ok: false,
          error: `Clinic day ${input.date} is already closed. Use Reopen with Reason to amend.`,
        };
        return state;
      }
      const prefs = state.billingPreferences ?? DEFAULT_BILLING_PREFERENCES;
      const snapshot = computeDailyCollectionSummary({
        dateISO: input.date,
        invoices: state.billingInvoices ?? [],
        payments: state.billingPayments ?? [],
        refunds: state.billingRefunds ?? [],
        adjustments: state.billingAdjustments ?? [],
        cashMovements: state.cashMovements ?? [],
        openingCashFallbackPaise: prefs.defaultOpeningCashPaise,
        actualCashPaise: input.actualCashPaise,
      });
      const nowIso = new Date().toISOString();
      const actor = state.staff?.[0]?.name ?? state.doctor.name;
      const id = prev?.id ?? nextBillingNumber("CLS", existing.map((d) => d.id));
      const closing: DailyClosing = {
        id,
        date: input.date,
        status: "Closed",
        snapshot,
        denominationCount: input.denominationCount,
        closingRemarks: input.closingRemarks?.trim(),
        discrepancyReason: input.discrepancyReason?.trim(),
        closedAt: nowIso,
        closedBy: actor,
        revisions: [
          {
            id: `crev-${Date.now()}`,
            at: nowIso,
            by: actor,
            action: prev ? "Re-closed" : "Closed",
            reason: input.closingRemarks?.trim() || "End of day cash closing confirmed",
            snapshotNetCollectionPaise: snapshot.netCollectionPaise,
            snapshotDifferencePaise: snapshot.differencePaise,
          },
          ...(prev?.revisions ?? []),
        ],
      };
      const nextList = prev
        ? existing.map((d) => (d.id === prev.id ? closing : d))
        : [closing, ...existing];
      outcome = { ok: true, closing };
      return {
        ...state,
        dailyClosings: nextList,
        activityLogs: [
          {
            id: nextSequenceId("LOG", state.activityLogs.map((l) => l.id)),
            actor,
            action: prev ? "Daily closing re-closed" : "Daily register closed",
            entityType: "closing",
            entityId: closing.id,
            details: `${closing.date} · Net ₹${paiseToRupees(snapshot.netCollectionPaise).toLocaleString("en-IN")} · ${snapshot.cashStatus}`,
            createdAt: nowIso,
          },
          ...state.activityLogs,
        ],
      };
    });
    return outcome;
  },

  reopenDailyClosing(
    closingId: string,
    reason: string,
  ): { ok: true } | { ok: false; error: string } {
    let outcome: { ok: true } | { ok: false; error: string } = { ok: false, error: "Closing record not found." };
    updateClinicStore((state) => {
      const target = (state.dailyClosings ?? []).find((d) => d.id === closingId);
      if (!target) return state;
      if (!reason.trim()) {
        outcome = { ok: false, error: "Please provide a reason to reopen a closed day." };
        return state;
      }
      const nowIso = new Date().toISOString();
      const actor = state.doctor.name;
      outcome = { ok: true };
      return {
        ...state,
        dailyClosings: (state.dailyClosings ?? []).map((d) =>
          d.id === closingId
            ? {
                ...d,
                status: "Reopened",
                reopenedAt: nowIso,
                reopenedBy: actor,
                reopenReason: reason.trim(),
                revisions: [
                  {
                    id: `crev-${Date.now()}`,
                    at: nowIso,
                    by: actor,
                    action: "Reopened",
                    reason: reason.trim(),
                    snapshotNetCollectionPaise: d.snapshot.netCollectionPaise,
                    snapshotDifferencePaise: d.snapshot.differencePaise,
                  },
                  ...d.revisions,
                ],
              }
            : d,
        ),
      };
    });
    return outcome;
  },

  saveBillingPreferences(patch: Partial<BillingPreferences>) {
    updateClinicStore((state) => ({
      ...state,
      billingPreferences: {
        ...(state.billingPreferences ?? DEFAULT_BILLING_PREFERENCES),
        ...patch,
        tax: {
          ...(state.billingPreferences ?? DEFAULT_BILLING_PREFERENCES).tax,
          ...(patch.tax ?? {}),
        },
        updatedAt: new Date().toISOString(),
      },
    }));
  },

  resetBillingPreferences() {
    updateClinicStore((state) => ({
      ...state,
      billingPreferences: {
        ...DEFAULT_BILLING_PREFERENCES,
        updatedAt: new Date().toISOString(),
      },
    }));
  },

  // ── Phase 09: Medical Certificates, Clinical Documents & Referrals ──
  saveGeneratedDocumentDraft(input: {
    id?: string;
    type: GeneratedDocumentType;
    title: string;
    language: DocumentLanguage;
    patientId: string;
    relatedCaseId?: string;
    relatedVisitId?: string;
    relatedAppointmentId?: string;
    relatedPrescriptionId?: string;
    relatedUploadedDocIds?: string[];
    issueDate: string;
    issueTime: string;
    templateId?: string;
    fields: DocumentFields;
    letterheadSnapshot?: LetterheadConfiguration;
    typographySnapshot?: TypographyConfig;
    paperSize: ExtendedPaperSize;
    orientation: "portrait" | "landscape";
    margins: MarginMm;
    internalNotes?: string;
    reviewedByDoctor?: boolean;
    status?: "Draft" | "In Review";
  }): { ok: true; document: GeneratedDocument } | { ok: false; error: string } {
    let outcome: { ok: true; document: GeneratedDocument } | { ok: false; error: string } = {
      ok: false,
      error: "Unable to save document draft.",
    };
    updateClinicStore((state) => {
      const patient = state.patients.find((p) => p.id === input.patientId);
      if (!patient) {
        outcome = { ok: false, error: "Selected patient was not found." };
        return state;
      }
      const def = getDocumentTypeDef(input.type);
      const nowIso = new Date().toISOString();
      const actor = state.doctor.name;
      const existingList = state.generatedDocuments ?? [];
      const existing = input.id ? existingList.find((d) => d.id === input.id) : undefined;
      if (existing && (existing.status === "Finalized" || existing.status === "Revised" || existing.status === "Cancelled")) {
        outcome = {
          ok: false,
          error: "Finalized or cancelled documents cannot be overwritten as drafts. Use Revise Document instead.",
        };
        return state;
      }

      const sanitizedFields: DocumentFields = { ...input.fields };
      if (sanitizedFields.bodyHtml) {
        sanitizedFields.bodyHtml = sanitizeDocumentHtml(sanitizedFields.bodyHtml);
        sanitizedFields.bodyPlainText = stripHtmlToPlainText(sanitizedFields.bodyHtml);
      }
      if (sanitizedFields.leaveStartDate && sanitizedFields.leaveEndDate) {
        const calc = calculateInclusiveDays(sanitizedFields.leaveStartDate, sanitizedFields.leaveEndDate);
        sanitizedFields.leaveDaysCount = calc.days;
      }

      const meta: DocumentStoreMeta = state.documentMeta ?? {
        phase9MigrationVersion: PHASE9_MIGRATION_VERSION,
        processedFinalizationKeys: [],
        favouriteDocTypes: [],
        recentDocTypes: [],
        favouriteInvestigationNames: [],
      };
      const recentDocTypes = [
        input.type,
        ...meta.recentDocTypes.filter((t) => t !== input.type),
      ].slice(0, 8);

      if (existing) {
        const updated: GeneratedDocument = {
          ...existing,
          title: input.title.trim() || def.title,
          language: input.language,
          status: input.status ?? existing.status,
          patientId: patient.id,
          patientName: patient.name,
          relatedCaseId: input.relatedCaseId,
          relatedVisitId: input.relatedVisitId,
          relatedAppointmentId: input.relatedAppointmentId,
          relatedPrescriptionId: input.relatedPrescriptionId,
          relatedUploadedDocIds: input.relatedUploadedDocIds ?? existing.relatedUploadedDocIds,
          issueDate: input.issueDate,
          issueTime: input.issueTime,
          templateId: input.templateId,
          fields: sanitizedFields,
          letterheadSnapshot: input.letterheadSnapshot ?? existing.letterheadSnapshot,
          typographySnapshot: input.typographySnapshot ?? existing.typographySnapshot,
          paperSize: input.paperSize,
          orientation: input.orientation,
          margins: input.margins,
          internalNotes: input.internalNotes,
          reviewedByDoctor: input.reviewedByDoctor ?? existing.reviewedByDoctor,
          reviewedAt:
            input.reviewedByDoctor && !existing.reviewedByDoctor ? nowIso : existing.reviewedAt,
          isDemoWatermarkRequired: def.isCertificate,
          updatedAt: nowIso,
          activity: [
            {
              id: `dact-${Date.now()}`,
              at: nowIso,
              by: actor,
              action: input.status === "In Review" ? "Submitted for review" : "Draft updated",
            },
            ...existing.activity,
          ].slice(0, 50),
        };
        outcome = { ok: true, document: updated };
        return {
          ...state,
          generatedDocuments: existingList.map((d) => (d.id === existing.id ? updated : d)),
          documentMeta: { ...meta, recentDocTypes },
        };
      }

      const id = nextBillingNumber(
        "GDOC",
        existingList.map((d) => d.id),
        new Date().getFullYear(),
        false,
        5,
      );
      const draftNumber = `DRAFT-${id}`;
      const created: GeneratedDocument = {
        id,
        documentNumber: draftNumber,
        category: def.category,
        type: input.type,
        title: input.title.trim() || def.title,
        status: input.status ?? "Draft",
        language: input.language,
        patientId: patient.id,
        patientName: patient.name,
        relatedCaseId: input.relatedCaseId,
        relatedVisitId: input.relatedVisitId,
        relatedAppointmentId: input.relatedAppointmentId,
        relatedPrescriptionId: input.relatedPrescriptionId,
        relatedUploadedDocIds: input.relatedUploadedDocIds ?? [],
        issueDate: input.issueDate,
        issueTime: input.issueTime,
        doctorName: state.doctor.name,
        doctorDegree: state.doctor.degree,
        templateId: input.templateId,
        fields: sanitizedFields,
        letterheadSnapshot: input.letterheadSnapshot,
        typographySnapshot: input.typographySnapshot,
        paperSize: input.paperSize,
        orientation: input.orientation,
        margins: input.margins,
        reviewedByDoctor: Boolean(input.reviewedByDoctor),
        reviewedAt: input.reviewedByDoctor ? nowIso : undefined,
        version: 1,
        revisions: [],
        internalNotes: input.internalNotes,
        isDemoWatermarkRequired: def.isCertificate,
        activity: [
          {
            id: `dact-${Date.now()}`,
            at: nowIso,
            by: actor,
            action: "Draft created",
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
        printCount: 0,
      };
      outcome = { ok: true, document: created };
      return {
        ...state,
        generatedDocuments: [created, ...existingList],
        documentMeta: { ...meta, recentDocTypes },
        activityLogs: appendActivityLog(
          state,
          "Created document draft",
          "document",
          created.id,
          `${created.title} for ${patient.name}`,
          actor,
        ),
      };
    });
    return outcome;
  },

  finalizeGeneratedDocument(input: {
    id: string;
    idempotencyKey?: string;
    reviewedByDoctor: boolean;
    letterhead?: LetterheadConfiguration;
    typography?: TypographyConfig;
  }): { ok: true; document: GeneratedDocument } | { ok: false; error: string } {
    let outcome: { ok: true; document: GeneratedDocument } | { ok: false; error: string } = {
      ok: false,
      error: "Document not found.",
    };
    updateClinicStore((state) => {
      const list = state.generatedDocuments ?? [];
      const target = list.find((d) => d.id === input.id);
      if (!target) return state;

      const meta: DocumentStoreMeta = state.documentMeta ?? {
        phase9MigrationVersion: PHASE9_MIGRATION_VERSION,
        processedFinalizationKeys: [],
        favouriteDocTypes: [],
        recentDocTypes: [],
        favouriteInvestigationNames: [],
      };
      if (input.idempotencyKey && meta.processedFinalizationKeys.includes(input.idempotencyKey)) {
        outcome = { ok: true, document: target };
        return state;
      }
      if (target.status === "Finalized" || target.status === "Revised") {
        outcome = { ok: true, document: target };
        return state;
      }
      if (target.status === "Cancelled") {
        outcome = { ok: false, error: "Cancelled documents cannot be finalized." };
        return state;
      }

      const validation = validateDocumentForFinalization({
        type: target.type,
        patientId: target.patientId,
        issueDate: target.issueDate,
        fields: target.fields,
        reviewedByDoctor: input.reviewedByDoctor,
      });
      if (!validation.ok) {
        outcome = { ok: false, error: validation.errors[0] };
        return state;
      }

      const patient = state.patients.find((p) => p.id === target.patientId);
      if (!patient) {
        outcome = { ok: false, error: "Patient record not found." };
        return state;
      }

      const def = getDocumentTypeDef(target.type);
      const nowIso = new Date().toISOString();
      const actor = state.doctor.name;
      const docNumber = target.documentNumber.startsWith("DRAFT-")
        ? nextDocumentNumber(
            def.prefix,
            list.map((d) => d.documentNumber),
          )
        : target.documentNumber;

      const letterhead =
        input.letterhead ??
        target.letterheadSnapshot ??
        createDefaultLetterhead({
          doctorName: target.doctorName,
          qualification: target.doctorDegree,
        });
      const typography =
        input.typography ?? target.typographySnapshot ?? { ...TYPOGRAPHY_PRESETS.standard };

      const snapshot: DocumentSnapshot = {
        capturedAt: nowIso,
        capturedBy: actor,
        documentNumber: docNumber,
        title: target.title,
        type: target.type,
        category: target.category,
        language: target.language,
        issueDate: target.issueDate,
        issueTime: target.issueTime,
        patient: {
          patientId: patient.id,
          fullName: patient.name,
          age: patient.age,
          gender: patient.gender,
          bloodGroup: patient.bloodGroup,
          phone: patient.phone,
          city: patient.city,
        },
        doctorName: target.doctorName,
        doctorDegree: target.doctorDegree,
        fields: JSON.parse(JSON.stringify(target.fields)) as DocumentFields,
        letterhead: JSON.parse(JSON.stringify(letterhead)) as LetterheadConfiguration,
        typography: JSON.parse(JSON.stringify(typography)) as TypographyConfig,
        paperSize: target.paperSize,
        orientation: target.orientation,
        margins: { ...target.margins },
        isDemoWatermarkRequired: def.isCertificate,
      };

      const finalized: GeneratedDocument = {
        ...target,
        documentNumber: docNumber,
        status: "Finalized",
        reviewedByDoctor: true,
        reviewedAt: target.reviewedAt ?? nowIso,
        finalizedAt: nowIso,
        finalizedBy: actor,
        idempotencyKey: input.idempotencyKey,
        letterheadSnapshot: snapshot.letterhead,
        typographySnapshot: snapshot.typography,
        currentSnapshot: snapshot,
        isDemoWatermarkRequired: def.isCertificate,
        updatedAt: nowIso,
        activity: [
          {
            id: `dact-${Date.now()}`,
            at: nowIso,
            by: actor,
            action: `Document finalized (${docNumber})`,
          },
          ...target.activity,
        ].slice(0, 50),
      };

      outcome = { ok: true, document: finalized };
      return {
        ...state,
        generatedDocuments: list.map((d) => (d.id === target.id ? finalized : d)),
        documentMeta: {
          ...meta,
          processedFinalizationKeys: input.idempotencyKey
            ? [input.idempotencyKey, ...meta.processedFinalizationKeys].slice(0, 200)
            : meta.processedFinalizationKeys,
        },
        activityLogs: appendActivityLog(
          state,
          "Finalized document",
          "document",
          finalized.id,
          `${docNumber} · ${finalized.title} for ${patient.name}`,
          actor,
        ),
      };
    });
    return outcome;
  },

  reviseGeneratedDocument(input: {
    id: string;
    reason: string;
    title?: string;
    language?: DocumentLanguage;
    fields: DocumentFields;
    internalNotes?: string;
    paperSize?: ExtendedPaperSize;
    orientation?: "portrait" | "landscape";
    margins?: MarginMm;
    reviewedByDoctor: boolean;
  }): { ok: true; document: GeneratedDocument } | { ok: false; error: string } {
    let outcome: { ok: true; document: GeneratedDocument } | { ok: false; error: string } = {
      ok: false,
      error: "Document not found.",
    };
    updateClinicStore((state) => {
      const list = state.generatedDocuments ?? [];
      const target = list.find((d) => d.id === input.id);
      if (!target) return state;
      if (target.status !== "Finalized" && target.status !== "Revised") {
        outcome = { ok: false, error: "Only finalized documents can be revised." };
        return state;
      }
      if (!input.reason.trim()) {
        outcome = { ok: false, error: "Enter a revision reason before saving." };
        return state;
      }
      const nextFields: DocumentFields = { ...input.fields };
      if (nextFields.bodyHtml) {
        nextFields.bodyHtml = sanitizeDocumentHtml(nextFields.bodyHtml);
        nextFields.bodyPlainText = stripHtmlToPlainText(nextFields.bodyHtml);
      }
      if (nextFields.leaveStartDate && nextFields.leaveEndDate) {
        nextFields.leaveDaysCount = calculateInclusiveDays(
          nextFields.leaveStartDate,
          nextFields.leaveEndDate,
        ).days;
      }
      const validation = validateDocumentForFinalization({
        type: target.type,
        patientId: target.patientId,
        issueDate: target.issueDate,
        fields: nextFields,
        reviewedByDoctor: input.reviewedByDoctor,
      });
      if (!validation.ok) {
        outcome = { ok: false, error: validation.errors[0] };
        return state;
      }

      const nowIso = new Date().toISOString();
      const actor = state.doctor.name;
      const priorSnapshot = target.currentSnapshot;
      const nextVersion = target.version + 1;
      const revisions = priorSnapshot
        ? [
            {
              version: target.version,
              revisedAt: nowIso,
              revisedBy: actor,
              reason: input.reason.trim(),
              snapshot: priorSnapshot,
            },
            ...target.revisions,
          ]
        : target.revisions;

      const def = getDocumentTypeDef(target.type);
      const patient = state.patients.find((p) => p.id === target.patientId);
      const newSnapshot: DocumentSnapshot = {
        capturedAt: nowIso,
        capturedBy: actor,
        documentNumber: target.documentNumber,
        title: input.title?.trim() || target.title,
        type: target.type,
        category: target.category,
        language: input.language ?? target.language,
        issueDate: target.issueDate,
        issueTime: target.issueTime,
        patient: priorSnapshot?.patient ?? {
          patientId: target.patientId,
          fullName: patient?.name ?? target.patientName,
          age: patient?.age ?? 0,
          gender: patient?.gender ?? "",
          bloodGroup: patient?.bloodGroup,
          phone: patient?.phone,
          city: patient?.city,
        },
        doctorName: target.doctorName,
        doctorDegree: target.doctorDegree,
        fields: JSON.parse(JSON.stringify(nextFields)) as DocumentFields,
        letterhead:
          target.letterheadSnapshot ??
          createDefaultLetterhead({
            doctorName: target.doctorName,
            qualification: target.doctorDegree,
          }),
        typography: target.typographySnapshot ?? { ...TYPOGRAPHY_PRESETS.standard },
        paperSize: input.paperSize ?? target.paperSize,
        orientation: input.orientation ?? target.orientation,
        margins: input.margins ? { ...input.margins } : { ...target.margins },
        isDemoWatermarkRequired: def.isCertificate,
      };

      const revised: GeneratedDocument = {
        ...target,
        title: newSnapshot.title,
        language: newSnapshot.language,
        status: "Revised",
        fields: nextFields,
        paperSize: newSnapshot.paperSize,
        orientation: newSnapshot.orientation,
        margins: newSnapshot.margins,
        internalNotes: input.internalNotes ?? target.internalNotes,
        reviewedByDoctor: true,
        reviewedAt: nowIso,
        version: nextVersion,
        currentSnapshot: newSnapshot,
        revisions,
        updatedAt: nowIso,
        activity: [
          {
            id: `dact-${Date.now()}`,
            at: nowIso,
            by: actor,
            action: `Revised to v${nextVersion}`,
            details: input.reason.trim(),
          },
          ...target.activity,
        ].slice(0, 50),
      };
      outcome = { ok: true, document: revised };
      return {
        ...state,
        generatedDocuments: list.map((d) => (d.id === target.id ? revised : d)),
        activityLogs: appendActivityLog(
          state,
          "Revised document",
          "document",
          revised.id,
          `${revised.documentNumber} v${nextVersion}: ${input.reason.trim()}`,
          actor,
        ),
      };
    });
    return outcome;
  },

  cancelGeneratedDocument(
    id: string,
    reason: string,
  ): { ok: true } | { ok: false; error: string } {
    let outcome: { ok: true } | { ok: false; error: string } = {
      ok: false,
      error: "Document not found.",
    };
    updateClinicStore((state) => {
      const list = state.generatedDocuments ?? [];
      const target = list.find((d) => d.id === id);
      if (!target) return state;
      if (!reason.trim()) {
        outcome = { ok: false, error: "Provide a cancellation reason." };
        return state;
      }
      const nowIso = new Date().toISOString();
      const actor = state.doctor.name;
      outcome = { ok: true };
      return {
        ...state,
        generatedDocuments: list.map((d) =>
          d.id === id
            ? {
                ...d,
                status: "Cancelled" as GeneratedDocumentStatus,
                cancelledAt: nowIso,
                cancelledBy: actor,
                cancelReason: reason.trim(),
                updatedAt: nowIso,
                activity: [
                  {
                    id: `dact-${Date.now()}`,
                    at: nowIso,
                    by: actor,
                    action: "Document cancelled",
                    details: reason.trim(),
                  },
                  ...d.activity,
                ].slice(0, 50),
              }
            : d,
        ),
        activityLogs: appendActivityLog(
          state,
          "Cancelled document",
          "document",
          id,
          `${target.documentNumber}: ${reason.trim()}`,
          actor,
        ),
      };
    });
    return outcome;
  },

  archiveGeneratedDocument(id: string, archive: boolean) {
    updateClinicStore((state) => {
      const list = state.generatedDocuments ?? [];
      const nowIso = new Date().toISOString();
      const actor = state.doctor.name;
      return {
        ...state,
        generatedDocuments: list.map((d) => {
          if (d.id !== id) return d;
          const nextStatus: GeneratedDocumentStatus = archive
            ? "Archived"
            : d.cancelledAt
              ? "Cancelled"
              : d.currentSnapshot
                ? d.version > 1
                  ? "Revised"
                  : "Finalized"
                : "Draft";
          return {
            ...d,
            status: nextStatus,
            archivedAt: archive ? nowIso : undefined,
            updatedAt: nowIso,
            activity: [
              {
                id: `dact-${Date.now()}`,
                at: nowIso,
                by: actor,
                action: archive ? "Archived document" : "Restored document",
              },
              ...d.activity,
            ].slice(0, 50),
          };
        }),
      };
    });
  },

  recordGeneratedDocumentPrint(id: string, actionLabel: string) {
    updateClinicStore((state) => {
      const list = state.generatedDocuments ?? [];
      const nowIso = new Date().toISOString();
      const actor = state.doctor.name;
      return {
        ...state,
        generatedDocuments: list.map((d) =>
          d.id === id
            ? {
                ...d,
                printCount: (d.printCount ?? 0) + 1,
                lastPrintInitiatedAt: nowIso,
                activity: [
                  {
                    id: `dact-${Date.now()}`,
                    at: nowIso,
                    by: actor,
                    action: actionLabel,
                  },
                  ...d.activity,
                ].slice(0, 50),
              }
            : d,
        ),
      };
    });
  },

  updateInvestigationItemStatus(
    documentId: string,
    itemId: string,
    status: InvestigationStatus,
    linkedUploadedDocId?: string,
  ) {
    updateClinicStore((state) => {
      const list = state.generatedDocuments ?? [];
      const nowIso = new Date().toISOString();
      return {
        ...state,
        generatedDocuments: list.map((d) => {
          if (d.id !== documentId) return d;
          const items = (d.fields.investigationItems ?? []).map((item) =>
            item.id === itemId
              ? {
                  ...item,
                  status,
                  linkedUploadedDocId: linkedUploadedDocId ?? item.linkedUploadedDocId,
                }
              : item,
          );
          return {
            ...d,
            fields: { ...d.fields, investigationItems: items },
            updatedAt: nowIso,
          };
        }),
      };
    });
  },

  toggleFavouriteDocType(type: GeneratedDocumentType) {
    updateClinicStore((state) => {
      const meta: DocumentStoreMeta = state.documentMeta ?? {
        phase9MigrationVersion: PHASE9_MIGRATION_VERSION,
        processedFinalizationKeys: [],
        favouriteDocTypes: [],
        recentDocTypes: [],
        favouriteInvestigationNames: [],
      };
      const exists = meta.favouriteDocTypes.includes(type);
      return {
        ...state,
        documentMeta: {
          ...meta,
          favouriteDocTypes: exists
            ? meta.favouriteDocTypes.filter((t) => t !== type)
            : [...meta.favouriteDocTypes, type],
        },
      };
    });
  },

  toggleFavouriteInvestigation(name: string) {
    updateClinicStore((state) => {
      const meta: DocumentStoreMeta = state.documentMeta ?? {
        phase9MigrationVersion: PHASE9_MIGRATION_VERSION,
        processedFinalizationKeys: [],
        favouriteDocTypes: [],
        recentDocTypes: [],
        favouriteInvestigationNames: [],
      };
      const exists = meta.favouriteInvestigationNames.includes(name);
      return {
        ...state,
        documentMeta: {
          ...meta,
          favouriteInvestigationNames: exists
            ? meta.favouriteInvestigationNames.filter((n) => n !== name)
            : [...meta.favouriteInvestigationNames, name],
        },
      };
    });
  },

  saveDocumentTemplateDef(tpl: Omit<DocumentTemplateDef, "id" | "updatedAt"> & { id?: string }) {
    updateClinicStore((state) => {
      const list = state.documentTemplates ?? [];
      const nowIso = new Date().toISOString();
      if (tpl.id && list.some((t) => t.id === tpl.id)) {
        return {
          ...state,
          documentTemplates: list.map((t) =>
            t.id === tpl.id ? { ...t, ...tpl, id: t.id, updatedAt: nowIso } : t,
          ),
        };
      }
      const created: DocumentTemplateDef = {
        ...tpl,
        id: `dtpl-${Date.now()}`,
        updatedAt: nowIso,
      };
      return {
        ...state,
        documentTemplates: [created, ...list],
      };
    });
  },

  archiveDocumentTemplateDef(id: string, archived: boolean) {
    updateClinicStore((state) => ({
      ...state,
      documentTemplates: (state.documentTemplates ?? []).map((t) =>
        t.id === id ? { ...t, archived, updatedAt: new Date().toISOString() } : t,
      ),
    }));
  },

  saveReferralRecipient(
    entry: Omit<ReferralRecipient, "id"> & { id?: string },
  ): ReferralRecipient {
    let saved: ReferralRecipient = { ...entry, id: entry.id ?? "" };
    updateClinicStore((state) => {
      const list = state.referralRecipients ?? [];
      if (entry.id && list.some((r) => r.id === entry.id)) {
        saved = { ...entry, id: entry.id };
        return {
          ...state,
          referralRecipients: list.map((r) => (r.id === entry.id ? saved : r)),
        };
      }
      const id = nextBillingNumber(
        "REFDIR",
        list.map((r) => r.id),
        new Date().getFullYear(),
        false,
        2,
      );
      saved = { ...entry, id };
      return {
        ...state,
        referralRecipients: [...list, saved],
      };
    });
    return saved;
  },

  deleteReferralRecipient(id: string) {
    updateClinicStore((state) => ({
      ...state,
      referralRecipients: (state.referralRecipients ?? []).filter((r) => r.id !== id),
    }));
  },

  refreshClinicStore,
};
