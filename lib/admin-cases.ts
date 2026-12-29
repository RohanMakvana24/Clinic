import type {
  CaseCategory,
  CasePrintDocType,
  CasePrintSections,
  CaseTemplate,
  ChiefComplaint,
  ClinicalCase,
  ClinicalSectionKey,
  ConsultationMode,
  ConsultationVisit,
  HomeopathyHistory,
  PastMedicalHistory,
  SystemicExamKey,
  SystemicExamination,
  VisitType,
} from "./admin-case-types";
import type { CasePaper } from "./admin-types";

export const ALL_CLINICAL_SECTIONS: Array<{
  key: ClinicalSectionKey;
  number: string;
  label: string;
  shortLabel: string;
  requiredHint?: boolean;
}> = [
  { key: "visitInfo", number: "01", label: "Visit Information", shortLabel: "Visit Info", requiredHint: true },
  { key: "complaints", number: "02", label: "Chief Complaints", shortLabel: "Complaints", requiredHint: true },
  { key: "hpi", number: "03", label: "History of Present Illness", shortLabel: "HPI" },
  { key: "vitals", number: "04", label: "Vital Signs", shortLabel: "Vitals" },
  { key: "pastHistory", number: "05", label: "Past Medical History", shortLabel: "Past History" },
  { key: "familyHistory", number: "06", label: "Family History", shortLabel: "Family" },
  { key: "personalHistory", number: "07", label: "Personal History", shortLabel: "Personal" },
  { key: "physicalExam", number: "08", label: "Physical Examination", shortLabel: "Physical Exam" },
  { key: "systemicExam", number: "09", label: "Systemic Examination", shortLabel: "Systemic" },
  { key: "homeopathy", number: "10", label: "Homeopathy Case Taking", shortLabel: "Homeopathy" },
  { key: "investigations", number: "11", label: "Investigations & Lab Reports", shortLabel: "Investigations" },
  { key: "assessment", number: "12", label: "Clinical Assessment", shortLabel: "Assessment", requiredHint: true },
  { key: "treatmentPlan", number: "13", label: "Treatment Plan", shortLabel: "Treatment" },
  { key: "advice", number: "14", label: "Patient Advice & Instructions", shortLabel: "Advice" },
  { key: "attachments", number: "15", label: "Linked Case Documents", shortLabel: "Documents" },
  { key: "followUp", number: "16", label: "Follow-up Scheduling", shortLabel: "Follow-up" },
  { key: "internalNotes", number: "17", label: "Internal Doctor Notes", shortLabel: "Internal Notes" },
];

export const QUICK_OPD_SECTIONS: ClinicalSectionKey[] = [
  "visitInfo",
  "complaints",
  "hpi",
  "vitals",
  "physicalExam",
  "investigations",
  "assessment",
  "treatmentPlan",
  "advice",
  "attachments",
  "followUp",
  "internalNotes",
];

export const FOLLOW_UP_SECTIONS: ClinicalSectionKey[] = [
  "visitInfo",
  "complaints",
  "vitals",
  "physicalExam",
  "investigations",
  "assessment",
  "treatmentPlan",
  "advice",
  "attachments",
  "followUp",
  "internalNotes",
];

export const DETAILED_HOMEOPATHY_SECTIONS: ClinicalSectionKey[] =
  ALL_CLINICAL_SECTIONS.map((s) => s.key);

export const PAST_CONDITION_DEFAULTS = [
  "Diabetes",
  "Hypertension",
  "Thyroid Disorder",
  "Asthma / Respiratory",
  "Heart Disease",
  "Kidney Disease",
  "Liver Disease",
  "Tuberculosis",
  "Migraine",
  "Epilepsy",
  "Skin Allergies",
];

export const PHYSICAL_EXAM_DEFAULTS = [
  "Pallor",
  "Icterus",
  "Cyanosis",
  "Clubbing",
  "Lymphadenopathy",
  "Edema",
  "Dehydration",
];

export const SYSTEMIC_EXAM_META: Array<{ key: SystemicExamKey; label: string }> = [
  { key: "respiratory", label: "Respiratory System" },
  { key: "cardiovascular", label: "Cardiovascular System" },
  { key: "gastrointestinal", label: "Gastrointestinal System" },
  { key: "neurological", label: "Neurological System" },
  { key: "musculoskeletal", label: "Musculoskeletal System" },
  { key: "ent", label: "ENT Examination" },
  { key: "dermatological", label: "Dermatological Findings" },
  { key: "other", label: "Other Systemic Findings" },
];

export const CASE_CATEGORIES: CaseCategory[] = [
  "General",
  "Acute",
  "Chronic",
  "Constitutional",
  "Pediatric",
  "Gynecology",
  "Respiratory",
  "Skin",
  "Digestive",
  "Joint / Musculoskeletal",
];

export function getSectionsForMode(mode: ConsultationMode): ClinicalSectionKey[] {
  if (mode === "Detailed Homeopathy Case") return [...DETAILED_HOMEOPATHY_SECTIONS];
  if (mode === "Follow-up Consultation") return [...FOLLOW_UP_SECTIONS];
  return [...QUICK_OPD_SECTIONS];
}

export function createEmptyHomeopathyHistory(): HomeopathyHistory {
  return {
    physicalGenerals: {
      appetite: {},
      thirst: {},
      foodDesires: { tags: [] },
      foodAversions: { tags: [] },
      digestion: {},
      perspiration: {},
      sleep: {},
      dreams: {},
      thermalPreference: {},
      stool: {},
      urine: {},
    },
    mentalEmotional: { includeInPatientPrint: false },
    modalities: [],
    additionalDocs: {},
    specialHistory: {
      menstrualObstetric: { enabled: false },
      pediatric: { enabled: false },
      geriatric: { enabled: false },
    },
  };
}

export function createDefaultPastConditions(): PastMedicalHistory["conditions"] {
  return PAST_CONDITION_DEFAULTS.map((name) => ({ name, state: "Not recorded" }));
}

export function createDefaultSystemicExam(): SystemicExamination {
  return {
    respiratory: { state: "Not examined" },
    cardiovascular: { state: "Not examined" },
    gastrointestinal: { state: "Not examined" },
    neurological: { state: "Not examined" },
    musculoskeletal: { state: "Not examined" },
    ent: { state: "Not examined" },
    dermatological: { state: "Not examined" },
    other: { state: "Not examined" },
  };
}

export function createBlankComplaint(id = `cc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`): ChiefComplaint {
  return {
    id,
    complaint: "",
    duration: "",
    durationUnit: "Days",
  };
}

export function formatCaseNumber(existingNumbers: string[], year = 2026): string {
  const prefix = `CASE-${year}-`;
  let max = 0;
  for (const num of existingNumbers) {
    if (num.startsWith(prefix)) {
      const n = Number(num.slice(prefix.length));
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return `${prefix}${String(max + 1).padStart(5, "0")}`;
}

export function formatVisitId(existingIds: string[]): string {
  let max = 0;
  for (const id of existingIds) {
    const m = /^VST-(\d+)$/.exec(id);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return `VST-${String(max + 1).padStart(5, "0")}`;
}

export function computeBmi(weightKg?: number, heightCm?: number): number | undefined {
  if (!weightKg || !heightCm || weightKg <= 0 || heightCm <= 0) return undefined;
  const meters = heightCm / 100;
  const bmi = weightKg / (meters * meters);
  return Number.isFinite(bmi) ? Math.round(bmi * 10) / 10 : undefined;
}

export function cToF(c: number): number {
  return Math.round(((c * 9) / 5 + 32) * 10) / 10;
}

export function fToC(f: number): number {
  return Math.round((((f - 32) * 5) / 9) * 10) / 10;
}

export function createEmptyVisit(params: {
  id: string;
  caseId: string;
  caseNumber: string;
  visitNumber: number;
  patientId: string;
  patientName: string;
  assignedDoctor: string;
  mode: ConsultationMode;
  visitType: VisitType;
  category: CaseCategory;
  templateId?: string;
  date: string;
  time: string;
  nowIso: string;
  appointmentId?: string;
  queueTokenId?: string;
  referenceVisitId?: string;
}): ConsultationVisit {
  return {
    id: params.id,
    caseId: params.caseId,
    caseNumber: params.caseNumber,
    visitNumber: params.visitNumber,
    patientId: params.patientId,
    patientName: params.patientName,
    assignedDoctor: params.assignedDoctor,
    mode: params.mode,
    visitType: params.visitType,
    category: params.category,
    templateId: params.templateId,
    date: params.date,
    time: params.time,
    status: "Draft",
    revision: 1,
    appointmentId: params.appointmentId,
    queueTokenId: params.queueTokenId,
    referenceVisitId: params.referenceVisitId,
    createdAt: params.nowIso,
    updatedAt: params.nowIso,
    chiefComplaints: [createBlankComplaint(`cc-${params.id}-1`)],
    historyPresentIllness: {},
    vitals: { temperatureUnit: "F" },
    pastMedicalHistory: { conditions: createDefaultPastConditions() },
    familyHistory: [],
    personalHistory: {},
    physicalExamination: {
      findings: PHYSICAL_EXAM_DEFAULTS.map((name) => ({ name, state: "Not examined" })),
    },
    systemicExamination: createDefaultSystemicExam(),
    homeopathy: createEmptyHomeopathyHistory(),
    investigations: [],
    clinicalAssessment: { diagnoses: [] },
    treatmentPlan: {},
    advice: { language: "English", includeInPrint: true },
    attachments: [],
    followUpPlan: { option: "none", bookAppointment: false },
    internalNotes: {},
    symptomProgress: [],
  };
}

export function isSectionPopulated(visit: ConsultationVisit, key: ClinicalSectionKey): boolean {
  switch (key) {
    case "visitInfo":
      return Boolean(visit.date && visit.assignedDoctor);
    case "complaints":
      return visit.chiefComplaints.some((c) => c.complaint.trim().length > 0);
    case "hpi":
      return Object.values(visit.historyPresentIllness).some((v) => Boolean(v?.trim()));
    case "vitals": {
      const vt = visit.vitals;
      return Boolean(
        vt.bpSystolic ||
          vt.bpDiastolic ||
          vt.pulse ||
          vt.temperature ||
          vt.spo2 ||
          vt.respiratoryRate ||
          vt.weightKg ||
          vt.heightCm ||
          vt.bloodSugar,
      );
    }
    case "pastHistory":
      return (
        visit.pastMedicalHistory.conditions.some((c) => c.state !== "Not recorded") ||
        Boolean(
          visit.pastMedicalHistory.previousIllnesses?.trim() ||
            visit.pastMedicalHistory.surgeries?.trim() ||
            visit.pastMedicalHistory.allergies?.trim() ||
            visit.pastMedicalHistory.currentMedications?.trim(),
        )
      );
    case "familyHistory":
      return visit.familyHistory.length > 0;
    case "personalHistory":
      return Object.values(visit.personalHistory).some((v) => Boolean(v?.trim()));
    case "physicalExam":
      return (
        visit.physicalExamination.findings.some((f) => f.state !== "Not examined") ||
        Boolean(
          visit.physicalExamination.generalAppearance?.trim() ||
            visit.physicalExamination.localExamination?.trim() ||
            visit.physicalExamination.additionalFindings?.trim(),
        )
      );
    case "systemicExam":
      return Object.values(visit.systemicExamination).some(
        (s) => s.state !== "Not examined" || Boolean(s.findings?.trim()),
      );
    case "homeopathy": {
      const h = visit.homeopathy;
      return (
        h.modalities.length > 0 ||
        Object.values(h.mentalEmotional).some((v) => typeof v === "string" && v.trim().length > 0) ||
        Object.values(h.additionalDocs).some((v) => Boolean(v?.trim())) ||
        h.specialHistory.menstrualObstetric.enabled ||
        h.specialHistory.pediatric.enabled ||
        h.specialHistory.geriatric.enabled
      );
    }
    case "investigations":
      return visit.investigations.length > 0;
    case "assessment":
      return Boolean(
        visit.clinicalAssessment.provisionalDiagnosis?.trim() ||
          visit.clinicalAssessment.summary?.trim() ||
          visit.clinicalAssessment.diagnoses.some((d) => d.label.trim().length > 0),
      );
    case "treatmentPlan":
      return Object.values(visit.treatmentPlan).some((v) => Boolean(v?.trim()));
    case "advice":
      return Boolean(
        visit.advice.dietAdvice?.trim() ||
          visit.advice.lifestyleAdvice?.trim() ||
          visit.advice.homeCare?.trim() ||
          visit.advice.precautions?.trim() ||
          visit.advice.generalInstructions?.trim(),
      );
    case "attachments":
      return visit.attachments.length > 0;
    case "followUp":
      return visit.followUpPlan.option !== "none" || Boolean(visit.followUpPlan.date);
    case "internalNotes":
      return Boolean(
        visit.internalNotes.text?.trim() ||
          visit.internalNotes.flags?.trim() ||
          visit.internalNotes.followUpReminders?.trim(),
      );
  }
}

export function getVisitPrimaryComplaintText(visit?: ConsultationVisit): string {
  if (!visit) return "—";
  const filled = visit.chiefComplaints.map((c) => c.complaint.trim()).filter(Boolean);
  return filled.length > 0 ? filled.join(", ") : "Not recorded";
}

export function getVisitPrimaryDurationText(visit?: ConsultationVisit): string {
  if (!visit) return "—";
  const first = visit.chiefComplaints.find((c) => c.complaint.trim().length > 0);
  if (!first || !first.duration.trim()) return "—";
  return `${first.duration} ${first.durationUnit}`;
}

export function getVisitPrimaryDiagnosisText(visit?: ConsultationVisit): string {
  if (!visit) return "—";
  const primary = visit.clinicalAssessment.diagnoses.find(
    (d) => d.type === "Primary" && d.label.trim(),
  );
  return (
    primary?.label.trim() ||
    visit.clinicalAssessment.provisionalDiagnosis?.trim() ||
    visit.clinicalAssessment.diagnoses.find((d) => d.label.trim())?.label.trim() ||
    "Pending assessment"
  );
}

export function buildCasePaperSummaryFromVisit(
  caseId: string,
  visit: ConsultationVisit,
  existingStatus?: CasePaper["status"],
): CasePaper {
  const status: CasePaper["status"] =
    visit.status === "Completed" || visit.status === "Amended"
      ? existingStatus === "Closed"
        ? "Closed"
        : "Under Treatment"
      : "Open";

  return {
    id: caseId,
    caseNumber: visit.caseNumber,
    patientId: visit.patientId,
    patientName: visit.patientName,
    appointmentId: visit.appointmentId,
    date: visit.date,
    chiefComplaint: getVisitPrimaryComplaintText(visit),
    duration: getVisitPrimaryDurationText(visit),
    observations:
      visit.clinicalAssessment.summary?.trim() ||
      visit.physicalExamination.generalAppearance?.trim() ||
      visit.historyPresentIllness.description?.trim() ||
      "Clinical observations recorded in digital case paper.",
    diagnosis: getVisitPrimaryDiagnosisText(visit),
    remedyPlan:
      visit.treatmentPlan.remedyNotes?.trim() ||
      visit.treatmentPlan.approach?.trim() ||
      visit.treatmentPlan.planNotes?.trim() ||
      "Refer to consultation visit record.",
    status,
  };
}

export function getEssentialCompletionWarnings(visit: ConsultationVisit): string[] {
  const warnings: string[] = [];
  if (!visit.chiefComplaints.some((c) => c.complaint.trim().length > 0)) {
    warnings.push("No chief complaint entered.");
  }
  if (
    !visit.clinicalAssessment.provisionalDiagnosis?.trim() &&
    !visit.clinicalAssessment.summary?.trim() &&
    !visit.clinicalAssessment.diagnoses.some((d) => d.label.trim().length > 0)
  ) {
    warnings.push("Clinical assessment / provisional diagnosis is blank.");
  }
  if (
    !visit.treatmentPlan.approach?.trim() &&
    !visit.treatmentPlan.planNotes?.trim() &&
    !visit.treatmentPlan.remedyNotes?.trim()
  ) {
    warnings.push("Treatment plan notes are empty.");
  }
  return warnings;
}

export function getDefaultCaseTemplates(nowIso: string): CaseTemplate[] {
  const defs: Array<{
    id: string;
    name: string;
    description: string;
    mode: ConsultationMode;
    category: CaseCategory;
    visibleSections: ClinicalSectionKey[];
    isDefault?: boolean;
  }> = [
    {
      id: "TPL-OPD-GENERAL",
      name: "Quick OPD Consultation",
      description: "Fast single-page consultation structure for routine outpatient visits.",
      mode: "Quick OPD Case",
      category: "General",
      visibleSections: QUICK_OPD_SECTIONS,
      isDefault: true,
    },
    {
      id: "TPL-HOMEOPATHY-FULL",
      name: "Detailed Homeopathy Case",
      description: "Complete 17-section structure including physical generals, mind, and modalities.",
      mode: "Detailed Homeopathy Case",
      category: "Constitutional",
      visibleSections: DETAILED_HOMEOPATHY_SECTIONS,
    },
    {
      id: "TPL-FOLLOWUP",
      name: "Follow-up Review",
      description: "Focused repeat visit sheet for symptom progress review and plan updates.",
      mode: "Follow-up Consultation",
      category: "General",
      visibleSections: FOLLOW_UP_SECTIONS,
    },
    {
      id: "TPL-ACUTE",
      name: "Acute Complaint Sheet",
      description: "Streamlined structure for fever, cold, cough, and sudden onset complaints.",
      mode: "Quick OPD Case",
      category: "Acute",
      visibleSections: ["visitInfo", "complaints", "hpi", "vitals", "physicalExam", "assessment", "treatmentPlan", "advice", "followUp", "internalNotes"],
    },
    {
      id: "TPL-CHRONIC",
      name: "Chronic Care Intake",
      description: "Comprehensive longitudinal history sheet for recurring or chronic conditions.",
      mode: "Detailed Homeopathy Case",
      category: "Chronic",
      visibleSections: DETAILED_HOMEOPATHY_SECTIONS,
    },
    {
      id: "TPL-PEDIATRIC",
      name: "Pediatric Case Structure",
      description: "Includes optional developmental, birth, and feeding history fields.",
      mode: "Detailed Homeopathy Case",
      category: "Pediatric",
      visibleSections: DETAILED_HOMEOPATHY_SECTIONS,
    },
    {
      id: "TPL-GYNECOLOGY",
      name: "Women's Health & Gynecology",
      description: "Includes optional menstrual and obstetric history section.",
      mode: "Detailed Homeopathy Case",
      category: "Gynecology",
      visibleSections: DETAILED_HOMEOPATHY_SECTIONS,
    },
    {
      id: "TPL-SKIN",
      name: "Dermatology & Skin Case",
      description: "Structured blank layout for cutaneous findings, triggers, and modalities.",
      mode: "Detailed Homeopathy Case",
      category: "Skin",
      visibleSections: ["visitInfo", "complaints", "hpi", "pastHistory", "familyHistory", "physicalExam", "homeopathy", "investigations", "assessment", "treatmentPlan", "advice", "attachments", "followUp", "internalNotes"],
    },
    {
      id: "TPL-RESPIRATORY",
      name: "Respiratory & Allergy Case",
      description: "Blank structural sheet tailored to seasonal, nasal, and chest complaints.",
      mode: "Detailed Homeopathy Case",
      category: "Respiratory",
      visibleSections: ["visitInfo", "complaints", "hpi", "vitals", "pastHistory", "familyHistory", "physicalExam", "systemicExam", "homeopathy", "investigations", "assessment", "treatmentPlan", "advice", "followUp", "internalNotes"],
    },
  ];

  return defs.map((d) => ({
    ...d,
    isSystem: true,
    archived: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));
}

export function getPrintPresetSections(
  preset: "internal" | "patient",
): CasePrintSections {
  if (preset === "patient") {
    return {
      patientDetails: true,
      complaints: true,
      hpi: false,
      vitals: true,
      medicalHistory: false,
      familyHistory: false,
      personalHistory: false,
      examination: false,
      homeopathyGenerals: false,
      homeopathyMental: false,
      homeopathyModalities: false,
      homeopathyAdditional: false,
      investigations: true,
      clinicalAssessment: true,
      treatmentPlan: true,
      advice: true,
      followUp: true,
      internalNotes: false,
      signatureSpace: true,
    };
  }
  return {
    patientDetails: true,
    complaints: true,
    hpi: true,
    vitals: true,
    medicalHistory: true,
    familyHistory: true,
    personalHistory: true,
    examination: true,
    homeopathyGenerals: true,
    homeopathyMental: true,
    homeopathyModalities: true,
    homeopathyAdditional: true,
    investigations: true,
    clinicalAssessment: true,
    treatmentPlan: true,
    advice: true,
    followUp: true,
    internalNotes: true,
    signatureSpace: true,
  };
}

export function getDocTypeDefaultSections(
  docType: CasePrintDocType,
): CasePrintSections {
  switch (docType) {
    case "patient-summary":
      return getPrintPresetSections("patient");
    case "investigation-request":
      return {
        ...getPrintPresetSections("patient"),
        vitals: false,
        clinicalAssessment: false,
        treatmentPlan: false,
        advice: false,
        followUp: false,
        investigations: true,
      };
    case "quick-opd":
      return {
        ...getPrintPresetSections("internal"),
        medicalHistory: false,
        familyHistory: false,
        personalHistory: false,
        homeopathyGenerals: false,
        homeopathyMental: false,
        homeopathyModalities: false,
        homeopathyAdditional: false,
      };
    case "follow-up-report":
      return {
        ...getPrintPresetSections("internal"),
        hpi: false,
        medicalHistory: false,
        familyHistory: false,
        personalHistory: false,
        homeopathyGenerals: false,
        homeopathyMental: false,
        homeopathyModalities: false,
        homeopathyAdditional: false,
      };
    default:
      return getPrintPresetSections("internal");
  }
}

export function computeCaseDirectoryMetrics(
  cases: ClinicalCase[],
  visits: ConsultationVisit[],
  todayISO: string,
) {
  const activeCases = cases.filter((c) => !c.archivedAt);
  const activeCaseIds = new Set(activeCases.map((c) => c.id));
  const activeVisits = visits.filter((v) => activeCaseIds.has(v.caseId));

  return {
    totalCases: activeCases.length,
    totalVisits: activeVisits.length,
    todaysConsultations: activeVisits.filter((v) => v.date === todayISO).length,
    newCases: activeCases.filter((c) => c.firstConsultationDate === todayISO).length,
    followUpVisits: activeVisits.filter((v) => v.visitNumber > 1).length,
    draftCases: activeCases.filter(
      (c) => c.status === "Draft" || c.status === "In Progress",
    ).length,
    followUpsDue: activeCases.filter(
      (c) => Boolean(c.nextFollowUpDate && c.nextFollowUpDate <= todayISO),
    ).length,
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
 * Safe CSV export of case directory summary rows.
 * STRICTLY EXCLUDES internal doctor notes and sensitive mental-history text.
 */
export function buildCasesCsv(
  cases: ClinicalCase[],
  visits: ConsultationVisit[],
): string {
  const visitById = new Map(visits.map((v) => [v.id, v]));
  const headers = [
    "Case Number",
    "Case ID",
    "Patient ID",
    "Patient Name",
    "Category",
    "Mode",
    "Assigned Doctor",
    "Visits",
    "First Consultation",
    "Latest Consultation",
    "Primary Complaint",
    "Clinical Assessment",
    "Next Follow-up",
    "Status",
  ];
  const rows = cases.map((c) => {
    const latestId = c.visitIds[c.visitIds.length - 1];
    const latestVisit = latestId ? visitById.get(latestId) : undefined;
    return [
      c.caseNumber,
      c.id,
      c.patientId,
      c.patientName,
      c.category,
      c.defaultMode,
      c.assignedDoctor,
      c.visitIds.length,
      c.firstConsultationDate,
      c.latestConsultationDate,
      c.primaryComplaint || getVisitPrimaryComplaintText(latestVisit),
      c.primaryDiagnosis || getVisitPrimaryDiagnosisText(latestVisit),
      c.nextFollowUpDate || "",
      c.status,
    ]
      .map(escapeCsvCell)
      .join(",");
  });
  return [headers.join(","), ...rows].join("\n");
}
