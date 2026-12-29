import { createDefaultLetterhead, TYPOGRAPHY_PRESETS } from "./admin-documents";
import type {
  DocumentStoreMeta,
  DocumentTemplateDef,
  GeneratedDocument,
  ReferralRecipient,
} from "./admin-documents-types";
import type { ClinicStoreState } from "./admin-types";

export const PHASE9_MIGRATION_VERSION = 1;

export function buildDemoReferralRecipients(): ReferralRecipient[] {
  return [
    { id: "REF-DIR-01", name: "Dr. A. Mehta (Demo)", specialty: "General Medicine", hospitalOrLab: "City Care Multi-Specialty Hospital (Demo)", address: "Station Road, Rajkot, Gujarat", phone: "", category: "Specialist", isDemo: true, notes: "Fictional demo referral entry for workflow testing." },
    { id: "REF-DIR-02", name: "Dr. K. Joshi (Demo)", specialty: "Radiology & Imaging", hospitalOrLab: "Sunrise Imaging Center (Demo)", address: "Kalawad Road, Rajkot, Gujarat", phone: "", category: "Imaging Center", isDemo: true, notes: "Fictional demo imaging center entry." },
    { id: "REF-DIR-03", name: "Apex Pathology Lab (Demo)", specialty: "Pathology & Biochemistry", hospitalOrLab: "Apex Diagnostics (Demo)", address: "Yagnik Road, Rajkot, Gujarat", phone: "", category: "Diagnostic Lab", isDemo: true, notes: "Fictional demo diagnostic laboratory." },
  ];
}

export function buildDefaultClinicalDocTemplates(): DocumentTemplateDef[] {
  const now = "2026-12-29T00:00:00.000Z";
  return [
    { id: "dtpl-general-cert", name: "Blank General Medical Certificate", category: "medical_certificate", type: "general_medical_certificate", language: "en", description: "Empty certificate structure with placeholders only — doctor enters statement manually.", defaultPurpose: "Medical record", bodyTemplateText: "", isSystem: true, archived: false, updatedAt: now },
    { id: "dtpl-sick-leave", name: "Sick Leave Certificate (Manual Dates)", category: "medical_certificate", type: "sick_leave_certificate", language: "en", description: "Leave certificate requiring manual start/end dates and doctor-entered statement.", defaultPurpose: "Leave intimation", bodyTemplateText: "This pertains to {{patient_name}} (ID: {{patient_id}}), evaluated at {{clinic_name}} on {{visit_date}}.", isSystem: true, archived: false, updatedAt: now },
    { id: "dtpl-fitness-gu", name: "Gujarati Certificate Skeleton", category: "medical_certificate", type: "general_medical_certificate", language: "gu", description: "Gujarati layout using smart placeholders; clinical conclusion entered manually.", defaultPurpose: "તબીબી નોંધ", bodyTemplateText: "દર્દી {{patient_name}} (આઈડી: {{patient_id}}) તારીખ {{date}} ના રોજ {{clinic_name}} ખાતે તપાસ માટે હાજર રહ્યા હતા.", isSystem: true, archived: false, updatedAt: now },
    { id: "dtpl-referral", name: "Specialist Referral Letter", category: "clinical_letter", type: "specialist_referral_letter", language: "en", description: "Peer referral letter with history, current treatment, and clinical question sections.", defaultSubject: "Referral for evaluation — {{patient_name}}", bodyTemplateText: "Dear {{recipient_name}},\n\nReferring {{patient_name}} (ID: {{patient_id}}, Age: {{patient_age}}, {{patient_gender}}) for further evaluation.", isSystem: true, archived: false, updatedAt: now },
    { id: "dtpl-lab-basic", name: "Routine Lab Request Skeleton", category: "investigation", type: "lab_investigation_request", language: "en", description: "Blank lab requisition format for selecting investigations manually.", defaultInvestigationNames: [], isSystem: true, archived: false, updatedAt: now },
    { id: "dtpl-hi-letter", name: "Hindi Clinic Letter Skeleton", category: "custom_document", type: "custom_patient_letter", language: "hi", description: "Hindi Unicode clinic letter template using placeholders.", defaultSubject: "क्लिनिक पत्र — {{patient_name}}", bodyTemplateText: "रोगी {{patient_name}} (आईडी: {{patient_id}}) से संबंधित दिनांक {{date}} का डेमो पत्र।", isSystem: true, archived: false, updatedAt: now },
  ];
}

export function buildPhase9SeedAndMigration(state: ClinicStoreState): {
  generatedDocuments: GeneratedDocument[];
  documentTemplates: DocumentTemplateDef[];
  referralRecipients: ReferralRecipient[];
  documentMeta: DocumentStoreMeta;
  migrated: boolean;
} {
  const existingMeta = state.documentMeta;
  if (
    existingMeta &&
    existingMeta.phase9MigrationVersion >= PHASE9_MIGRATION_VERSION &&
    Array.isArray(state.generatedDocuments) &&
    Array.isArray(state.documentTemplates) &&
    Array.isArray(state.referralRecipients)
  ) {
    return {
      generatedDocuments: state.generatedDocuments,
      documentTemplates: state.documentTemplates,
      referralRecipients: state.referralRecipients,
      documentMeta: existingMeta,
      migrated: false,
    };
  }

  const patients = state.patients ?? [];
  const p1 = patients[0];
  const p2 = patients[1] ?? p1;
  const p3 = patients[2] ?? p1;
  const p4 = patients[3] ?? p2;
  const p5 = patients[4] ?? p3;
  const doctorName = state.doctor?.name || "Dr. Vijay J. Sagar";
  const doctorDegree = state.doctor?.degree || "BHMS";
  const nowIso = "2026-12-29T09:00:00.000Z";
  const baseLh = createDefaultLetterhead({ doctorName, qualification: doctorDegree });
  const baseTypo = { ...TYPOGRAPHY_PRESETS.standard };
  const seededDocs: GeneratedDocument[] = [];

  if (p1) {
    seededDocs.push({
      id: "GDOC-00001",
      documentNumber: "CERT-2026-00001",
      category: "medical_certificate",
      type: "general_medical_certificate",
      title: "General Medical Certificate (Demo Draft)",
      status: "Draft",
      language: "en",
      patientId: p1.id,
      patientName: p1.name,
      issueDate: "2026-12-29",
      issueTime: "09:15",
      doctorName,
      doctorDegree,
      fields: { addressedTo: "Whom It May Concern", purpose: "Demo workflow template", clinicalStatement: "", remarks: "" },
      paperSize: "A4",
      orientation: "portrait",
      margins: { top: 12, right: 14, bottom: 12, left: 14 },
      reviewedByDoctor: false,
      version: 1,
      revisions: [],
      isDemoWatermarkRequired: true,
      activity: [{ id: "dact-1", at: nowIso, by: doctorName, action: "Draft created (demo seed)" }],
      createdAt: nowIso,
      updatedAt: nowIso,
      printCount: 0,
    });

    seededDocs.push({
      id: "GDOC-00002",
      documentNumber: "CERT-2026-00002",
      category: "medical_certificate",
      type: "medical_fitness_certificate",
      title: "Medical Fitness Certificate (Awaiting Doctor Decision)",
      status: "Draft",
      language: "en",
      patientId: p1.id,
      patientName: p1.name,
      issueDate: "2026-12-29",
      issueTime: "09:30",
      doctorName,
      doctorDegree,
      fields: { addressedTo: "HR / Administration (Demo)", purpose: "Fitness assessment placeholder", fitnessConclusion: "", clinicalStatement: "" },
      paperSize: "A4",
      orientation: "portrait",
      margins: { top: 12, right: 14, bottom: 12, left: 14 },
      reviewedByDoctor: false,
      version: 1,
      revisions: [],
      isDemoWatermarkRequired: true,
      activity: [{ id: "dact-2", at: nowIso, by: doctorName, action: "Draft created without default fitness decision" }],
      createdAt: nowIso,
      updatedAt: nowIso,
      printCount: 0,
    });
  }

  if (p2) {
    seededDocs.push({
      id: "GDOC-00003",
      documentNumber: "CERT-2026-00003",
      category: "medical_certificate",
      type: "sick_leave_certificate",
      title: "Sick Leave Certificate (Demo Draft)",
      status: "Draft",
      language: "en",
      patientId: p2.id,
      patientName: p2.name,
      issueDate: "2026-12-28",
      issueTime: "10:15",
      doctorName,
      doctorDegree,
      fields: { addressedTo: "Employer / School (Demo)", purpose: "Demo leave date calculation", leaveStartDate: "2026-01-10", leaveEndDate: "2026-01-12", leaveDaysCount: 3, clinicalStatement: "[Doctor to enter clinical statement before finalization — demo record]" },
      paperSize: "A4",
      orientation: "portrait",
      margins: { top: 12, right: 14, bottom: 12, left: 14 },
      reviewedByDoctor: false,
      version: 1,
      revisions: [],
      isDemoWatermarkRequired: true,
      activity: [{ id: "dact-3", at: nowIso, by: doctorName, action: "Draft created (demo seed)" }],
      createdAt: nowIso,
      updatedAt: nowIso,
      printCount: 0,
    });

    const attendanceSnapshot = {
      capturedAt: nowIso,
      capturedBy: doctorName,
      documentNumber: "CERT-2026-00004",
      title: "Medical Attendance Record (Demo)",
      type: "medical_attendance_certificate" as const,
      category: "medical_certificate" as const,
      language: "en" as const,
      issueDate: "2026-12-26",
      issueTime: "11:20",
      patient: { patientId: p2.id, fullName: p2.name, age: p2.age, gender: p2.gender, bloodGroup: p2.bloodGroup, city: p2.city },
      doctorName,
      doctorDegree,
      fields: { addressedTo: "Whom It May Concern", visitDate: "2026-12-26", visitStartTime: "11:00", visitEndTime: "11:20", clinicalStatement: "Demo attendance verification confirming recorded clinic visit slot." },
      letterhead: baseLh,
      typography: baseTypo,
      paperSize: "A4" as const,
      orientation: "portrait" as const,
      margins: { top: 12, right: 14, bottom: 12, left: 14 },
      isDemoWatermarkRequired: true,
    };

    seededDocs.push({
      id: "GDOC-00004",
      documentNumber: "CERT-2026-00004",
      category: "medical_certificate",
      type: "medical_attendance_certificate",
      title: "Medical Attendance Record (Demo)",
      status: "Finalized",
      language: "en",
      patientId: p2.id,
      patientName: p2.name,
      issueDate: "2026-12-26",
      issueTime: "11:20",
      doctorName,
      doctorDegree,
      fields: attendanceSnapshot.fields,
      letterheadSnapshot: baseLh,
      typographySnapshot: baseTypo,
      paperSize: "A4",
      orientation: "portrait",
      margins: { top: 12, right: 14, bottom: 12, left: 14 },
      reviewedByDoctor: true,
      reviewedAt: nowIso,
      finalizedAt: nowIso,
      finalizedBy: doctorName,
      version: 1,
      currentSnapshot: attendanceSnapshot,
      revisions: [],
      isDemoWatermarkRequired: true,
      activity: [{ id: "dact-4", at: nowIso, by: doctorName, action: "Finalized demo attendance record" }],
      createdAt: nowIso,
      updatedAt: nowIso,
      printCount: 0,
    });
  }

  if (p3) {
    seededDocs.push({
      id: "GDOC-00005",
      documentNumber: "REF-2026-00001",
      category: "clinical_letter",
      type: "specialist_referral_letter",
      title: "Specialist Referral Letter (Demo Draft)",
      status: "Draft",
      language: "en",
      patientId: p3.id,
      patientName: p3.name,
      issueDate: "2026-12-27",
      issueTime: "16:10",
      doctorName,
      doctorDegree,
      fields: { recipientId: "REF-DIR-01", recipientName: "Dr. A. Mehta (Demo)", recipientSpecialty: "General Medicine", recipientFacility: "City Care Multi-Specialty Hospital (Demo)", recipientAddress: "Station Road, Rajkot, Gujarat", referralUrgency: "Routine", reasonForReferral: "[Doctor to specify reason for referral — demo placeholder]" },
      paperSize: "A4",
      orientation: "portrait",
      margins: { top: 12, right: 14, bottom: 12, left: 14 },
      reviewedByDoctor: false,
      version: 1,
      revisions: [],
      isDemoWatermarkRequired: false,
      activity: [{ id: "dact-5", at: nowIso, by: doctorName, action: "Created referral draft (demo seed)" }],
      createdAt: nowIso,
      updatedAt: nowIso,
      printCount: 0,
    });

    const invSnapshot = {
      capturedAt: nowIso,
      capturedBy: doctorName,
      documentNumber: "LAB-2026-00001",
      title: "Laboratory Investigation Request (Demo)",
      type: "lab_investigation_request" as const,
      category: "investigation" as const,
      language: "en" as const,
      issueDate: "2026-12-25",
      issueTime: "10:05",
      patient: { patientId: p3.id, fullName: p3.name, age: p3.age, gender: p3.gender, bloodGroup: p3.bloodGroup, city: p3.city },
      doctorName,
      doctorDegree,
      fields: {
        clinicalIndication: "Demo requisition record — verify clinically before ordering.",
        investigationItems: [
          { id: "inv-item-1", name: "CBC (Complete Blood Count)", category: "Hematology", fastingRequired: false, priority: "Routine" as const, sampleType: "EDTA Blood", status: "Requested" as const },
          { id: "inv-item-2", name: "Fasting Blood Sugar (FBS)", category: "Biochemistry", fastingRequired: true, priority: "Routine" as const, sampleType: "Fluoride Plasma", instructions: "8–10 hours overnight fasting (demo note)", status: "Pending" as const },
        ],
      },
      letterhead: baseLh,
      typography: { ...TYPOGRAPHY_PRESETS.compact, colorMode: "monochrome" as const },
      paperSize: "A5" as const,
      orientation: "portrait" as const,
      margins: { top: 8, right: 9, bottom: 8, left: 9 },
      isDemoWatermarkRequired: false,
    };

    seededDocs.push({
      id: "GDOC-00006",
      documentNumber: "LAB-2026-00001",
      category: "investigation",
      type: "lab_investigation_request",
      title: "Laboratory Investigation Request (Demo)",
      status: "Finalized",
      language: "en",
      patientId: p3.id,
      patientName: p3.name,
      issueDate: "2026-12-25",
      issueTime: "10:05",
      doctorName,
      doctorDegree,
      fields: invSnapshot.fields,
      letterheadSnapshot: baseLh,
      typographySnapshot: invSnapshot.typography,
      paperSize: "A5",
      orientation: "portrait",
      margins: invSnapshot.margins,
      reviewedByDoctor: true,
      reviewedAt: nowIso,
      finalizedAt: nowIso,
      finalizedBy: doctorName,
      version: 1,
      currentSnapshot: invSnapshot,
      revisions: [],
      isDemoWatermarkRequired: false,
      activity: [{ id: "dact-6", at: nowIso, by: doctorName, action: "Finalized demo investigation requisition" }],
      createdAt: nowIso,
      updatedAt: nowIso,
      printCount: 0,
    });
  }

  if (p4) {
    const v1Snap = {
      capturedAt: "2026-12-20T10:00:00.000Z",
      capturedBy: doctorName,
      documentNumber: "CERT-2026-00005",
      title: "ગુજરાતી તબીબી પ્રમાણપત્ર (Demo)",
      type: "general_medical_certificate" as const,
      category: "medical_certificate" as const,
      language: "gu" as const,
      issueDate: "2026-12-20",
      issueTime: "10:00",
      patient: { patientId: p4.id, fullName: p4.name, age: p4.age, gender: p4.gender, city: p4.city },
      doctorName,
      doctorDegree,
      fields: { addressedTo: "સંબંધિત અધિકારી", purpose: "ડેમો ચકાસણી", clinicalStatement: "આ એક ડેમો ગુજરાતી દસ્તાવેજ છે. યુનિકોડ પ્રિન્ટ ચકાસણી માટે નમૂનો." },
      letterhead: baseLh,
      typography: baseTypo,
      paperSize: "A4" as const,
      orientation: "portrait" as const,
      margins: { top: 12, right: 14, bottom: 12, left: 14 },
      isDemoWatermarkRequired: true,
    };
    const v2Snap = { ...v1Snap, capturedAt: "2026-12-21T11:30:00.000Z", fields: { ...v1Snap.fields, remarks: "સુધારેલ આવૃત્તિ (v2) — ડેમો નોંધ." } };

    seededDocs.push({
      id: "GDOC-00007",
      documentNumber: "CERT-2026-00005",
      category: "medical_certificate",
      type: "general_medical_certificate",
      title: "ગુજરાતી તબીબી પ્રમાણપત્ર (Demo)",
      status: "Revised",
      language: "gu",
      patientId: p4.id,
      patientName: p4.name,
      issueDate: "2026-12-20",
      issueTime: "10:00",
      doctorName,
      doctorDegree,
      fields: v2Snap.fields,
      letterheadSnapshot: baseLh,
      typographySnapshot: baseTypo,
      paperSize: "A4",
      orientation: "portrait",
      margins: { top: 12, right: 14, bottom: 12, left: 14 },
      reviewedByDoctor: true,
      reviewedAt: "2026-12-21T11:30:00.000Z",
      finalizedAt: "2026-12-21T11:30:00.000Z",
      finalizedBy: doctorName,
      version: 2,
      currentSnapshot: v2Snap,
      revisions: [{ version: 1, revisedAt: "2026-12-21T11:30:00.000Z", revisedBy: doctorName, reason: "Added demo Gujarati remark note", snapshot: v1Snap }],
      isDemoWatermarkRequired: true,
      activity: [
        { id: "dact-7a", at: "2026-12-20T10:00:00.000Z", by: doctorName, action: "Finalized v1" },
        { id: "dact-7b", at: "2026-12-21T11:30:00.000Z", by: doctorName, action: "Created revision v2" },
      ],
      createdAt: "2026-12-20T10:00:00.000Z",
      updatedAt: "2026-12-21T11:30:00.000Z",
      printCount: 0,
    });
  }

  if (p5) {
    const cancelledSnap = {
      capturedAt: "2026-12-18T14:00:00.000Z",
      capturedBy: doctorName,
      documentNumber: "CERT-2026-00006",
      title: "Cancelled Sample Certificate (Demo)",
      type: "patient_visit_certificate" as const,
      category: "medical_certificate" as const,
      language: "en" as const,
      issueDate: "2026-12-18",
      issueTime: "14:00",
      patient: { patientId: p5.id, fullName: p5.name, age: p5.age, gender: p5.gender, city: p5.city },
      doctorName,
      doctorDegree,
      fields: { addressedTo: "Demo Record", visitDate: "2026-12-18", clinicalStatement: "Cancelled demo sample kept for immutable audit history testing." },
      letterhead: baseLh,
      typography: baseTypo,
      paperSize: "A5" as const,
      orientation: "portrait" as const,
      margins: { top: 10, right: 10, bottom: 10, left: 10 },
      isDemoWatermarkRequired: true,
    };

    seededDocs.push({
      id: "GDOC-00008",
      documentNumber: "CERT-2026-00006",
      category: "medical_certificate",
      type: "patient_visit_certificate",
      title: "Cancelled Sample Certificate (Demo)",
      status: "Cancelled",
      language: "en",
      patientId: p5.id,
      patientName: p5.name,
      issueDate: "2026-12-18",
      issueTime: "14:00",
      doctorName,
      doctorDegree,
      fields: cancelledSnap.fields,
      letterheadSnapshot: baseLh,
      typographySnapshot: baseTypo,
      paperSize: "A5",
      orientation: "portrait",
      margins: cancelledSnap.margins,
      reviewedByDoctor: true,
      reviewedAt: "2026-12-18T14:00:00.000Z",
      finalizedAt: "2026-12-18T14:00:00.000Z",
      finalizedBy: doctorName,
      cancelledAt: "2026-12-19T09:10:00.000Z",
      cancelledBy: doctorName,
      cancelReason: "Issued in error during demo walkthrough",
      version: 1,
      currentSnapshot: cancelledSnap,
      revisions: [],
      isDemoWatermarkRequired: true,
      activity: [
        { id: "dact-8a", at: "2026-12-18T14:00:00.000Z", by: doctorName, action: "Finalized v1" },
        { id: "dact-8b", at: "2026-12-19T09:10:00.000Z", by: doctorName, action: "Cancelled", details: "Issued in error during demo walkthrough" },
      ],
      createdAt: "2026-12-18T14:00:00.000Z",
      updatedAt: "2026-12-19T09:10:00.000Z",
      printCount: 0,
    });

    seededDocs.push({
      id: "GDOC-00009",
      documentNumber: "DOC-2026-00001",
      category: "patient_document",
      type: "consultation_summary",
      title: "Consultation Summary (Hindi Example)",
      status: "Draft",
      language: "hi",
      patientId: p5.id,
      patientName: p5.name,
      issueDate: "2026-12-24",
      issueTime: "17:00",
      doctorName,
      doctorDegree,
      fields: {
        clinicalStatement: "यह एक डेमो हिन्दी दस्तावेज़ है। प्रिंट फ़ॉन्ट और लेआउट जांच के लिए नमूना।",
        summarySections: { patientInfo: true, chiefComplaint: false, medicalHistory: false, allergies: true, vitals: false, diagnosis: false, finalizedPrescriptions: false, investigations: false, followUpPlan: true, advice: true, internalNotes: false },
      },
      internalNotes: "PRIVATE INTERNAL NOTE — must never appear in printout or CSV export.",
      paperSize: "A4",
      orientation: "portrait",
      margins: { top: 12, right: 14, bottom: 12, left: 14 },
      reviewedByDoctor: false,
      version: 1,
      revisions: [],
      isDemoWatermarkRequired: false,
      activity: [{ id: "dact-9", at: nowIso, by: doctorName, action: "Created Hindi demo summary draft" }],
      createdAt: nowIso,
      updatedAt: nowIso,
      printCount: 0,
    });
  }

  return {
    generatedDocuments: state.generatedDocuments?.length ? state.generatedDocuments : seededDocs,
    documentTemplates: state.documentTemplates?.length ? state.documentTemplates : buildDefaultClinicalDocTemplates(),
    referralRecipients: state.referralRecipients?.length ? state.referralRecipients : buildDemoReferralRecipients(),
    documentMeta: {
      phase9MigrationVersion: PHASE9_MIGRATION_VERSION,
      processedFinalizationKeys: existingMeta?.processedFinalizationKeys ?? [],
      favouriteDocTypes: existingMeta?.favouriteDocTypes ?? ["general_medical_certificate", "sick_leave_certificate", "specialist_referral_letter", "lab_investigation_request"],
      recentDocTypes: existingMeta?.recentDocTypes ?? [],
      favouriteInvestigationNames: existingMeta?.favouriteInvestigationNames ?? ["CBC (Complete Blood Count)", "Fasting Blood Sugar (FBS)", "Thyroid Profile (T3, T4, TSH)"],
    },
    migrated: true,
  };
}
