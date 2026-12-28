import { addDaysISO, formatId } from "./admin-format";
import {
  buildHistoricalAnalyticsRecords,
  buildInitialEmrRecords,
  CLINIC_STORE_VERSION,
  createSeedClinicState,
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

function mergeSampleLabResults(
  existing: PatientDocument[],
  seeded: PatientDocument[],
): PatientDocument[] {
  const byId = new Map(existing.map((d) => [d.id, d]));
  const seededIds = new Set(seeded.map((d) => d.id));
  const merged: PatientDocument[] = [];
  for (const s of seeded) {
    const prev = byId.get(s.id);
    if (!prev) {
      merged.push(s);
    } else {
      merged.push({
        ...s,
        ...prev,
        labName: prev.labName ?? s.labName,
        doctorRemarks: prev.doctorRemarks ?? s.doctorRemarks,
        isSample: prev.blobKey ? false : (prev.isSample ?? true),
        testResults:
          prev.testResults && prev.testResults.length > 0
            ? prev.testResults
            : s.testResults,
        category:
          prev.category === "Lab Report" ||
          prev.category === "Imaging" ||
          prev.category === "Prescription Scan" ||
          prev.category === "Consent"
            ? s.category
            : prev.category,
      });
    }
  }
  // Preserve any user-uploaded documents whose IDs aren't in seeded template
  for (const d of existing) {
    if (!seededIds.has(d.id)) merged.push(d);
  }
  return merged;
}

function emitStoreChange(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(CLINIC_STORE_EVENT));
}

function persistStore(state: ClinicStoreState): void {
  memoryStore = state;
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(state);
    window.localStorage.setItem(CLINIC_STORE_KEY, serialized);
    cachedRaw = serialized;
  } catch {
    // Graceful fallback when localStorage is unavailable or quota exceeded
    cachedRaw = undefined;
  }
  emitStoreChange();
}

export function loadClinicStore(): ClinicStoreState {
  if (typeof window === "undefined") {
    return memoryStore ?? createSeedClinicState();
  }

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(CLINIC_STORE_KEY);
  } catch {
    if (!memoryStore) memoryStore = createSeedClinicState();
    return memoryStore;
  }

  if (raw && raw === cachedRaw && memoryStore) {
    return memoryStore;
  }

  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isValidStore(parsed)) {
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
        const needHistory = legacy.version === 1;
        const historical = needHistory
          ? buildHistoricalAnalyticsRecords(
              legacy.patients,
              legacy.medicines,
              legacy.doctor.name,
            )
          : null;
        const emr = buildInitialEmrRecords(
          legacy.patients,
          legacy.doctor.name,
          legacy.staff?.[2]?.name ?? legacy.doctor.name,
        );
        const existingApptIds = new Set(legacy.appointments.map((a) => a.id));
        const existingInvIds = new Set(legacy.invoices.map((i) => i.id));
        const existingPayIds = new Set(legacy.payments.map((p) => p.id));

        const upgraded: ClinicStoreState = {
          ...legacy,
          version: CLINIC_STORE_VERSION,
          appointments: historical
            ? [
                ...legacy.appointments,
                ...historical.appointments.filter((a) => !existingApptIds.has(a.id)),
              ]
            : legacy.appointments,
          invoices: historical
            ? [
                ...legacy.invoices,
                ...historical.invoices.filter((i) => !existingInvIds.has(i.id)),
              ]
            : legacy.invoices,
          payments: historical
            ? [
                ...legacy.payments,
                ...historical.payments.filter((p) => !existingPayIds.has(p.id)),
              ]
            : legacy.payments,
          vitals: Array.isArray(legacy.vitals) ? legacy.vitals : emr.vitals,
          documents:
            legacy.version < 3 || !Array.isArray(legacy.documents)
              ? emr.documents
              : mergeSampleLabResults(legacy.documents, emr.documents),
          patientNotes: Array.isArray(legacy.patientNotes)
            ? legacy.patientNotes
            : emr.patientNotes,
        };
        persistStore(upgraded);
        return upgraded;
      }
    } catch {
      // Corrupt JSON — safely re-seed below
    }
  }

  const seeded = createSeedClinicState();
  persistStore(seeded);
  return seeded;
}

export function subscribeClinicStore(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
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
    actor: actor ?? state.doctor.name,
    action,
    entityType,
    entityId,
    details,
    createdAt: new Date().toISOString(),
  };
  return [entry, ...state.activityLogs].slice(0, 100);
}

export function updateClinicStore(
  updater: (current: ClinicStoreState) => ClinicStoreState,
): ClinicStoreState {
  const current = loadClinicStore();
  const next = updater(current);
  persistStore(next);
  return next;
}

export function resetDemoData(): ClinicStoreState {
  const fresh = createSeedClinicState();
  persistStore(fresh);
  return fresh;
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
    };
  }

  const totalBilled = state.invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
  const totalCollected = state.payments
    .filter((p) => p.status === "Success")
    .reduce((sum, p) => sum + p.amount, 0);
  const totalOutstanding = state.invoices.reduce((sum, inv) => sum + inv.balanceDue, 0);
  const totalExpenses = state.expenses.reduce((sum, exp) => sum + exp.amount, 0);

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
    activePrescriptionsCount: state.prescriptions.filter((r) => r.status === "Active").length,
    dueFollowUpsCount: state.followUps.filter((f) => f.status === "Due Today").length,
    overdueFollowUpsCount: state.followUps.filter((f) => f.status === "Overdue").length,
    lowStockMedicinesCount: state.medicines.filter((m) => m.status === "Low Stock").length,
    outOfStockMedicinesCount: state.medicines.filter((m) => m.status === "Out of Stock").length,
    totalBilled,
    totalCollected,
    totalOutstanding,
    totalExpenses,
    netCashFlow: totalCollected - totalExpenses,
    unreadNotificationsCount: state.notifications.filter((n) => n.unread).length,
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
      created = {
        ...input,
        id: nextSequenceId(
          "APT",
          state.appointments.map((a) => a.id),
        ),
        createdAt: addDaysISO(new Date(), 0),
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

  updateAppointment(id: string, patch: Partial<Omit<Appointment, "id">>) {
    updateClinicStore((state) => ({
      ...state,
      appointments: state.appointments.map((a) =>
        a.id === id ? { ...a, ...patch } : a,
      ),
      activityLogs: appendActivityLog(
        state,
        "Updated appointment",
        "Appointment",
        id,
        patch.status ? `Status changed to ${patch.status}` : `Updated ${id}`,
      ),
    }));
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

  // Queue
  createQueueToken(input: Omit<QueueToken, "id" | "tokenNumber">) {
    let created!: QueueToken;
    updateClinicStore((state) => {
      // Prevent duplicate active tokens for the same appointment
      if (input.appointmentId) {
        const existing = state.queueTokens.find(
          (t) =>
            t.appointmentId === input.appointmentId &&
            (t.status === "Waiting" || t.status === "In Consultation"),
        );
        if (existing) {
          created = existing;
          return state;
        }
      }
      const nextNum =
        state.queueTokens.reduce((max, t) => Math.max(max, t.tokenNumber), 0) + 1;
      created = {
        ...input,
        id: formatId("Q", nextNum, 3),
        tokenNumber: nextNum,
      };
      return {
        ...state,
        queueTokens: [...state.queueTokens, created],
        activityLogs: appendActivityLog(
          state,
          "Issued queue token",
          "Queue",
          created.id,
          `${created.patientName} assigned Token #${String(created.tokenNumber).padStart(2, "0")}`,
        ),
      };
    });
    return created;
  },

  updateQueueToken(id: string, patch: Partial<Omit<QueueToken, "id">>) {
    updateClinicStore((state) => ({
      ...state,
      queueTokens: state.queueTokens.map((q) => (q.id === id ? { ...q, ...patch } : q)),
    }));
  },

  deleteQueueToken(id: string) {
    updateClinicStore((state) => ({
      ...state,
      queueTokens: state.queueTokens.filter((q) => q.id !== id),
    }));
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
      return { ...state, staff: [...state.staff, created] };
    });
    return created;
  },

  updateStaff(id: string, patch: Partial<Omit<StaffMember, "id">>) {
    updateClinicStore((state) => ({
      ...state,
      staff: state.staff.map((s) => (s.id === id ? { ...s, ...patch } : s)),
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
      return {
        ...state,
        expenses: [created, ...state.expenses],
        activityLogs: appendActivityLog(
          state,
          "Logged expense",
          "Expense",
          created.id,
          `${created.title} — ₹${created.amount}`,
        ),
      };
    });
    return created;
  },

  updateExpense(id: string, patch: Partial<Omit<Expense, "id">>) {
    updateClinicStore((state) => ({
      ...state,
      expenses: state.expenses.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  },

  deleteExpense(id: string) {
    updateClinicStore((state) => ({
      ...state,
      expenses: state.expenses.filter((e) => e.id !== id),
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

  resetDemoData,
  refreshClinicStore,
};
