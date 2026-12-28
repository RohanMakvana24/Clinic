import {
  clinicActions,
  computeClinicStats,
  loadClinicStore,
  resetDemoData,
} from "./admin-store";
import type {
  Appointment,
  CasePaper,
  Expense,
  FollowUp,
  Invoice,
  Medicine,
  Patient,
  Payment,
  Prescription,
  QueueToken,
  StaffMember,
  Supplier,
} from "./admin-types";

/**
 * Replaceable repository layer wrapping the localStorage store.
 * Swap these async methods with fetch('/api/...') when connecting a real backend.
 */
export const clinicService = {
  getStats: async () => computeClinicStats(loadClinicStore()),
  resetDemoData: async () => resetDemoData(),

  patients: {
    list: async () => loadClinicStore().patients,
    get: async (id: string) =>
      loadClinicStore().patients.find((p) => p.id === id) ?? null,
    create: async (
      input: Omit<Patient, "id" | "createdAt" | "totalVisits" | "lastVisit">,
    ) => clinicActions.createPatient(input),
    update: async (id: string, patch: Partial<Omit<Patient, "id">>) =>
      clinicActions.updatePatient(id, patch),
    remove: async (id: string) => clinicActions.deletePatient(id),
  },

  appointments: {
    list: async () => loadClinicStore().appointments,
    create: async (input: Omit<Appointment, "id" | "createdAt">) =>
      clinicActions.createAppointment(input),
    update: async (id: string, patch: Partial<Omit<Appointment, "id">>) =>
      clinicActions.updateAppointment(id, patch),
    remove: async (id: string) => clinicActions.deleteAppointment(id),
  },

  queue: {
    list: async () => loadClinicStore().queueTokens,
    create: async (input: Omit<QueueToken, "id" | "tokenNumber">) =>
      clinicActions.createQueueToken(input),
    update: async (id: string, patch: Partial<Omit<QueueToken, "id">>) =>
      clinicActions.updateQueueToken(id, patch),
    remove: async (id: string) => clinicActions.deleteQueueToken(id),
  },

  casePapers: {
    list: async () => loadClinicStore().casePapers,
    create: async (input: Omit<CasePaper, "id">) =>
      clinicActions.createCasePaper(input),
    update: async (id: string, patch: Partial<Omit<CasePaper, "id">>) =>
      clinicActions.updateCasePaper(id, patch),
    remove: async (id: string) => clinicActions.deleteCasePaper(id),
  },

  prescriptions: {
    list: async () => loadClinicStore().prescriptions,
    create: async (input: Omit<Prescription, "id">) =>
      clinicActions.createPrescription(input),
    update: async (id: string, patch: Partial<Omit<Prescription, "id">>) =>
      clinicActions.updatePrescription(id, patch),
    remove: async (id: string) => clinicActions.deletePrescription(id),
  },

  followUps: {
    list: async () => loadClinicStore().followUps,
    create: async (input: Omit<FollowUp, "id">) =>
      clinicActions.createFollowUp(input),
    update: async (id: string, patch: Partial<Omit<FollowUp, "id">>) =>
      clinicActions.updateFollowUp(id, patch),
    remove: async (id: string) => clinicActions.deleteFollowUp(id),
  },

  invoices: {
    list: async () => loadClinicStore().invoices,
    create: async (
      input: Omit<
        Invoice,
        "id" | "subtotal" | "totalAmount" | "paidAmount" | "balanceDue" | "status"
      >,
    ) => clinicActions.createInvoice(input),
    remove: async (id: string) => clinicActions.deleteInvoice(id),
  },

  payments: {
    list: async () => loadClinicStore().payments,
    create: async (input: Omit<Payment, "id">) =>
      clinicActions.createPayment(input),
    remove: async (id: string) => clinicActions.deletePayment(id),
  },

  medicines: {
    list: async () => loadClinicStore().medicines,
    create: async (input: Omit<Medicine, "id" | "status">) =>
      clinicActions.createMedicine(input),
    update: async (id: string, patch: Partial<Omit<Medicine, "id">>) =>
      clinicActions.updateMedicine(id, patch),
    remove: async (id: string) => clinicActions.deleteMedicine(id),
  },

  suppliers: {
    list: async () => loadClinicStore().suppliers,
    create: async (input: Omit<Supplier, "id">) =>
      clinicActions.createSupplier(input),
    update: async (id: string, patch: Partial<Omit<Supplier, "id">>) =>
      clinicActions.updateSupplier(id, patch),
    remove: async (id: string) => clinicActions.deleteSupplier(id),
  },

  staff: {
    list: async () => loadClinicStore().staff,
    create: async (input: Omit<StaffMember, "id">) =>
      clinicActions.createStaff(input),
    update: async (id: string, patch: Partial<Omit<StaffMember, "id">>) =>
      clinicActions.updateStaff(id, patch),
    remove: async (id: string) => clinicActions.deleteStaff(id),
  },

  expenses: {
    list: async () => loadClinicStore().expenses,
    create: async (input: Omit<Expense, "id">) =>
      clinicActions.createExpense(input),
    update: async (id: string, patch: Partial<Omit<Expense, "id">>) =>
      clinicActions.updateExpense(id, patch),
    remove: async (id: string) => clinicActions.deleteExpense(id),
  },
};
