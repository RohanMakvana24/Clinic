import { addDaysISO } from "./admin-format";
import { getKolkataDateISO } from "./admin-queue";
import type {
  DigitalPrescription,
  InstructionSnippet,
  MedicineCatalogEntry,
  PrescriptionRevision,
  PrescriptionTemplate,
  SavedMedicineEntry,
} from "./admin-rx-types";
import {
  createEmptyRxAdvice,
  createEmptyRxFollowUp,
  createEmptyRxItem,
} from "./admin-rx";
import type { ClinicStoreState, FollowUp } from "./admin-types";

export function getDefaultPrescriptionTemplates(nowIso: string): PrescriptionTemplate[] {
  const baseFields = {
    showPotency: true,
    showFormulation: true,
    showRoute: false,
    showQuantity: true,
    showRemarks: true,
    homeopathyMode: false,
  };
  const defs: Array<Omit<PrescriptionTemplate, "createdAt" | "updatedAt" | "archived" | "isSystem">> = [
    {
      id: "RXT-GENERAL-BLANK",
      name: "Blank General Prescription",
      description: "Clean outpatient structure ready for manual medicine entries.",
      category: "Blank General Prescription",
      rxCategory: "General OPD",
      defaultLanguage: "English",
      preferredPaperSize: "A4",
      visibleFields: baseFields,
      medicineEntries: [],
      printSections: {
        showAdvice: true,
        showInvestigations: true,
        showFollowUp: true,
        showReferral: false,
      },
    },
    {
      id: "RXT-HOMEO-BLANK",
      name: "Blank Homeopathy Prescription",
      description: "Documentation sheet featuring potency scale, preparation type, and repetition notes.",
      category: "Blank Homeopathy Prescription",
      rxCategory: "Homeopathy",
      defaultLanguage: "English",
      preferredPaperSize: "A4",
      visibleFields: { ...baseFields, homeopathyMode: true },
      medicineEntries: [],
      printSections: {
        showAdvice: true,
        showInvestigations: true,
        showFollowUp: true,
        showReferral: false,
      },
      isDefault: true,
    },
    {
      id: "RXT-FOLLOWUP-BLANK",
      name: "Blank Follow-up Prescription",
      description: "Compact A5 follow-up review prescription structure.",
      category: "Blank Follow-up Prescription",
      rxCategory: "Follow-up",
      defaultLanguage: "Gujarati",
      preferredPaperSize: "A5",
      visibleFields: { ...baseFields, homeopathyMode: true, showRoute: false },
      medicineEntries: [],
      printSections: {
        showAdvice: true,
        showInvestigations: false,
        showFollowUp: true,
        showReferral: false,
      },
    },
    {
      id: "RXT-ADVICE-BLANK",
      name: "Blank Advice & Lifestyle Sheet",
      description: "Minimal structure focused on doctor-entered diet and lifestyle guidance.",
      category: "Blank Advice Template",
      rxCategory: "Custom",
      defaultLanguage: "Hindi",
      preferredPaperSize: "A5",
      visibleFields: { ...baseFields, showQuantity: false },
      medicineEntries: [],
      adviceSnippet: {
        includeInPrint: true,
      },
      printSections: {
        showAdvice: true,
        showInvestigations: false,
        showFollowUp: true,
        showReferral: false,
      },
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

export function getDefaultInstructionSnippets(nowIso: string): InstructionSnippet[] {
  return [
    {
      id: "RXSN-00001",
      title: "Demo Administration Note (EN)",
      category: "Administration instructions",
      language: "English",
      content: "Follow the timing written above. Review with clinic if any discomfort occurs.",
      isFavourite: true,
      archived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "RXSN-00002",
      title: "ડેમો સૂચના (Gujarati)",
      category: "General advice",
      language: "Gujarati",
      content: "ઉપર લખેલી સૂચના મુજબ દવા લેવી. પૂરતું પાણી પીવું અને સમયસર આરામ કરવો.",
      isFavourite: true,
      archived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "RXSN-00003",
      title: "डेमो निर्देश (Hindi)",
      category: "Dietary advice",
      language: "Hindi",
      content: "ऊपर दिए गए निर्देशों का पालन करें। हल्का और सुपाच्य भोजन लें।",
      isFavourite: false,
      archived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "RXSN-00004",
      title: "Follow-up Reminder Note (EN)",
      category: "Follow-up instructions",
      language: "English",
      content: "Please bring previous prescription slips and any advised lab reports on your next visit.",
      isFavourite: true,
      archived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

export function buildPhase7SeedData(state: ClinicStoreState): {
  digitalPrescriptions: DigitalPrescription[];
  prescriptionRevisions: PrescriptionRevision[];
  medicineCatalog: MedicineCatalogEntry[];
  savedMedicineEntries: SavedMedicineEntry[];
  prescriptionTemplates: PrescriptionTemplate[];
  instructionSnippets: InstructionSnippet[];
  followUps: FollowUp[];
} {
  const now = new Date();
  const nowIso = now.toISOString();
  const todayISO = getKolkataDateISO(now.getTime());

  // Shared medicine catalogue (uses fictional demo labels + links existing pharmacy IDs)
  const demoCatalogNames = [
    { name: "Demo Medicine A", generic: "Sample Preparation Alpha", short: "DMA", cat: "Homeopathy" as const, form: "Globules", potencies: ["30C", "200C", "1M"], fav: true },
    { name: "Demo Medicine B", generic: "Sample Preparation Beta", short: "DMB", cat: "Homeopathy" as const, form: "Dilution", potencies: ["6C", "30C", "200C"], fav: true },
    { name: "Demo Preparation C", generic: "Sample Extract Gamma", short: "DPC", cat: "Mother Tincture" as const, form: "Drops", potencies: ["Q", "1X"], fav: true },
    { name: "Demo Tablet D", generic: "Sample Biochemic Delta", short: "DTD", cat: "Biochemic" as const, form: "Tablet", potencies: ["6X", "12X"], fav: false },
    { name: "Demo Syrup E", generic: "Sample Liquid Epsilon", short: "DSE", cat: "General OPD" as const, form: "Syrup", potencies: ["100 mL", "200 mL"], fav: false },
    { name: "Demo Ointment F", generic: "Sample Topical Zeta", short: "DOF", cat: "Topical" as const, form: "Ointment", potencies: ["15 g", "30 g"], fav: true },
  ];

  const medicineCatalog: MedicineCatalogEntry[] = demoCatalogNames.map((m, idx) => ({
    id: state.medicines[idx]?.id ?? `MED-${String(idx + 1).padStart(5, "0")}`,
    name: m.name,
    genericName: m.generic,
    shortName: m.short,
    category: m.cat,
    formulation: m.form,
    potencies: m.potencies,
    manufacturer: "Demo Pharma Lab",
    description: "Fictional demonstration medicine entry — no clinical recommendation.",
    isFavourite: m.fav,
    archived: false,
    lastUsedAt: idx < 3 ? nowIso : undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));

  // Saved reusable entries (strictly NO patient identifiers or history!)
  const savedMedicineEntries: SavedMedicineEntry[] = [
    {
      id: "SME-00001",
      label: "Demo Medicine A — Sample Entry",
      category: "Homeopathy",
      itemTemplate: {
        medicineId: medicineCatalog[0].id,
        medicineName: "Demo Medicine A",
        genericName: "Sample Preparation Alpha",
        category: "Homeopathy",
        formulation: "Globules",
        strengthOrPotency: "30C",
        isHomeopathyMode: true,
        potencyScale: "C",
        preparationType: "Globules",
        dosageAmount: "",
        dosageUnit: "Globule",
        timingMode: "structured",
        structuredTiming: {},
        timingRelation: "",
        customInstructions: "",
        durationValue: "",
        durationUnit: "Days",
        quantity: "",
        quantityUnit: "",
        route: "Oral",
        instructionLanguage: "English",
        remarks: "Doctor-maintained reusable entry (enter dose before finalizing).",
      },
      sortOrder: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "SME-00002",
      label: "Demo Preparation C — Drops Entry (GU)",
      category: "Mother Tincture",
      itemTemplate: {
        medicineId: medicineCatalog[2].id,
        medicineName: "Demo Preparation C",
        genericName: "Sample Extract Gamma",
        category: "Mother Tincture",
        formulation: "Drops",
        strengthOrPotency: "Q",
        isHomeopathyMode: true,
        potencyScale: "Mother tincture",
        preparationType: "Liquid",
        dosageAmount: "",
        dosageUnit: "Drop",
        timingMode: "custom",
        structuredTiming: {},
        timingRelation: "",
        customInstructions: "",
        durationValue: "",
        durationUnit: "Days",
        quantity: "",
        quantityUnit: "",
        route: "Oral",
        instructionLanguage: "Gujarati",
        remarks: "Blank template entry — review timing manually.",
      },
      sortOrder: 2,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  // Convert existing state.prescriptions into linked DigitalPrescriptions (demo labels only)
  const casesById = new Map((state.clinicalCases ?? []).map((c) => [c.id, c]));
  const digitalPrescriptions: DigitalPrescription[] = [];
  const prescriptionRevisions: PrescriptionRevision[] = [];

  state.prescriptions.forEach((legacy, idx) => {
    const linkedCase = casesById.get(legacy.caseId);
    const rxNumber = `RX-2026-${String(idx + 1).padStart(5, "0")}`;
    const lang = idx % 3 === 1 ? "Gujarati" : idx % 3 === 2 ? "Hindi" : "English";
    const status =
      idx === 0
        ? "Draft"
        : idx === 2
          ? "Revised"
          : idx === 13
            ? "Cancelled"
            : idx === 14
              ? "Archived"
              : "Finalized";
    const isHomeo = idx % 2 === 0;

    const items = (legacy.items.length > 0 ? legacy.items : [null]).map((_, iIdx) => {
      const cat = medicineCatalog[(idx + iIdx) % medicineCatalog.length];
      return createEmptyRxItem({
        id: `rxi-${legacy.id}-${iIdx + 1}`,
        medicineId: cat.id,
        medicineName: cat.name,
        genericName: cat.genericName,
        category: cat.category,
        formulation: cat.formulation,
        strengthOrPotency: cat.potencies[0] ?? "",
        isHomeopathyMode: isHomeo,
        potencyScale: isHomeo ? "C" : undefined,
        preparationType: isHomeo ? cat.formulation : undefined,
        dosageAmount: status === "Draft" ? "" : "As directed",
        dosageUnit: cat.formulation === "Drops" ? "Drop" : "Globule",
        timingMode: "structured",
        structuredTiming:
          status === "Draft"
            ? {}
            : lang === "Gujarati"
              ? { morning: "1", night: "1" }
              : { morning: "1", evening: "1" },
        timingRelation: status === "Draft" ? "" : "As directed",
        customInstructions:
          lang === "Gujarati"
            ? "ડેમો સૂચના: ડૉક્ટરના માર્ગદર્શન મુજબ."
            : lang === "Hindi"
              ? "डेमो निर्देश: डॉक्टर की सलाह अनुसार।"
              : "Demo note: Documentation example only.",
        durationValue: "7",
        durationUnit: "Days",
        quantity: "1",
        quantityUnit: "Bottle",
        route: "Oral",
        instructionLanguage: lang,
        snapshotUpdatedAt: nowIso,
      });
    });

    const rx: DigitalPrescription = {
      id: legacy.id,
      prescriptionNumber: rxNumber,
      patientId: legacy.patientId,
      patientName: legacy.patientName,
      caseId: legacy.caseId,
      caseNumber: linkedCase?.caseNumber ?? legacy.caseId,
      visitId: linkedCase?.visitIds[0],
      visitNumber: linkedCase ? 1 : undefined,
      assignedDoctor: state.doctor.name,
      date: idx < 2 ? todayISO : legacy.date,
      time: `${String(9 + (idx % 8)).padStart(2, "0")}:${idx % 2 === 0 ? "15" : "45"}`,
      category: isHomeo ? "Homeopathy" : "General OPD",
      printLanguage: lang,
      isFirstVisit: idx % 3 !== 0,
      status,
      revision: status === "Revised" ? 2 : 1,
      items,
      advice: {
        ...createEmptyRxAdvice(),
        general:
          lang === "Gujarati"
            ? "ડેમો સલાહ: પૂરતો આરામ કરો અને સમયસર ફોલો-અપ માટે આવો."
            : lang === "Hindi"
              ? "डेमो सलाह: पर्याप्त आराम करें और समय पर फॉलो-अप करें।"
              : "Demo advice: Fictional sample note for layout preview.",
        includeInPrint: true,
      },
      investigations:
        idx % 4 === 0
          ? [
              {
                id: `rxinv-${legacy.id}-1`,
                name: "Demo Lab Test A",
                category: "Blood Reports",
                instructions: "Sample placeholder investigation entry.",
                includeInPrint: true,
              },
            ]
          : [],
      referral: { includeInPrint: false },
      followUpPlan: {
        ...createEmptyRxFollowUp(),
        mode: legacy.nextReviewDate ? "date" : "none",
        date: legacy.nextReviewDate,
        reason: legacy.nextReviewDate ? "Scheduled review (demo)" : undefined,
      },
      internalNotes:
        idx % 3 === 0
          ? "INTERNAL DEMO NOTE: Confidential — must never appear in prints, CSV, or search."
          : undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
      finalizedAt: status !== "Draft" ? nowIso : undefined,
      cancelledAt: status === "Cancelled" ? nowIso : undefined,
      cancelReason: status === "Cancelled" ? "Sample cancellation (demo record)" : undefined,
      archivedAt: status === "Archived" ? nowIso : undefined,
      archiveReason: status === "Archived" ? "Archived demo record" : undefined,
    };

    digitalPrescriptions.push(rx);

    if (status === "Revised") {
      prescriptionRevisions.push({
        id: "RXREV-00001",
        prescriptionId: rx.id,
        prescriptionNumber: rx.prescriptionNumber,
        revisionNumber: 1,
        reason: "Demo revision example: clarified timing label",
        changedBy: state.doctor.name,
        createdAt: nowIso,
        previousSnapshot: {
          items: items.map((it) => ({ ...it, customInstructions: "Previous demo note (v1)" })),
          advice: { ...rx.advice },
          investigations: [...rx.investigations],
          printLanguage: rx.printLanguage,
          followUpDate: rx.followUpPlan.date,
          category: rx.category,
        },
        updatedSummary: "Updated instruction note from v1 to v2 (demo).",
      });
    }
  });

  // Enrich existing follow-ups with Phase 7C workflow fields without losing IDs
  const rxByPatient = new Map<string, DigitalPrescription>();
  for (const rx of digitalPrescriptions) {
    if (!rxByPatient.has(rx.patientId)) rxByPatient.set(rx.patientId, rx);
  }

  const enrichedFollowUps: FollowUp[] = state.followUps.map((fu, idx) => {
    const linkedRx = rxByPatient.get(fu.patientId);
    const linkedAppt = state.appointments.find(
      (a) => a.patientId === fu.patientId && a.type === "Follow-up",
    );
    const wfStatus =
      fu.status === "Completed"
        ? "Completed"
        : fu.status === "Cancelled"
          ? "Cancelled"
          : idx === 16
            ? "Missed"
            : linkedAppt
              ? "Appointment Booked"
              : "Scheduled";

    return {
      ...fu,
      prescriptionId: fu.prescriptionId ?? linkedRx?.id,
      appointmentId: fu.appointmentId ?? (wfStatus === "Appointment Booked" ? linkedAppt?.id : undefined),
      assignedDoctor: fu.assignedDoctor ?? state.doctor.name,
      preferredTime: fu.preferredTime ?? (idx % 2 === 0 ? "10:30" : "18:00"),
      priority: fu.priority ?? (idx % 5 === 0 ? "High" : "Normal"),
      workflowStatus: fu.workflowStatus ?? wfStatus,
      dueDate:
        idx === 0
          ? todayISO
          : idx === 1
            ? addDaysISO(new Date(`${todayISO}T12:00:00`), 1)
            : idx === 16
              ? addDaysISO(new Date(`${todayISO}T12:00:00`), -5)
              : fu.dueDate,
      contactAttempts:
        fu.contactAttempts ??
        (idx === 16
          ? [
              {
                id: `ca-${fu.id}-1`,
                at: nowIso,
                method: "Phone",
                outcome: "No answer (demo log)",
                notes: "Sample manual call attempt logged by reception.",
                by: state.staff[0]?.name ?? state.doctor.name,
              },
            ]
          : []),
      activityHistory: fu.activityHistory ?? [
        {
          id: `fa-${fu.id}-1`,
          at: nowIso,
          action: "Follow-up record initialized",
          details: `Scheduled for ${fu.dueDate} (${fu.purpose}).`,
          by: state.doctor.name,
        },
      ],
    };
  });

  return {
    digitalPrescriptions,
    prescriptionRevisions,
    medicineCatalog,
    savedMedicineEntries,
    prescriptionTemplates: getDefaultPrescriptionTemplates(nowIso),
    instructionSnippets: getDefaultInstructionSnippets(nowIso),
    followUps: enrichedFollowUps,
  };
}
