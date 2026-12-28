import { exportRowsToCSV } from "./admin-analytics";
import { toISODate } from "./admin-format";
import type { ClinicStoreState, Patient } from "./admin-types";

export type EnrichedPatient = Patient & {
  computedVisits: number;
  outstandingBalance: number;
  totalBilled: number;
  totalPaid: number;
  paymentStatus: "Paid" | "Partial" | "Pending" | "No Invoices";
  hasFollowUpDue: boolean;
  isNewThisMonth: boolean;
  isReturning: boolean;
  lastVisitResolved: string;
};

export type PatientSummaryStats = {
  total: number;
  newThisMonth: number;
  returning: number;
  withOutstanding: number;
  archived: number;
  followUpDue: number;
};

export function enrichPatients(
  state: ClinicStoreState,
  now = new Date(),
): EnrichedPatient[] {
  const monthStart = toISODate(new Date(now.getFullYear(), now.getMonth(), 1, 12));
  const todayISO = toISODate(now);

  const visitCounts = new Map<string, number>();
  const latestApptDate = new Map<string, string>();
  for (const appt of state.appointments) {
    if (appt.status === "Cancelled" || appt.status === "No Show") continue;
    visitCounts.set(appt.patientId, (visitCounts.get(appt.patientId) ?? 0) + 1);
    const prev = latestApptDate.get(appt.patientId);
    if (appt.date <= todayISO && (!prev || appt.date > prev)) {
      latestApptDate.set(appt.patientId, appt.date);
    }
  }

  const invTotals = new Map<
    string,
    { billed: number; paid: number; due: number; count: number }
  >();
  for (const inv of state.invoices) {
    const entry = invTotals.get(inv.patientId) ?? {
      billed: 0,
      paid: 0,
      due: 0,
      count: 0,
    };
    entry.billed += inv.totalAmount;
    entry.paid += inv.paidAmount;
    entry.due += inv.balanceDue;
    entry.count += 1;
    invTotals.set(inv.patientId, entry);
  }

  const followUpDueSet = new Set<string>();
  for (const fu of state.followUps) {
    if (fu.status === "Due Today" || fu.status === "Overdue") {
      followUpDueSet.add(fu.patientId);
    }
  }

  return state.patients.map((patient) => {
    const linkedVisits = visitCounts.get(patient.id) ?? 0;
    const computedVisits = Math.max(patient.totalVisits, linkedVisits);
    const inv = invTotals.get(patient.id) ?? {
      billed: 0,
      paid: 0,
      due: 0,
      count: 0,
    };
    const paymentStatus: EnrichedPatient["paymentStatus"] =
      inv.count === 0
        ? "No Invoices"
        : inv.due === 0
          ? "Paid"
          : inv.paid > 0
            ? "Partial"
            : "Pending";

    const latestAppt = latestApptDate.get(patient.id);
    const lastVisitResolved =
      latestAppt && latestAppt > patient.lastVisit
        ? latestAppt
        : patient.lastVisit;

    return {
      ...patient,
      computedVisits,
      outstandingBalance: inv.due,
      totalBilled: inv.billed,
      totalPaid: inv.paid,
      paymentStatus,
      hasFollowUpDue: followUpDueSet.has(patient.id),
      isNewThisMonth: patient.createdAt.slice(0, 10) >= monthStart,
      isReturning: computedVisits > 1 && patient.status !== "Archived",
      lastVisitResolved,
    };
  });
}

export function computePatientSummaryStats(
  rows: EnrichedPatient[],
): PatientSummaryStats {
  const nonArchived = rows.filter((p) => p.status !== "Archived");
  return {
    total: nonArchived.length,
    newThisMonth: nonArchived.filter((p) => p.isNewThisMonth).length,
    returning: nonArchived.filter((p) => p.isReturning).length,
    withOutstanding: nonArchived.filter((p) => p.outstandingBalance > 0).length,
    archived: rows.filter((p) => p.status === "Archived").length,
    followUpDue: nonArchived.filter((p) => p.hasFollowUpDue).length,
  };
}

export function exportPatientsToCSV(
  filename: string,
  rows: EnrichedPatient[],
): void {
  exportRowsToCSV(
    filename,
    [
      "Patient ID",
      "Full Name",
      "Mobile",
      "Email",
      "Age",
      "Gender",
      "Blood Group",
      "Area",
      "City",
      "Allergies",
      "Registered Date",
      "Last Visit",
      "Total Visits",
      "Outstanding Balance (INR)",
      "Payment Status",
      "Status",
    ],
    rows.map((p) => [
      p.id,
      p.name,
      p.phone,
      p.email ?? "",
      p.age,
      p.gender,
      p.bloodGroup,
      p.area,
      p.city,
      p.allergies,
      p.createdAt,
      p.lastVisitResolved,
      p.computedVisits,
      p.outstandingBalance,
      p.paymentStatus,
      p.status,
    ]),
  );
}
