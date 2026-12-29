import type {
  CaseActivity,
  CaseCategory,
  CaseRevision,
  CaseTemplate,
  ClinicalCase,
  ConsultationMode,
  ConsultationVisit,
  DoctorTextSnippet,
} from "./admin-case-types";
import {
  createDefaultPastConditions,
  createDefaultSystemicExam,
  createEmptyHomeopathyHistory,
  getDefaultCaseTemplates,
  PHYSICAL_EXAM_DEFAULTS,
} from "./admin-cases";
import { addDaysISO } from "./admin-format";
import type { ClinicStoreState } from "./admin-types";

const CATEGORIES: CaseCategory[] = [
  "Respiratory",
  "Skin",
  "Digestive",
  "Chronic",
  "Constitutional",
  "Acute",
  "Joint / Musculoskeletal",
  "Pediatric",
  "Gynecology",
  "General",
];

/**
 * Idempotent Phase 06 upgrade builder converting existing legacy casePapers
 * into rich linked ClinicalCase + ConsultationVisit records with multi-visit
 * follow-ups, sample revision history, blank structural templates, and snippets.
 */
export function buildPhase6SeedData(state: ClinicStoreState): {
  clinicalCases: ClinicalCase[];
  consultationVisits: ConsultationVisit[];
  caseTemplates: CaseTemplate[];
  caseRevisions: CaseRevision[];
  caseActivityLogs: CaseActivity[];
  doctorSnippets: DoctorTextSnippet[];
} {
  const nowIso = new Date().toISOString();
  const clinicalCases: ClinicalCase[] = [];
  const consultationVisits: ConsultationVisit[] = [];
  const caseRevisions: CaseRevision[] = [];
  const caseActivityLogs: CaseActivity[] = [];
  let visitSeq = 1;

  state.casePapers.forEach((cp, idx) => {
    const year = cp.date.slice(0, 4) || "2026";
    const caseNumber = `CASE-${year}-${String(idx + 1).padStart(5, "0")}`;
    const isDraft = idx === 0;
    const isInProgress = idx === 1;
    const isArchived = idx === 19;
    const isDetailed = idx % 2 === 1;
    const mode: ConsultationMode = isDetailed
      ? "Detailed Homeopathy Case"
      : "Quick OPD Case";
    const category = CATEGORIES[idx % CATEGORIES.length];
    const visitId = `VST-${String(visitSeq++).padStart(5, "0")}`;

    const patientVitals = (state.vitals ?? []).find((v) => v.patientId === cp.patientId);
    const patientDocs = (state.documents ?? []).filter((d) => d.patientId === cp.patientId).slice(0, 2);
    const patientRx = state.prescriptions.filter((r) => r.caseId === cp.id);
    const patientFU = state.followUps.find((f) => f.caseId === cp.id);

    const homeopathy = createEmptyHomeopathyHistory();
    if (isDetailed) {
      homeopathy.physicalGenerals.appetite = { status: "Moderate", timing: "Regular meals" };
      homeopathy.physicalGenerals.thirst = { pattern: "Moderate", waterTempPreference: "Normal" };
      homeopathy.physicalGenerals.foodDesires = { tags: ["Warm food", "Spicy"], preferences: "Prefers freshly cooked meals" };
      homeopathy.physicalGenerals.thermalPreference = {
        coldSensitivity: idx % 4 === 1 ? "Sensitive to cold air" : "Moderate",
        weatherPreference: "Pleasant dry weather",
      };
      homeopathy.modalities = [
        {
          id: `mod-${visitId}-1`,
          type: "Aggravating",
          tags: ["Cold air", "Early morning"],
          notes: "Reported worsening after exposure to cold breeze.",
        },
        {
          id: `mod-${visitId}-2`,
          type: "Relieving",
          tags: ["Warm drinks", "Rest"],
          notes: "Temporary comfort noted with warm fluids and rest.",
        },
      ];
      homeopathy.additionalDocs.constitutionalObservations =
        "Synthetic demo constitutional observation note for review.";
    }

    const v1: ConsultationVisit = {
      id: visitId,
      caseId: cp.id,
      caseNumber,
      visitNumber: 1,
      patientId: cp.patientId,
      patientName: cp.patientName,
      assignedDoctor: state.doctor.name,
      mode,
      visitType: "New Consultation",
      category,
      templateId: isDetailed ? "TPL-HOMEOPATHY-FULL" : "TPL-OPD-GENERAL",
      date: cp.date,
      time: `${String(10 + (idx % 8)).padStart(2, "0")}:${idx % 2 === 0 ? "15" : "45"}`,
      status: isDraft ? "Draft" : isInProgress ? "In Progress" : "Completed",
      revision: 1,
      appointmentId: cp.appointmentId,
      createdAt: `${cp.date}T05:00:00.000Z`,
      updatedAt: `${cp.date}T05:30:00.000Z`,
      completedAt: isDraft || isInProgress ? undefined : `${cp.date}T05:30:00.000Z`,
      chiefComplaints: [
        {
          id: `cc-${visitId}-1`,
          complaint: cp.chiefComplaint,
          duration: cp.duration.replace(/[^\d]/g, "") || "2",
          durationUnit: cp.duration.toLowerCase().includes("month")
            ? "Months"
            : cp.duration.toLowerCase().includes("week")
              ? "Weeks"
              : cp.duration.toLowerCase().includes("year")
                ? "Years"
                : "Days",
          onset: idx % 3 === 0 ? "Gradual" : "Sudden",
          severity: 3 + (idx % 6),
        },
      ],
      historyPresentIllness: {
        description: cp.observations,
        progression: "Stable with intermittent flare-ups.",
      },
      vitals: patientVitals
        ? {
            bpSystolic: patientVitals.bpSystolic,
            bpDiastolic: patientVitals.bpDiastolic,
            pulse: patientVitals.pulse,
            temperature: patientVitals.temperatureF,
            temperatureUnit: "F",
            spo2: patientVitals.spo2,
            weightKg: patientVitals.weightKg,
            heightCm: patientVitals.heightCm,
            bmi: patientVitals.bmi,
            bloodSugar: patientVitals.bloodSugar,
            bloodSugarType: patientVitals.bloodSugarType,
          }
        : { temperatureUnit: "F" },
      pastMedicalHistory: { conditions: createDefaultPastConditions() },
      familyHistory: [],
      personalHistory: { diet: "Vegetarian", sleepPattern: "Regular" },
      physicalExamination: {
        generalAppearance: "Alert and cooperative.",
        findings: PHYSICAL_EXAM_DEFAULTS.map((name) => ({ name, state: "Not examined" })),
      },
      systemicExamination: createDefaultSystemicExam(),
      homeopathy,
      investigations: patientDocs.map((d, dIdx) => ({
        id: `inv-${visitId}-${dIdx + 1}`,
        name: d.name,
        category: d.category,
        advisedDate: d.date,
        status: "Reviewed",
        documentId: d.id,
        resultSummary: d.notes || "Linked medical document.",
      })),
      clinicalAssessment: {
        summary: cp.observations,
        provisionalDiagnosis: cp.diagnosis,
        diagnoses: [
          {
            id: `dx-${visitId}-1`,
            label: cp.diagnosis,
            type: "Primary",
          },
        ],
        severity: idx % 3 === 0 ? "Mild" : "Moderate",
      },
      treatmentPlan: {
        approach: isDetailed ? "Individualized homeopathic care" : "Symptomatic outpatient care",
        planNotes: cp.remedyPlan,
        remedyNotes: cp.remedyPlan,
      },
      advice: {
        dietAdvice: "Warm, freshly cooked balanced meals; avoid very cold beverages.",
        lifestyleAdvice: "Adequate hydration and regular sleep schedule.",
        language: "English",
        includeInPrint: true,
      },
      attachments: patientDocs.map((d) => ({
        documentId: d.id,
        name: d.name,
        category: d.category,
        linkedAt: `${cp.date}T05:20:00.000Z`,
      })),
      followUpPlan: patientFU
        ? {
            option: "custom",
            date: patientFU.dueDate,
            purpose: patientFU.purpose,
            bookAppointment: false,
          }
        : { option: "none", bookAppointment: false },
      internalNotes: {
        text: idx === 0 ? "Internal demo note: verify sleep pattern on next visit." : "",
      },
      symptomProgress: [],
      prescriptionIds: patientRx.map((r) => r.id),
    };

    const visitIds = [v1.id];
    consultationVisits.push(v1);

    let latestDate = cp.date;

    // Multi-visit follow-up history on selected demo cases (idx 2, 3, 5)
    if (idx === 2 || idx === 3 || idx === 5) {
      const fuDate = addDaysISO(new Date(`${cp.date}T12:00:00`), 10);
      const fuVisitId = `VST-${String(visitSeq++).padStart(5, "0")}`;
      const fuVisit: ConsultationVisit = {
        ...v1,
        id: fuVisitId,
        visitNumber: 2,
        mode: "Follow-up Consultation",
        visitType: "Follow-up",
        templateId: "TPL-FOLLOWUP",
        date: fuDate,
        time: "11:30",
        status: "Completed",
        referenceVisitId: v1.id,
        createdAt: `${fuDate}T06:00:00.000Z`,
        updatedAt: `${fuDate}T06:20:00.000Z`,
        completedAt: `${fuDate}T06:20:00.000Z`,
        symptomProgress: [
          {
            id: `prog-${fuVisitId}-1`,
            symptom: cp.chiefComplaint,
            previousSeverity: v1.chiefComplaints[0]?.severity ?? 6,
            currentSeverity: Math.max(1, (v1.chiefComplaints[0]?.severity ?? 6) - 2),
            status: "Improved",
            notes: "Patient reported gradual symptomatic relief.",
          },
        ],
        clinicalAssessment: {
          ...v1.clinicalAssessment,
          summary: "Follow-up review shows steady improvement.",
        },
      };
      consultationVisits.push(fuVisit);
      visitIds.push(fuVisitId);
      latestDate = fuDate;
    }

    // Sample revision amendment on idx 3
    if (idx === 3) {
      caseRevisions.push({
        id: "REV-00001",
        caseId: cp.id,
        visitId: v1.id,
        visitNumber: 1,
        reason: "Clarified symptom onset note after patient recalled exact timing.",
        changedBy: state.doctor.name,
        createdAt: `${cp.date}T08:00:00.000Z`,
        changes: [
          {
            field: "Assessment Summary",
            previousValue: "Initial review completed.",
            updatedValue: cp.observations,
          },
        ],
      });
    }

    clinicalCases.push({
      id: cp.id,
      caseNumber,
      patientId: cp.patientId,
      patientName: cp.patientName,
      assignedDoctor: state.doctor.name,
      category,
      defaultMode: mode,
      templateId: v1.templateId,
      status: isArchived
        ? "Archived"
        : isDraft
          ? "Draft"
          : isInProgress
            ? "In Progress"
            : cp.status === "Closed"
              ? "Closed"
              : "Under Treatment",
      visitIds,
      appointmentId: cp.appointmentId,
      firstConsultationDate: cp.date,
      latestConsultationDate: latestDate,
      primaryDiagnosis: cp.diagnosis,
      primaryComplaint: cp.chiefComplaint,
      nextFollowUpDate: patientFU?.dueDate,
      createdAt: `${cp.date}T05:00:00.000Z`,
      updatedAt: `${latestDate}T06:20:00.000Z`,
      archivedAt: isArchived ? nowIso : undefined,
      archiveReason: isArchived ? "Historical closed demo record" : undefined,
    });

    caseActivityLogs.push({
      id: `CACT-${String(idx + 1).padStart(5, "0")}`,
      caseId: cp.id,
      visitId: v1.id,
      actor: state.doctor.name,
      action: isDraft ? "Draft created" : "Consultation recorded",
      details: `${caseNumber} initialized for ${cp.patientName} (${mode}).`,
      createdAt: `${cp.date}T05:00:00.000Z`,
    });
  });

  const doctorSnippets: DoctorTextSnippet[] = [
    {
      id: "SNP-00001",
      title: "Standard Diet & Hydration Advice (EN)",
      section: "advice",
      language: "English",
      content:
        "Maintain regular meal timings, prefer warm home-cooked food, stay adequately hydrated, and avoid refrigerated beverages until symptoms settle.",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "SNP-00002",
      title: "સામાન્ય આહાર અને વિશ્રામ સલાહ (GU)",
      section: "advice",
      language: "Gujarati",
      content:
        "નિયમિત સમયે ગરમ અને સાદો ઘરે બનાવેલો ખોરાક લેવો, પૂરતું પાણી પીવું અને પૂરતો આરામ કરવો. તકલીફ વધે તો તરત ક્લિનિકનો સંપર્ક કરવો.",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  return {
    clinicalCases,
    consultationVisits,
    caseTemplates: getDefaultCaseTemplates(nowIso),
    caseRevisions,
    caseActivityLogs,
    doctorSnippets,
  };
}
