import type {
  DigitalPrescription,
  DurationUnit,
  FollowUpWorkflowStatus,
  InstructionLanguage,
  MedicineCategory,
  PotencyScale,
  RxAdvice,
  RxCategory,
  RxFollowUpPlan,
  RxLineItem,
  StructuredTiming,
  TimingRelation,
} from "./admin-rx-types";
import type { FollowUp, Prescription } from "./admin-types";
import { addDaysISO } from "./admin-format";

export const RX_CATEGORIES: RxCategory[] = [
  "General OPD",
  "Homeopathy",
  "Follow-up",
  "Custom",
];

export const MEDICINE_CATEGORIES: MedicineCategory[] = [
  "Homeopathy",
  "Biochemic",
  "Mother Tincture",
  "General OPD",
  "Topical",
  "Supportive",
  "Other",
];

export const FORMULATION_OPTIONS: string[] = [
  "Tablet",
  "Capsule",
  "Syrup",
  "Drops",
  "Liquid",
  "Globules",
  "Dilution",
  "Biochemic",
  "Mother Tincture",
  "Powder",
  "Ointment",
  "Cream",
  "Gel",
  "Spray",
  "Other",
];

export const DOSAGE_UNIT_OPTIONS: string[] = [
  "Tablet",
  "Capsule",
  "Drop",
  "mL",
  "mg",
  "g",
  "Globule",
  "Sachet",
  "Application",
  "Custom",
];

export const POTENCY_SCALES: PotencyScale[] = [
  "X",
  "C",
  "CH",
  "M",
  "LM",
  "Q",
  "Mother tincture",
  "Custom",
];

export const TIMING_RELATIONS: TimingRelation[] = [
  "",
  "Before food",
  "After food",
  "With food",
  "Empty stomach",
  "Bedtime",
  "As directed",
  "Custom",
];

export const DURATION_UNITS: DurationUnit[] = [
  "Days",
  "Weeks",
  "Months",
  "Custom",
];

export const INSTRUCTION_LANGUAGES: InstructionLanguage[] = [
  "English",
  "Gujarati",
  "Hindi",
];

/**
 * UI-only multilingual labels for structured timing slots and relations.
 * Never auto-translates clinical instructions or alters doses/quantities.
 */
export const MULTILINGUAL_LABELS: Record<
  InstructionLanguage,
  {
    morning: string;
    afternoon: string;
    evening: string;
    night: string;
    beforeFood: string;
    afterFood: string;
    withFood: string;
    emptyStomach: string;
    bedtime: string;
    asDirected: string;
    rxHeading: string;
    adviceHeading: string;
    followUpHeading: string;
    investigationsHeading: string;
    days: string;
    weeks: string;
    months: string;
    signature: string;
  }
> = {
  English: {
    morning: "Morning",
    afternoon: "Afternoon",
    evening: "Evening",
    night: "Night",
    beforeFood: "Before food",
    afterFood: "After food",
    withFood: "With food",
    emptyStomach: "Empty stomach",
    bedtime: "Bedtime",
    asDirected: "As directed",
    rxHeading: "Prescription (Rx)",
    adviceHeading: "Patient Advice & Instructions",
    followUpHeading: "Follow-up Date",
    investigationsHeading: "Advised Investigations",
    days: "Days",
    weeks: "Weeks",
    months: "Months",
    signature: "Doctor's Signature",
  },
  Gujarati: {
    morning: "સવારે",
    afternoon: "બપોરે",
    evening: "સાંજે",
    night: "રાત્રે",
    beforeFood: "જમતા પહેલાં",
    afterFood: "જમ્યા પછી",
    withFood: "જમતી વખતે",
    emptyStomach: "ખાલી પેટે",
    bedtime: "સૂતી વખતે",
    asDirected: "ડૉક્ટરની સૂચના મુજબ",
    rxHeading: "પ્રિસ્ક્રિપ્શન (Rx)",
    adviceHeading: "સલાહ અને સૂચનાઓ",
    followUpHeading: "ફરી બતાવવાની તારીખ",
    investigationsHeading: "સૂચવેલ તપાસ",
    days: "દિવસ",
    weeks: "અઠવાડિયા",
    months: "મહિના",
    signature: "ડૉક્ટરની સહી",
  },
  Hindi: {
    morning: "सुबह",
    afternoon: "दोपहर",
    evening: "शाम",
    night: "रात",
    beforeFood: "खाने से पहले",
    afterFood: "खाने के बाद",
    withFood: "खाने के साथ",
    emptyStomach: "खाली पेट",
    bedtime: "सोते समय",
    asDirected: "डॉक्टर के निर्देशानुसार",
    rxHeading: "प्रिस्क्रिप्शन (Rx)",
    adviceHeading: "सलाह और निर्देश",
    followUpHeading: "अगली जाँच की तारीख",
    investigationsHeading: "सलाह दी गई जाँचें",
    days: "दिन",
    weeks: "सप्ताह",
    months: "महीने",
    signature: "डॉक्टर के हस्ताक्षर",
  },
};

export function translateRelationLabel(
  relation: TimingRelation | undefined,
  lang: InstructionLanguage,
): string {
  if (!relation || relation === "Custom") return "";
  const l = MULTILINGUAL_LABELS[lang];
  switch (relation) {
    case "Before food":
      return l.beforeFood;
    case "After food":
      return l.afterFood;
    case "With food":
      return l.withFood;
    case "Empty stomach":
      return l.emptyStomach;
    case "Bedtime":
      return l.bedtime;
    case "As directed":
      return l.asDirected;
  }
}

export function translateDurationUnit(
  unit: DurationUnit,
  lang: InstructionLanguage,
): string {
  const l = MULTILINGUAL_LABELS[lang];
  if (unit === "Days") return l.days;
  if (unit === "Weeks") return l.weeks;
  if (unit === "Months") return l.months;
  return "";
}

export function formatRxNumber(existingNumbers: string[], year = 2026): string {
  const prefix = `RX-${year}-`;
  let max = 0;
  for (const num of existingNumbers) {
    if (num.startsWith(prefix)) {
      const n = Number(num.slice(prefix.length));
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return `${prefix}${String(max + 1).padStart(5, "0")}`;
}

export function createEmptyRxItem(
  overrides?: Partial<RxLineItem>,
): RxLineItem {
  return {
    id: `rxi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    medicineName: "",
    category: "Homeopathy",
    formulation: "Globules",
    strengthOrPotency: "",
    isHomeopathyMode: false,
    dosageAmount: "",
    dosageUnit: "Globule",
    timingMode: "structured",
    structuredTiming: {},
    frequency: "",
    timingRelation: "",
    customInstructions: "",
    durationValue: "",
    durationUnit: "Days",
    quantity: "",
    quantityUnit: "",
    route: "Oral",
    instructionLanguage: "English",
    remarks: "",
    ...overrides,
  };
}

export function createEmptyRxAdvice(): RxAdvice {
  return {
    general: "",
    dietary: "",
    lifestyle: "",
    precautions: "",
    activity: "",
    additional: "",
    followUpAdvice: "",
    includeInPrint: true,
  };
}

export function createEmptyRxFollowUp(): RxFollowUpPlan {
  return {
    mode: "none",
    bookAppointment: false,
  };
}

export function createEmptyDigitalRx(params: {
  id: string;
  prescriptionNumber: string;
  patientId: string;
  patientName: string;
  assignedDoctor: string;
  date: string;
  time: string;
  nowIso: string;
  caseId?: string;
  caseNumber?: string;
  visitId?: string;
  visitNumber?: number;
  appointmentId?: string;
  queueTokenId?: string;
  sourcePrescriptionId?: string;
  category?: RxCategory;
  printLanguage?: InstructionLanguage;
  isFirstVisit?: boolean;
}): DigitalPrescription {
  return {
    id: params.id,
    prescriptionNumber: params.prescriptionNumber,
    patientId: params.patientId,
    patientName: params.patientName,
    caseId: params.caseId,
    caseNumber: params.caseNumber,
    visitId: params.visitId,
    visitNumber: params.visitNumber,
    appointmentId: params.appointmentId,
    queueTokenId: params.queueTokenId,
    sourcePrescriptionId: params.sourcePrescriptionId,
    assignedDoctor: params.assignedDoctor,
    date: params.date,
    time: params.time,
    category: params.category ?? "Homeopathy",
    printLanguage: params.printLanguage ?? "English",
    isFirstVisit: params.isFirstVisit,
    status: "Draft",
    revision: 1,
    items: [createEmptyRxItem({ instructionLanguage: params.printLanguage ?? "English" })],
    advice: createEmptyRxAdvice(),
    investigations: [],
    referral: { includeInPrint: false },
    followUpPlan: createEmptyRxFollowUp(),
    createdAt: params.nowIso,
    updatedAt: params.nowIso,
  };
}

export function formatStructuredTiming(
  timing: StructuredTiming,
  lang: InstructionLanguage,
): string {
  const labels = MULTILINGUAL_LABELS[lang];
  const parts: string[] = [];
  if (timing.morning?.trim()) parts.push(`${labels.morning}: ${timing.morning.trim()}`);
  if (timing.afternoon?.trim()) parts.push(`${labels.afternoon}: ${timing.afternoon.trim()}`);
  if (timing.evening?.trim()) parts.push(`${labels.evening}: ${timing.evening.trim()}`);
  if (timing.night?.trim()) parts.push(`${labels.night}: ${timing.night.trim()}`);
  return parts.join(" · ");
}

export function hasStructuredTimingValues(timing: StructuredTiming): boolean {
  return Boolean(
    timing.morning?.trim() ||
      timing.afternoon?.trim() ||
      timing.evening?.trim() ||
      timing.night?.trim(),
  );
}

export function hasTimingConflict(item: RxLineItem): boolean {
  return (
    hasStructuredTimingValues(item.structuredTiming) &&
    Boolean(item.customInstructions?.trim()) &&
    !item.timingReviewed
  );
}

export function formatItemInstructionsSummary(item: RxLineItem): string {
  const lang = item.instructionLanguage || "English";
  const parts: string[] = [];
  const struct = formatStructuredTiming(item.structuredTiming, lang);
  if (struct) parts.push(struct);
  if (item.frequency?.trim()) parts.push(item.frequency.trim());
  const rel = translateRelationLabel(item.timingRelation, lang);
  if (rel) parts.push(rel);
  if (item.customInstructions?.trim()) parts.push(item.customInstructions.trim());
  if (item.repetitionInstructions?.trim()) parts.push(item.repetitionInstructions.trim());
  return parts.join(" | ") || "—";
}

export function formatItemDuration(item: RxLineItem): string {
  if (!item.durationValue?.trim()) return "—";
  if (item.durationUnit === "Custom") return item.durationValue.trim();
  const unitLabel = translateDurationUnit(item.durationUnit, item.instructionLanguage);
  return `${item.durationValue.trim()} ${unitLabel || item.durationUnit}`;
}

export function validateRxForFinalization(rx: DigitalPrescription): {
  blockingErrors: string[];
  reviewWarnings: string[];
  duplicateNames: string[];
} {
  const blockingErrors: string[] = [];
  const reviewWarnings: string[] = [];
  const seenNames = new Map<string, number>();
  const duplicateNames: string[] = [];

  if (rx.items.length === 0) {
    blockingErrors.push("Add at least one medicine entry before finalizing.");
  }

  rx.items.forEach((item, idx) => {
    const rowLabel = `Row #${idx + 1}`;
    const name = item.medicineName.trim();
    if (!name) {
      blockingErrors.push(`${rowLabel}: Medicine name is empty.`);
    } else {
      const key = name.toLowerCase();
      seenNames.set(key, (seenNames.get(key) ?? 0) + 1);
      if (seenNames.get(key) === 2) {
        duplicateNames.push(name);
      }
    }

    if (item.quantity?.trim()) {
      const q = Number(item.quantity);
      if (!Number.isFinite(q) || q < 0) {
        blockingErrors.push(`${rowLabel}: Quantity must be a valid non-negative number.`);
      }
    }

    if (item.durationValue?.trim() && item.durationUnit !== "Custom") {
      const d = Number(item.durationValue);
      if (!Number.isFinite(d) || d <= 0) {
        blockingErrors.push(`${rowLabel}: Duration value must be a positive number.`);
      }
    }

    if (
      name &&
      !hasStructuredTimingValues(item.structuredTiming) &&
      !item.customInstructions?.trim() &&
      !item.frequency?.trim()
    ) {
      reviewWarnings.push(`${rowLabel} (${name}): No dosage timing or instructions recorded.`);
    }

    if (hasTimingConflict(item)) {
      reviewWarnings.push(
        `${rowLabel} (${name || "Unnamed"}): Both structured timing and custom instructions are filled — please review for consistency.`,
      );
    }
  });

  if (duplicateNames.length > 0) {
    reviewWarnings.push(
      `Duplicate medicine entries flagged for manual review: ${duplicateNames.join(", ")}.`,
    );
  }

  return { blockingErrors, reviewWarnings, duplicateNames };
}

export type RxComparisonRow = {
  medicineName: string;
  status: "Added" | "Removed" | "Changed" | "Unchanged";
  previous?: RxLineItem;
  current?: RxLineItem;
  changedFields: string[];
};

export function comparePrescriptions(
  previous: DigitalPrescription,
  current: DigitalPrescription,
): RxComparisonRow[] {
  const prevByKey = new Map<string, RxLineItem>();
  for (const item of previous.items) {
    const k = item.medicineName.trim().toLowerCase();
    if (k && !prevByKey.has(k)) prevByKey.set(k, item);
  }
  const currByKey = new Map<string, RxLineItem>();
  for (const item of current.items) {
    const k = item.medicineName.trim().toLowerCase();
    if (k && !currByKey.has(k)) currByKey.set(k, item);
  }

  const allKeys = new Set([...prevByKey.keys(), ...currByKey.keys()]);
  const rows: RxComparisonRow[] = [];

  for (const key of allKeys) {
    const prev = prevByKey.get(key);
    const curr = currByKey.get(key);
    if (!prev && curr) {
      rows.push({
        medicineName: curr.medicineName,
        status: "Added",
        current: curr,
        changedFields: [],
      });
      continue;
    }
    if (prev && !curr) {
      rows.push({
        medicineName: prev.medicineName,
        status: "Removed",
        previous: prev,
        changedFields: [],
      });
      continue;
    }
    if (prev && curr) {
      const changedFields: string[] = [];
      if ((prev.formulation || "") !== (curr.formulation || "")) changedFields.push("Formulation");
      if ((prev.strengthOrPotency || "") !== (curr.strengthOrPotency || ""))
        changedFields.push("Strength / Potency");
      if ((prev.dosageAmount || "") !== (curr.dosageAmount || "") || (prev.dosageUnit || "") !== (curr.dosageUnit || ""))
        changedFields.push("Dosage");
      if (formatItemInstructionsSummary(prev) !== formatItemInstructionsSummary(curr))
        changedFields.push("Timing / Instructions");
      if (formatItemDuration(prev) !== formatItemDuration(curr))
        changedFields.push("Duration");

      rows.push({
        medicineName: curr.medicineName,
        status: changedFields.length > 0 ? "Changed" : "Unchanged",
        previous: prev,
        current: curr,
        changedFields,
      });
    }
  }

  return rows;
}

export function buildLegacyPrescriptionSummary(
  rx: DigitalPrescription,
): Prescription {
  const legacyStatus: Prescription["status"] =
    rx.status === "Finalized" || rx.status === "Revised"
      ? "Active"
      : rx.status === "Cancelled" || rx.status === "Archived"
        ? "Completed"
        : "Active";

  return {
    id: rx.id,
    caseId: rx.caseId || "GENERAL",
    patientId: rx.patientId,
    patientName: rx.patientName,
    date: rx.date,
    items: rx.items
      .filter((i) => i.medicineName.trim().length > 0)
      .map((i) => ({
        medicineId: i.medicineId || "CUSTOM",
        medicineName: i.medicineName,
        potency: i.strengthOrPotency || i.formulation || "",
        dosage: formatItemInstructionsSummary(i),
        durationDays:
          i.durationUnit === "Weeks"
            ? (Number(i.durationValue) || 0) * 7
            : i.durationUnit === "Months"
              ? (Number(i.durationValue) || 0) * 30
              : Number(i.durationValue) || 0,
      })),
    instructions: [
      rx.advice.general,
      rx.advice.dietary,
      rx.advice.lifestyle,
      rx.advice.precautions,
    ]
      .filter((s) => Boolean(s?.trim()))
      .join(" "),
    nextReviewDate: rx.followUpPlan.date,
    status: legacyStatus,
  };
}

export function calculateFollowUpDate(
  mode: "days" | "weeks" | "months",
  value: number,
  baseDateISO: string,
): string {
  const safeVal = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
  const base = new Date(`${baseDateISO}T12:00:00`);
  if (Number.isNaN(base.getTime())) return baseDateISO;
  if (mode === "days") return addDaysISO(base, safeVal);
  if (mode === "weeks") return addDaysISO(base, safeVal * 7);
  const d = new Date(base);
  d.setMonth(d.getMonth() + safeVal);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getFollowUpWorkflowStatus(fu: FollowUp): FollowUpWorkflowStatus {
  if (fu.workflowStatus) return fu.workflowStatus;
  if (fu.status === "Completed") return "Completed";
  if (fu.status === "Cancelled") return "Cancelled";
  if (fu.appointmentId) return "Appointment Booked";
  return "Scheduled";
}

export type FollowUpTimeBadge = "Due Today" | "Tomorrow" | "Overdue" | "Upcoming" | null;

export function getFollowUpTimeBadge(
  fu: FollowUp,
  todayISO: string,
): FollowUpTimeBadge {
  const wf = getFollowUpWorkflowStatus(fu);
  if (wf === "Completed" || wf === "Cancelled" || wf === "Missed") return null;
  if (!todayISO || !fu.dueDate) return null;
  if (fu.dueDate === todayISO) return "Due Today";
  const tomorrow = addDaysISO(new Date(`${todayISO}T12:00:00`), 1);
  if (fu.dueDate === tomorrow) return "Tomorrow";
  if (fu.dueDate < todayISO) return "Overdue";
  return "Upcoming";
}

export function getDaysOverdue(dueDateISO: string, todayISO: string): number {
  if (!dueDateISO || !todayISO || dueDateISO >= todayISO) return 0;
  const due = new Date(`${dueDateISO}T12:00:00`).getTime();
  const today = new Date(`${todayISO}T12:00:00`).getTime();
  if (!Number.isFinite(due) || !Number.isFinite(today)) return 0;
  return Math.max(0, Math.round((today - due) / 86_400_000));
}

export function computeRxDirectoryMetrics(
  prescriptions: DigitalPrescription[],
  followUps: FollowUp[],
  todayISO: string,
) {
  const active = prescriptions.filter((r) => !r.archivedAt);
  return {
    total: active.length,
    today: active.filter((r) => r.date === todayISO).length,
    drafts: active.filter((r) => r.status === "Draft").length,
    finalized: active.filter(
      (r) => r.status === "Finalized" || r.status === "Revised",
    ).length,
    followUpsDue: followUps.filter((f) => {
      const badge = getFollowUpTimeBadge(f, todayISO);
      return badge === "Due Today" || badge === "Overdue";
    }).length,
  };
}

export function computeFollowUpMetrics(followUps: FollowUp[], todayISO: string) {
  let dueToday = 0;
  let upcoming = 0;
  let overdue = 0;
  let completed = 0;
  let missed = 0;
  let cancelled = 0;

  for (const fu of followUps) {
    const wf = getFollowUpWorkflowStatus(fu);
    if (wf === "Completed") completed++;
    else if (wf === "Missed") missed++;
    else if (wf === "Cancelled") cancelled++;
    else {
      const badge = getFollowUpTimeBadge(fu, todayISO);
      if (badge === "Due Today") dueToday++;
      else if (badge === "Overdue") overdue++;
      else upcoming++;
    }
  }

  const actionableTotal = completed + missed + dueToday + overdue + upcoming;
  const completionRate =
    actionableTotal > 0 ? Math.round((completed / actionableTotal) * 100) : 0;

  return {
    total: followUps.length,
    dueToday,
    upcoming,
    overdue,
    completed,
    missed,
    cancelled,
    completionRate,
    returningPatients: new Set(
      followUps.filter((f) => getFollowUpWorkflowStatus(f) === "Completed").map((f) => f.patientId),
    ).size,
  };
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Summary CSV export for Prescriptions.
 * STRICTLY EXCLUDES internal doctor notes.
 */
export function buildRxCsv(list: DigitalPrescription[]): string {
  const headers = [
    "Prescription Number",
    "Date",
    "Time",
    "Patient ID",
    "Patient Name",
    "Case Number",
    "Doctor",
    "Category",
    "Language",
    "Medicine Count",
    "Medicines",
    "Next Follow-up",
    "Status",
  ];
  const rows = list.map((rx) =>
    [
      rx.prescriptionNumber,
      rx.date,
      rx.time,
      rx.patientId,
      rx.patientName,
      rx.caseNumber || rx.caseId || "",
      rx.assignedDoctor,
      rx.category,
      rx.printLanguage,
      rx.items.length,
      rx.items.map((i) => i.medicineName).filter(Boolean).join("; "),
      rx.followUpPlan.date || "",
      rx.status,
    ]
      .map(escapeCsvCell)
      .join(","),
  );
  return [headers.join(","), ...rows].join("\n");
}

/**
 * Summary CSV export for Follow-ups.
 * STRICTLY EXCLUDES private internal remarks.
 */
export function buildFollowUpsCsv(list: FollowUp[], todayISO: string): string {
  const headers = [
    "Follow-up ID",
    "Patient ID",
    "Patient Name",
    "Case ID",
    "Prescription ID",
    "Due Date",
    "Preferred Time",
    "Purpose",
    "Workflow Status",
    "Timing Flag",
    "Appointment ID",
    "Assigned Doctor",
  ];
  const rows = list.map((f) =>
    [
      f.id,
      f.patientId,
      f.patientName,
      f.caseId,
      f.prescriptionId || "",
      f.dueDate,
      f.preferredTime || "",
      f.purpose,
      getFollowUpWorkflowStatus(f),
      getFollowUpTimeBadge(f, todayISO) || "",
      f.appointmentId || "",
      f.assignedDoctor || "",
    ]
      .map(escapeCsvCell)
      .join(","),
  );
  return [headers.join(","), ...rows].join("\n");
}
