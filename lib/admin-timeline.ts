import { isLabCategory } from "./admin-doc-db";
import { formatDate, formatINR, formatTime } from "./admin-format";
import type { ClinicStoreState, Patient } from "./admin-types";
import type { ProfileTabId } from "@/components/admin/patients/profile/OverviewTab";

export type TimelineCategory =
  | "registration"
  | "appointment"
  | "consultation"
  | "case"
  | "prescription"
  | "vital"
  | "lab"
  | "document"
  | "followup"
  | "billing"
  | "note";

export type TimelineEvent = {
  id: string;
  category: TimelineCategory;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  sortKey: string; // YYYY-MM-DD HH:mm
  title: string;
  summary: string;
  details: Array<{ label: string; value: string }>;
  staff?: string;
  status?: string;
  targetTab?: ProfileTabId;
  documentId?: string;
};

export const TIMELINE_CATEGORY_META: Record<
  TimelineCategory,
  { label: string; bg: string; text: string; border: string }
> = {
  registration: { label: "Registration", bg: "#edf6f2", text: "#046c4b", border: "#cde3d9" },
  appointment: { label: "Appointments", bg: "#eff6ff", text: "#1d4ed8", border: "#bfdbfe" },
  consultation: { label: "Consultations", bg: "#ecfdf5", text: "#0f766e", border: "#99f6e4" },
  case: { label: "Case Papers", bg: "#f5f3ff", text: "#5b21b6", border: "#ddd6fe" },
  prescription: { label: "Prescriptions", bg: "#eef2ff", text: "#3730a3", border: "#c7d2fe" },
  vital: { label: "Vitals", bg: "#fef2f2", text: "#b42318", border: "#fecdca" },
  lab: { label: "Lab Reports", bg: "#ecfeff", text: "#0e7490", border: "#a5f3fc" },
  document: { label: "Documents", bg: "#f4f7f6", text: "#334145", border: "#dce3e1" },
  followup: { label: "Follow-ups", bg: "#fffbeb", text: "#b45309", border: "#fde68a" },
  billing: { label: "Billing", bg: "#f0fdf4", text: "#15803d", border: "#bbf7d0" },
  note: { label: "Doctor Notes", bg: "#faf5ff", text: "#6b21a8", border: "#e9d5ff" },
};

function isoTimestampToDateTime(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return { date: iso.slice(0, 10), time: "09:00" };
  }
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0",
  )}-${String(d.getDate()).padStart(2, "0")}`;
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
  return { date, time };
}

/**
 * Generates a deduplicated chronological medical timeline strictly scoped
 * to a single patientId across all linked clinic collections.
 */
export function buildPatientTimeline(
  patient: Patient,
  state: ClinicStoreState,
): TimelineEvent[] {
  const pid = patient.id;
  const seen = new Set<string>();
  const events: TimelineEvent[] = [];

  const push = (event: Omit<TimelineEvent, "sortKey">) => {
    if (seen.has(event.id)) return;
    seen.add(event.id);
    events.push({
      ...event,
      sortKey: `${event.date}T${event.time || "00:00"}`,
    });
  };

  // 1. Patient Registration
  push({
    id: `reg-${pid}`,
    category: "registration",
    date: patient.createdAt.slice(0, 10),
    time: patient.registrationTime || "09:00",
    title: "Patient Registered",
    summary: `${patient.name} joined Aastha Clinic (${patient.area}, ${patient.city}).`,
    details: [
      { label: "Patient ID", value: patient.id },
      { label: "Blood Group", value: patient.bloodGroup },
      { label: "Referral", value: patient.referralSource || "Walk-in" },
      { label: "Language", value: patient.preferredLanguage || "Gujarati" },
    ],
    staff: patient.assignedDoctor || state.doctor.name,
    status: patient.status,
    targetTab: "overview",
  });

  // 2. Appointments & Consultations
  for (const appt of state.appointments) {
    if (appt.patientId !== pid) continue;
    const isConsultation =
      appt.status === "Completed" || appt.status === "In Consultation";
    push({
      id: isConsultation ? `con-${appt.id}` : `apt-${appt.id}`,
      category: isConsultation ? "consultation" : "appointment",
      date: appt.date,
      time: appt.time,
      title: isConsultation
        ? `Consultation — ${appt.type}`
        : `Appointment — ${appt.type}`,
      summary: appt.reason || `${appt.mode ?? "Walk-in"} visit (${appt.status}).`,
      details: [
        { label: "Reference ID", value: appt.id },
        { label: "Mode", value: appt.mode ?? "Walk-in" },
        { label: "Duration", value: `${appt.durationMins} mins` },
        { label: "Fee", value: formatINR(appt.fee) },
        ...(appt.notes ? [{ label: "Notes", value: appt.notes }] : []),
      ],
      staff: appt.doctorName,
      status: appt.status,
      targetTab: "appointments",
    });
  }

  // 3. Case Papers (enriched with Phase 06 follow-up visits & amendments)
  for (const c of state.casePapers) {
    if (c.patientId !== pid) continue;
    push({
      id: `case-${c.id}`,
      category: "case",
      date: c.date,
      time: "11:00",
      title: `Case Paper — ${c.diagnosis}`,
      summary: c.chiefComplaint,
      details: [
        { label: "Case ID", value: c.id },
        { label: "Duration", value: c.duration },
        { label: "Observations", value: c.observations },
        { label: "Treatment Plan", value: c.remedyPlan },
      ],
      staff: state.doctor.name,
      status: c.status,
      targetTab: "cases",
    });
  }

  // 3b. Phase 06 Follow-up Consultation Visits (avoid duplicating initial visit)
  for (const v of state.consultationVisits ?? []) {
    if (v.patientId !== pid || v.visitNumber <= 1) continue;
    const primaryComplaint = v.chiefComplaints.map((cc) => cc.complaint).filter(Boolean).join(", ");
    push({
      id: `visit-${v.id}`,
      category: "followup",
      date: v.date,
      time: v.time || "11:15",
      title: `Follow-up Visit #${v.visitNumber} — ${v.caseNumber}`,
      summary: primaryComplaint || v.clinicalAssessment.provisionalDiagnosis || `${v.mode} follow-up visit.`,
      details: [
        { label: "Visit ID", value: v.id },
        { label: "Mode", value: v.mode },
        ...(v.clinicalAssessment.provisionalDiagnosis
          ? [{ label: "Assessment", value: v.clinicalAssessment.provisionalDiagnosis }]
          : []),
      ],
      staff: v.assignedDoctor,
      status: v.status,
      targetTab: "cases",
    });
  }

  // 3c. Phase 06 Case Amendment Revisions
  for (const rev of state.caseRevisions ?? []) {
    const parent = (state.clinicalCases ?? []).find((c) => c.id === rev.caseId);
    if (!parent || parent.patientId !== pid) continue;
    const { date, time } = isoTimestampToDateTime(rev.createdAt);
    push({
      id: `rev-${rev.id}`,
      category: "case",
      date,
      time,
      title: `Case Amendment — ${parent.caseNumber} (Visit #${rev.visitNumber})`,
      summary: `Reason: ${rev.reason}`,
      details: rev.changes.map((ch) => ({
        label: ch.field,
        value: `${ch.previousValue || "—"} → ${ch.updatedValue || "—"}`,
      })),
      staff: rev.changedBy,
      status: "Amended",
      targetTab: "cases",
    });
  }

  // 4. Prescriptions (enriched with Phase 07 revisions without duplicating IDs)
  const digitalById = new Map(
    (state.digitalPrescriptions ?? []).map((drx) => [drx.id, drx]),
  );
  for (const rx of state.prescriptions) {
    if (rx.patientId !== pid) continue;
    const drx = digitalById.get(rx.id);
    push({
      id: `rx-${rx.id}`,
      category: "prescription",
      date: drx?.date ?? rx.date,
      time: drx?.time ?? "11:30",
      title: `Prescription ${drx?.prescriptionNumber ?? rx.id}`,
      summary: `${drx ? drx.items.length : rx.items.length} medicine${(drx ? drx.items.length : rx.items.length) === 1 ? "" : "s"} · ${drx?.printLanguage ?? "English"}.`,
      details: [
        { label: "Case ID", value: drx?.caseNumber ?? rx.caseId },
        {
          label: "Medicines",
          value: (drx?.items ?? rx.items)
            .map((i) =>
              `${i.medicineName} ${
                "strengthOrPotency" in i
                  ? i.strengthOrPotency || ""
                  : "potency" in i
                    ? i.potency
                    : ""
              }`.trim(),
            )
            .join(", "),
        },
        ...(rx.instructions ? [{ label: "Instructions", value: rx.instructions }] : []),
        ...(drx?.followUpPlan.date || rx.nextReviewDate
          ? [{ label: "Next Review", value: formatDate((drx?.followUpPlan.date || rx.nextReviewDate)!) }]
          : []),
      ],
      staff: drx?.assignedDoctor ?? state.doctor.name,
      status: drx?.status ?? rx.status,
      targetTab: "prescriptions",
    });
  }
  for (const rev of state.prescriptionRevisions ?? []) {
    const parent = digitalById.get(rev.prescriptionId);
    if (!parent || parent.patientId !== pid) continue;
    const { date, time } = isoTimestampToDateTime(rev.createdAt);
    push({
      id: `rxrev-${rev.id}`,
      category: "prescription",
      date,
      time,
      title: `Prescription Revised — ${rev.prescriptionNumber} (v${rev.revisionNumber + 1})`,
      summary: `Reason: ${rev.reason}`,
      details: [{ label: "Changes", value: rev.updatedSummary }],
      staff: rev.changedBy,
      status: "Revised",
      targetTab: "prescriptions",
    });
  }

  // 5. Vitals
  for (const v of state.vitals ?? []) {
    if (v.patientId !== pid) continue;
    const parts: string[] = [];
    if (v.bpSystolic && v.bpDiastolic) parts.push(`BP ${v.bpSystolic}/${v.bpDiastolic}`);
    if (v.pulse) parts.push(`Pulse ${v.pulse} bpm`);
    if (v.temperatureF) parts.push(`Temp ${v.temperatureF}°F`);
    if (v.spo2) parts.push(`SpO2 ${v.spo2}%`);
    if (v.weightKg) parts.push(`Wt ${v.weightKg} kg`);
    push({
      id: `vit-${v.id}`,
      category: "vital",
      date: v.date,
      time: v.time,
      title: "Vitals Recorded",
      summary: parts.length > 0 ? parts.join(" · ") : "Measurement recorded.",
      details: [
        { label: "Record ID", value: v.id },
        ...(v.bmi ? [{ label: "BMI", value: `${v.bmi} kg/m²` }] : []),
        ...(v.bloodSugar
          ? [
              {
                label: "Blood Sugar",
                value: `${v.bloodSugar} mg/dL${v.bloodSugarType ? ` (${v.bloodSugarType})` : ""}`,
              },
            ]
          : []),
        ...(v.notes ? [{ label: "Notes", value: v.notes }] : []),
      ],
      staff: v.recordedBy,
      targetTab: "vitals",
    });
  }

  // 6. Lab Reports & Medical Documents
  for (const doc of state.documents ?? []) {
    if (doc.patientId !== pid) continue;
    const isLab = isLabCategory(doc.category);
    push({
      id: `doc-${doc.id}`,
      category: isLab ? "lab" : "document",
      date: doc.date,
      time: doc.uploadedAt ? isoTimestampToDateTime(doc.uploadedAt).time : "12:00",
      title: isLab ? `Lab Report — ${doc.name}` : `Document — ${doc.name}`,
      summary: `${doc.category} · ${doc.fileType} · ${doc.sizeLabel}${doc.labName ? ` · ${doc.labName}` : ""}`,
      details: [
        { label: "Document ID", value: doc.id },
        { label: "Category", value: doc.category },
        ...(doc.labName ? [{ label: "Laboratory", value: doc.labName }] : []),
        ...(doc.relatedCaseId
          ? [{ label: "Related Case", value: doc.relatedCaseId }]
          : []),
        ...(doc.testResults && doc.testResults.length > 0
          ? [
              {
                label: "Entered Results",
                value: doc.testResults
                  .map((r) => `${r.testName}: ${r.value} ${r.unit}`)
                  .join(", "),
              },
            ]
          : []),
        ...(doc.notes ? [{ label: "Notes", value: doc.notes }] : []),
      ],
      staff: doc.uploadedBy,
      targetTab: isLab ? "labs" : "documents",
      documentId: doc.id,
    });
  }

  // 7. Follow-ups
  for (const fu of state.followUps) {
    if (fu.patientId !== pid) continue;
    push({
      id: `fu-${fu.id}`,
      category: "followup",
      date: fu.dueDate,
      time: "10:00",
      title: `Follow-up — ${fu.purpose}`,
      summary: `Status: ${fu.status} · Case ${fu.caseId}`,
      details: [
        { label: "Follow-up ID", value: fu.id },
        { label: "Due Date", value: formatDate(fu.dueDate) },
        { label: "Case Reference", value: fu.caseId },
        ...(fu.notes ? [{ label: "Notes", value: fu.notes }] : []),
      ],
      staff: state.doctor.name,
      status: fu.status,
      targetTab: "followups",
    });
  }

  // 8. Invoices & Payments
  for (const inv of state.invoices) {
    if (inv.patientId !== pid) continue;
    push({
      id: `inv-${inv.id}`,
      category: "billing",
      date: inv.date,
      time: "13:00",
      title: `Invoice ${inv.id} (${formatINR(inv.totalAmount)})`,
      summary: `Status: ${inv.status} · Paid ${formatINR(inv.paidAmount)} · Due ${formatINR(inv.balanceDue)}`,
      details: [
        { label: "Items", value: inv.lineItems.map((l) => l.description).join(", ") },
        { label: "Subtotal", value: formatINR(inv.subtotal) },
        ...(inv.discount > 0
          ? [{ label: "Discount", value: formatINR(inv.discount) }]
          : []),
        { label: "Balance Due", value: formatINR(inv.balanceDue) },
      ],
      status: inv.status,
      targetTab: "billing",
    });
  }

  for (const pay of state.payments) {
    if (pay.patientId !== pid) continue;
    push({
      id: `pay-${pay.id}`,
      category: "billing",
      date: pay.date,
      time: "13:15",
      title: `Payment Received — ${formatINR(pay.amount)}`,
      summary: `${pay.method} payment for ${pay.invoiceId} (Ref: ${pay.reference})`,
      details: [
        { label: "Payment ID", value: pay.id },
        { label: "Invoice", value: pay.invoiceId },
        { label: "Method", value: pay.method },
        { label: "Reference", value: pay.reference },
      ],
      status: pay.status,
      targetTab: "billing",
    });
  }

  // 8b. Phase 08 Credit Adjustments & Refunds
  const patientInvIds = new Set(
    (state.billingInvoices ?? [])
      .filter((i) => i.patientId === pid)
      .map((i) => i.id),
  );
  for (const adj of state.billingAdjustments ?? []) {
    if (!patientInvIds.has(adj.invoiceId)) continue;
    const { date, time } = isoTimestampToDateTime(adj.createdAt);
    push({
      id: `adj-${adj.id}`,
      category: "billing",
      date,
      time,
      title: `Credit Adjustment ${adj.id} (-${formatINR(Math.round(adj.adjustmentAmountPaise / 100))})`,
      summary: `Invoice ${adj.invoiceNumber} · ${adj.reason}`,
      details: [{ label: "Adjustment ID", value: adj.id }],
      staff: adj.createdBy,
      status: "Adjusted",
      targetTab: "billing",
    });
  }
  for (const ref of state.billingRefunds ?? []) {
    if (ref.patientId !== pid || ref.status !== "Completed") continue;
    push({
      id: `ref-${ref.id}`,
      category: "billing",
      date: ref.date,
      time: ref.time || "14:00",
      title: `Refund Issued — ${formatINR(Math.round(ref.refundAmountPaise / 100))}`,
      summary: `${ref.refundMethod} refund for ${ref.receiptNumber} (${ref.reason})`,
      details: [
        { label: "Refund ID", value: ref.id },
        { label: "Invoice", value: ref.invoiceNumber },
      ],
      staff: ref.approvedBy,
      status: "Refunded",
      targetTab: "billing",
    });
  }

  // 8c. Phase 09 Generated Certificates & Clinical Documents (metadata only — no body/internalNotes)
  for (const gdoc of state.generatedDocuments ?? []) {
    if (gdoc.patientId !== pid || gdoc.status === "Archived") continue;
    push({
      id: `gdoc-${gdoc.id}`,
      category: "document",
      date: gdoc.issueDate,
      time: gdoc.issueTime || "10:00",
      title: `${gdoc.title} (${gdoc.documentNumber})`,
      summary: `Status: ${gdoc.status} · Language: ${gdoc.language.toUpperCase()} · v${gdoc.version}`,
      details: [
        { label: "Document No.", value: gdoc.documentNumber },
        { label: "Version", value: `v${gdoc.version}` },
        { label: "Paper", value: `${gdoc.paperSize} (${gdoc.orientation})` },
      ],
      staff: gdoc.doctorName,
      status: gdoc.status,
      targetTab: "documents",
    });
  }

  // 9. Doctor Notes
  for (const note of state.patientNotes ?? []) {
    if (note.patientId !== pid) continue;
    const { date, time } = isoTimestampToDateTime(note.createdAt);
    push({
      id: `note-${note.id}`,
      category: "note",
      date,
      time,
      title: `Doctor Note (${note.category})`,
      summary: note.content,
      details: [
        { label: "Note ID", value: note.id },
        { label: "Category", value: note.category },
        { label: "Recorded", value: `${formatDate(date)} at ${formatTime(time)}` },
      ],
      staff: note.author,
      targetTab: "notes",
    });
  }

  return events;
}

export function groupTimelineByMonthAndDate(events: TimelineEvent[]): Array<{
  monthKey: string;
  monthLabel: string;
  days: Array<{ date: string; dateLabel: string; items: TimelineEvent[] }>;
}> {
  const monthFmt = new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
  });

  const months = new Map<
    string,
    {
      monthKey: string;
      monthLabel: string;
      dayMap: Map<string, TimelineEvent[]>;
    }
  >();

  for (const ev of events) {
    const monthKey = ev.date.slice(0, 7);
    let mGroup = months.get(monthKey);
    if (!mGroup) {
      const parsed = new Date(`${monthKey}-01T12:00:00`);
      mGroup = {
        monthKey,
        monthLabel: Number.isNaN(parsed.getTime())
          ? monthKey
          : monthFmt.format(parsed),
        dayMap: new Map(),
      };
      months.set(monthKey, mGroup);
    }
    const dayItems = mGroup.dayMap.get(ev.date) ?? [];
    dayItems.push(ev);
    mGroup.dayMap.set(ev.date, dayItems);
  }

  return Array.from(months.values()).map((m) => ({
    monthKey: m.monthKey,
    monthLabel: m.monthLabel,
    days: Array.from(m.dayMap.entries()).map(([date, items]) => ({
      date,
      dateLabel: formatDate(date),
      items,
    })),
  }));
}
