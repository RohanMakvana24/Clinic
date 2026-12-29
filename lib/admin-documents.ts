import { clinic } from "./clinic-data";
import type {
  CustomPrintTemplate,
  DocumentCategory,
  DocumentLanguage,
  ExtendedPaperSize,
  GeneratedDocument,
  GeneratedDocumentType,
  GlobalPrintDocKey,
  GlobalPrintSettings,
  LetterheadConfiguration,
  LetterheadPresetKey,
  MarginMm,
  PaperPreset,
  TypographyConfig,
  TypographyPreset,
} from "./admin-documents-types";

export const DEMO_CERTIFICATE_WATERMARK = "DEMO — NOT VALID FOR OFFICIAL USE";

export const DOCUMENT_CATEGORY_META: ReadonlyArray<{
  id: DocumentCategory;
  label: string;
  shortLabel: string;
  description: string;
  prefix: string;
}> = [
  { id: "medical_certificate", label: "Medical Certificates", shortLabel: "Certificates", description: "Doctor-entered medical, fitness, leave, attendance, and workplace certificates.", prefix: "CERT" },
  { id: "clinical_letter", label: "Clinical Letters", shortLabel: "Letters", description: "Specialist referrals, hospital transfers, diagnostic referrals, and clinical letters.", prefix: "REF" },
  { id: "investigation", label: "Investigation Documents", shortLabel: "Investigations", description: "Laboratory test requests, radiology imaging orders, and diagnostic checklists.", prefix: "LAB" },
  { id: "patient_document", label: "Patient Documents", shortLabel: "Patient Docs", description: "Consultation summaries, visit confirmations, and follow-up instruction sheets.", prefix: "DOC" },
  { id: "custom_document", label: "Custom Documents", shortLabel: "Custom", description: "Blank letterhead drafts, custom notices, and administrative clinic letters.", prefix: "LTR" },
];

export type DocumentTypeDefinition = {
  type: GeneratedDocumentType;
  category: DocumentCategory;
  title: string;
  shortTitle: string;
  description: string;
  defaultPaper: ExtendedPaperSize;
  prefix: string;
  requiresDoctorStatement: boolean;
  requiresFitnessDecision?: boolean;
  requiresLeaveDates?: boolean;
  requiresInvestigations?: boolean;
  requiresRecipient?: boolean;
  isCertificate: boolean;
  supportsMultilingual: boolean;
};

export const DOCUMENT_TYPE_CATALOG: ReadonlyArray<DocumentTypeDefinition> = [
  { type: "general_medical_certificate", category: "medical_certificate", title: "General Medical Certificate", shortTitle: "General Medical Cert", description: "Blank structured certificate for doctor-entered medical observations and advice.", defaultPaper: "A4", prefix: "CERT", requiresDoctorStatement: true, isCertificate: true, supportsMultilingual: true },
  { type: "medical_fitness_certificate", category: "medical_certificate", title: "Medical Fitness Certificate", shortTitle: "Fitness Certificate", description: "Requires explicit doctor fitness decision — no conclusion is selected by default.", defaultPaper: "A4", prefix: "CERT", requiresDoctorStatement: true, requiresFitnessDecision: true, isCertificate: true, supportsMultilingual: true },
  { type: "sick_leave_certificate", category: "medical_certificate", title: "Sick Leave / Rest Certificate", shortTitle: "Sick Leave Cert", description: "Calculates inclusive calendar days from manually entered start and end dates.", defaultPaper: "A4", prefix: "CERT", requiresDoctorStatement: true, requiresLeaveDates: true, isCertificate: true, supportsMultilingual: true },
  { type: "medical_attendance_certificate", category: "medical_certificate", title: "Medical Attendance Certificate", shortTitle: "Attendance Cert", description: "Records actual clinic visit date and recorded appointment/visit time.", defaultPaper: "A4", prefix: "CERT", requiresDoctorStatement: false, isCertificate: true, supportsMultilingual: true },
  { type: "school_college_certificate", category: "medical_certificate", title: "School / College Medical Certificate", shortTitle: "School/College Cert", description: "Structured medical leave or attendance note addressed to an educational institution.", defaultPaper: "A4", prefix: "CERT", requiresDoctorStatement: true, isCertificate: true, supportsMultilingual: true },
  { type: "workplace_medical_certificate", category: "medical_certificate", title: "Workplace Medical Certificate", shortTitle: "Workplace Cert", description: "Medical certificate addressed to an employer or HR department.", defaultPaper: "A4", prefix: "CERT", requiresDoctorStatement: true, isCertificate: true, supportsMultilingual: true },
  { type: "return_to_work_certificate", category: "medical_certificate", title: "Return to Work / Resume Duty", shortTitle: "Return to Work", description: "Manual return date and optional duty restrictions entered by the doctor.", defaultPaper: "A4", prefix: "CERT", requiresDoctorStatement: true, isCertificate: true, supportsMultilingual: true },
  { type: "treatment_certificate", category: "medical_certificate", title: "Ongoing Treatment Certificate", shortTitle: "Treatment Cert", description: "Confirms a patient is under clinic care using doctor-entered statements.", defaultPaper: "A4", prefix: "CERT", requiresDoctorStatement: true, isCertificate: true, supportsMultilingual: true },
  { type: "patient_visit_certificate", category: "medical_certificate", title: "Patient Visit Certificate", shortTitle: "Visit Certificate", description: "Formal verification of a recorded clinic consultation date.", defaultPaper: "A5", prefix: "CERT", requiresDoctorStatement: false, isCertificate: true, supportsMultilingual: true },
  { type: "custom_medical_certificate", category: "medical_certificate", title: "Custom Medical Certificate", shortTitle: "Custom Medical Cert", description: "Custom certificate layout retaining required demo watermark and review guards.", defaultPaper: "A4", prefix: "CERT", requiresDoctorStatement: true, isCertificate: true, supportsMultilingual: true },
  { type: "specialist_referral_letter", category: "clinical_letter", title: "Specialist Referral Letter", shortTitle: "Specialist Referral", description: "Structured referral letter with recipient directory, urgency, and clinical summary.", defaultPaper: "A4", prefix: "REF", requiresDoctorStatement: true, requiresRecipient: true, isCertificate: false, supportsMultilingual: true },
  { type: "hospital_referral_letter", category: "clinical_letter", title: "Hospital Referral Letter", shortTitle: "Hospital Referral", description: "Formal referral letter for hospital evaluation or inpatient assessment.", defaultPaper: "A4", prefix: "REF", requiresDoctorStatement: true, requiresRecipient: true, isCertificate: false, supportsMultilingual: true },
  { type: "diagnostic_referral_letter", category: "clinical_letter", title: "Diagnostic Center Referral", shortTitle: "Diagnostic Referral", description: "Referral letter directed to a pathology lab or imaging center.", defaultPaper: "A5", prefix: "REF", requiresDoctorStatement: false, requiresRecipient: true, isCertificate: false, supportsMultilingual: true },
  { type: "doctor_to_doctor_letter", category: "clinical_letter", title: "Doctor-to-Doctor Communication", shortTitle: "Doctor Letter", description: "Peer consultation note sharing relevant history and clinical question.", defaultPaper: "A4", prefix: "REF", requiresDoctorStatement: true, requiresRecipient: true, isCertificate: false, supportsMultilingual: true },
  { type: "clinical_opinion_letter", category: "clinical_letter", title: "Clinical Opinion Request", shortTitle: "Clinical Opinion", description: "Request for secondary specialist opinion based on attached case details.", defaultPaper: "A4", prefix: "REF", requiresDoctorStatement: true, requiresRecipient: true, isCertificate: false, supportsMultilingual: true },
  { type: "general_clinic_letter", category: "clinical_letter", title: "General Clinic Letter", shortTitle: "General Letter", description: "Standard clinic correspondence on Aastha Clinic letterhead.", defaultPaper: "A4", prefix: "LTR", requiresDoctorStatement: true, isCertificate: false, supportsMultilingual: true },
  { type: "lab_investigation_request", category: "investigation", title: "Laboratory Investigation Request", shortTitle: "Lab Request", description: "Requisition form for pathology, blood, urine, thyroid, liver, or kidney tests.", defaultPaper: "A5", prefix: "LAB", requiresDoctorStatement: false, requiresInvestigations: true, isCertificate: false, supportsMultilingual: true },
  { type: "radiology_imaging_request", category: "investigation", title: "Radiology / Imaging Request", shortTitle: "Radiology Request", description: "Request slip for X-Ray, USG, CT, MRI, or ECG studies with clinical indication.", defaultPaper: "A5", prefix: "LAB", requiresDoctorStatement: false, requiresInvestigations: true, isCertificate: false, supportsMultilingual: true },
  { type: "diagnostic_test_checklist", category: "investigation", title: "Diagnostic Test Checklist", shortTitle: "Test Checklist", description: "Patient-friendly printable checklist with fasting and preparation notes.", defaultPaper: "A5", prefix: "LAB", requiresDoctorStatement: false, requiresInvestigations: true, isCertificate: false, supportsMultilingual: true },
  { type: "follow_up_investigation_list", category: "investigation", title: "Follow-up Investigation List", shortTitle: "Follow-up Tests", description: "Track repeat investigations scheduled prior to the next review visit.", defaultPaper: "A5", prefix: "LAB", requiresDoctorStatement: false, requiresInvestigations: true, isCertificate: false, supportsMultilingual: true },
  { type: "custom_test_order", category: "investigation", title: "Custom Test Order", shortTitle: "Custom Order", description: "Flexible diagnostic requisition supporting custom manually entered items.", defaultPaper: "A5", prefix: "LAB", requiresDoctorStatement: false, requiresInvestigations: true, isCertificate: false, supportsMultilingual: true },
  { type: "treatment_summary", category: "patient_document", title: "Treatment Summary", shortTitle: "Treatment Summary", description: "Controlled clinical summary selecting sections explicitly; internal notes excluded.", defaultPaper: "A4", prefix: "DOC", requiresDoctorStatement: false, isCertificate: false, supportsMultilingual: true },
  { type: "consultation_summary", category: "patient_document", title: "Consultation Summary", shortTitle: "Consult Summary", description: "Single-visit handout summarizing doctor-approved findings and follow-up plan.", defaultPaper: "A4", prefix: "DOC", requiresDoctorStatement: false, isCertificate: false, supportsMultilingual: true },
  { type: "visit_confirmation_slip", category: "patient_document", title: "Visit Confirmation Slip", shortTitle: "Visit Confirmation", description: "Compact confirmation of clinic visit date and recorded timing.", defaultPaper: "A5", prefix: "DOC", requiresDoctorStatement: false, isCertificate: false, supportsMultilingual: true },
  { type: "follow_up_instruction_sheet", category: "patient_document", title: "Follow-up Instruction Sheet", shortTitle: "Follow-up Sheet", description: "Clear patient instructions and scheduled next follow-up date.", defaultPaper: "A5", prefix: "DOC", requiresDoctorStatement: false, isCertificate: false, supportsMultilingual: true },
  { type: "medicine_instruction_sheet", category: "patient_document", title: "Medicine Instruction Sheet", shortTitle: "Medicine Sheet", description: "Reuses a finalized prescription to print clear multilingual dosing guidance.", defaultPaper: "A5", prefix: "DOC", requiresDoctorStatement: false, isCertificate: false, supportsMultilingual: true },
  { type: "patient_information_handout", category: "patient_document", title: "Patient Information Handout", shortTitle: "Patient Handout", description: "Structured lifestyle or general clinic care note prepared by the doctor.", defaultPaper: "A4", prefix: "DOC", requiresDoctorStatement: true, isCertificate: false, supportsMultilingual: true },
  { type: "clinic_receipt_summary", category: "patient_document", title: "Clinic Receipt Summary", shortTitle: "Receipt Summary", description: "Non-tax administrative summary of recorded clinic receipts.", defaultPaper: "A5", prefix: "DOC", requiresDoctorStatement: false, isCertificate: false, supportsMultilingual: true },
  { type: "blank_letterhead_document", category: "custom_document", title: "Blank Letterhead Document", shortTitle: "Blank Letterhead", description: "Freeform document printed on digital or pre-printed clinic letterhead.", defaultPaper: "A4", prefix: "LTR", requiresDoctorStatement: true, isCertificate: false, supportsMultilingual: true },
  { type: "custom_notice", category: "custom_document", title: "Custom Clinic Notice", shortTitle: "Clinic Notice", description: "Announcement or clinic notice formatted for waiting room or desk posting.", defaultPaper: "A4", prefix: "LTR", requiresDoctorStatement: true, isCertificate: false, supportsMultilingual: true },
  { type: "custom_clinic_letter", category: "custom_document", title: "Custom Clinic Letter", shortTitle: "Custom Clinic Letter", description: "Rich-text clinic correspondence with safe formatting and placeholders.", defaultPaper: "A4", prefix: "LTR", requiresDoctorStatement: true, isCertificate: false, supportsMultilingual: true },
  { type: "custom_patient_letter", category: "custom_document", title: "Custom Patient Letter", shortTitle: "Custom Patient Letter", description: "Personalized communication linked to a single selected patient record.", defaultPaper: "A4", prefix: "LTR", requiresDoctorStatement: true, isCertificate: false, supportsMultilingual: true },
  { type: "custom_administrative_document", category: "custom_document", title: "Administrative Document", shortTitle: "Admin Document", description: "Internal-free administrative letter or acknowledgement sheet.", defaultPaper: "A4", prefix: "LTR", requiresDoctorStatement: true, isCertificate: false, supportsMultilingual: true },
];

export function getDocumentTypeDef(type: GeneratedDocumentType): DocumentTypeDefinition {
  return DOCUMENT_TYPE_CATALOG.find((d) => d.type === type) ?? DOCUMENT_TYPE_CATALOG[0];
}

export type DocLabelBundle = {
  medicalCertificate: string;
  patientName: string;
  patientId: string;
  ageGender: string;
  date: string;
  refNumber: string;
  addressedTo: string;
  purpose: string;
  subject: string;
  clinicalStatement: string;
  diagnosis: string;
  fitnessStatus: string;
  leavePeriod: string;
  totalDays: string;
  visitDate: string;
  visitTiming: string;
  returnDate: string;
  restrictions: string;
  referredTo: string;
  reasonForReferral: string;
  relevantHistory: string;
  currentTreatment: string;
  clinicalQuestion: string;
  investigationsTitle: string;
  fastingNote: string;
  followUpDate: string;
  remarks: string;
  doctorSignature: string;
  patientSignature: string;
  preparedByClinic: string;
  pageLabel: string;
  cancelledStamp: string;
  draftStamp: string;
  daysWord: string;
};

export const DOC_LABELS: Record<DocumentLanguage, DocLabelBundle> = {
  en: { medicalCertificate: "Medical Certificate", patientName: "Patient Name", patientId: "Patient ID", ageGender: "Age / Gender", date: "Date", refNumber: "Document No.", addressedTo: "To", purpose: "Purpose", subject: "Subject", clinicalStatement: "Doctor's Statement", diagnosis: "Clinical Diagnosis", fitnessStatus: "Fitness Assessment", leavePeriod: "Leave Period", totalDays: "Total Days (Inclusive)", visitDate: "Date of Visit", visitTiming: "Visit Timing", returnDate: "Expected Return Date", restrictions: "Duty Restrictions / Notes", referredTo: "Referred To", reasonForReferral: "Reason for Referral", relevantHistory: "Relevant Clinical History", currentTreatment: "Current Treatment", clinicalQuestion: "Specific Question / Request", investigationsTitle: "Requested Investigations", fastingNote: "Fasting", followUpDate: "Next Follow-up", remarks: "Additional Remarks", doctorSignature: "Authorized Doctor Signature & Stamp", patientSignature: "Patient / Attendant Signature", preparedByClinic: "Issued from Aastha Clinic (Demo Record)", pageLabel: "Page", cancelledStamp: "CANCELLED", draftStamp: "DRAFT", daysWord: "day(s)" },
  gu: { medicalCertificate: "તબીબી પ્રમાણપત્ર", patientName: "દર્દીનું નામ", patientId: "દર્દી આઈડી", ageGender: "ઉંમર / જાતિ", date: "તારીખ", refNumber: "દસ્તાવેજ નં.", addressedTo: "પ્રતિ", purpose: "હેતુ", subject: "વિષય", clinicalStatement: "ડૉક્ટરનું નિવેદન", diagnosis: "તબીબી નિદાન", fitnessStatus: "તંદુરસ્તી મૂલ્યાંકન", leavePeriod: "આરામ / રજાનો સમયગાળો", totalDays: "કુલ દિવસો", visitDate: "મુલાકાતની તારીખ", visitTiming: "મુલાકાતનો સમય", returnDate: "ફરી હાજર થવાની તારીખ", restrictions: "સૂચનાઓ / મર્યાદાઓ", referredTo: "રેફર કરેલ", reasonForReferral: "રેફરનું કારણ", relevantHistory: "સંબંધિત તબીબી ઇતિહાસ", currentTreatment: "ચાલુ સારવાર", clinicalQuestion: "વિશેષ પ્રશ્ન / વિનંતી", investigationsTitle: "જરૂરી તપાસ યાદી", fastingNote: "ખાલી પેટે", followUpDate: "આગામી મુલાકાત", remarks: "વધારાની નોંધ", doctorSignature: "ડૉક્ટરની સહી અને સિક્કો", patientSignature: "દર્દીની સહી", preparedByClinic: "આસ્થા ક્લીનીક (ડેમો દસ્તાવેજ)", pageLabel: "પાનું", cancelledStamp: "રદ કરેલ", draftStamp: "ડ્રાફ્ટ", daysWord: "દિવસ" },
  hi: { medicalCertificate: "चिकित्सा प्रमाण पत्र", patientName: "रोगी का नाम", patientId: "रोगी आईडी", ageGender: "आयु / लिंग", date: "दिनांक", refNumber: "दस्तावेज़ क्र.", addressedTo: "प्रति", purpose: "उद्देश्य", subject: "विषय", clinicalStatement: "चिकित्सक का विवरण", diagnosis: "चिकित्सकीय निदान", fitnessStatus: "फिटनेस आकलन", leavePeriod: "अवकाश अवधि", totalDays: "कुल दिन", visitDate: "भेंट की तिथि", visitTiming: "भेंट का समय", returnDate: "वापसी तिथि", restrictions: "निर्देश / प्रतिबंध", referredTo: "रेफर किया गया", reasonForReferral: "रेफर करने का कारण", relevantHistory: "संबंधित चिकित्सा इतिहास", currentTreatment: "वर्तमान उपचार", clinicalQuestion: "विशेष प्रश्न / अनुरोध", investigationsTitle: "निर्धारित जांचें", fastingNote: "खाली पेट", followUpDate: "अगली जांच तिथि", remarks: "अतिरिक्त टिप्पणी", doctorSignature: "चिकित्सक के हस्ताक्षर एवं मुहर", patientSignature: "रोगी के हस्ताक्षर", preparedByClinic: "आस्था क्लिनिक (डेमो दस्तावेज़)", pageLabel: "पृष्ठ", cancelledStamp: "रद्द", draftStamp: "ड्राफ्ट", daysWord: "दिन" },
};

export const DOCUMENT_LANGUAGE_OPTIONS: ReadonlyArray<{ value: DocumentLanguage; label: string; nativeLabel: string }> = [
  { value: "en", label: "English", nativeLabel: "English" },
  { value: "gu", label: "Gujarati", nativeLabel: "ગુજરાતી" },
  { value: "hi", label: "Hindi", nativeLabel: "हिन्दी" },
];

export type InvestigationCatalogItem = {
  name: string;
  category: "Hematology" | "Biochemistry" | "Blood" | "Urine" | "Pathology" | "Thyroid" | "Liver" | "Kidney" | "Radiology" | "Other";
  sampleType: string;
  defaultFasting: boolean;
};

export const INVESTIGATION_CATALOG: ReadonlyArray<InvestigationCatalogItem> = [
  { name: "CBC (Complete Blood Count)", category: "Hematology", sampleType: "EDTA Blood", defaultFasting: false },
  { name: "ESR (Erythrocyte Sedimentation Rate)", category: "Hematology", sampleType: "EDTA Blood", defaultFasting: false },
  { name: "Hemoglobin (Hb)", category: "Hematology", sampleType: "EDTA Blood", defaultFasting: false },
  { name: "Platelet Count", category: "Hematology", sampleType: "EDTA Blood", defaultFasting: false },
  { name: "Fasting Blood Sugar (FBS)", category: "Biochemistry", sampleType: "Fluoride Plasma", defaultFasting: true },
  { name: "Post-Prandial Blood Sugar (PP2BS)", category: "Biochemistry", sampleType: "Fluoride Plasma", defaultFasting: false },
  { name: "HbA1c", category: "Biochemistry", sampleType: "EDTA Blood", defaultFasting: false },
  { name: "Lipid Profile", category: "Biochemistry", sampleType: "Serum", defaultFasting: true },
  { name: "Vitamin D (25-OH)", category: "Blood", sampleType: "Serum", defaultFasting: false },
  { name: "Vitamin B12", category: "Blood", sampleType: "Serum", defaultFasting: false },
  { name: "Serum Iron & Ferritin", category: "Blood", sampleType: "Serum", defaultFasting: true },
  { name: "CRP (Quantitative)", category: "Blood", sampleType: "Serum", defaultFasting: false },
  { name: "TSH (Thyroid Stimulating Hormone)", category: "Thyroid", sampleType: "Serum", defaultFasting: false },
  { name: "Thyroid Profile (T3, T4, TSH)", category: "Thyroid", sampleType: "Serum", defaultFasting: false },
  { name: "Liver Function Test (LFT)", category: "Liver", sampleType: "Serum", defaultFasting: false },
  { name: "SGPT / ALT", category: "Liver", sampleType: "Serum", defaultFasting: false },
  { name: "Kidney Function Test (RFT / KFT)", category: "Kidney", sampleType: "Serum", defaultFasting: false },
  { name: "Serum Creatinine", category: "Kidney", sampleType: "Serum", defaultFasting: false },
  { name: "Uric Acid", category: "Kidney", sampleType: "Serum", defaultFasting: false },
  { name: "Urine Routine & Microscopy", category: "Urine", sampleType: "Mid-stream Urine", defaultFasting: false },
  { name: "Urine Culture & Sensitivity", category: "Urine", sampleType: "Sterile Urine", defaultFasting: false },
  { name: "Stool Routine & Microscopy", category: "Pathology", sampleType: "Stool", defaultFasting: false },
  { name: "Chest X-Ray (PA View)", category: "Radiology", sampleType: "Imaging", defaultFasting: false },
  { name: "USG Abdomen & Pelvis", category: "Radiology", sampleType: "Imaging", defaultFasting: true },
  { name: "USG KUB", category: "Radiology", sampleType: "Imaging", defaultFasting: false },
  { name: "ECG (12-Lead)", category: "Radiology", sampleType: "Cardiac Trace", defaultFasting: false },
  { name: "CT Scan (Specify Region)", category: "Radiology", sampleType: "Imaging", defaultFasting: false },
  { name: "MRI (Specify Region)", category: "Radiology", sampleType: "Imaging", defaultFasting: false },
  { name: "Serum Electrolytes (Na, K, Cl)", category: "Other", sampleType: "Serum", defaultFasting: false },
  { name: "Serum Calcium", category: "Other", sampleType: "Serum", defaultFasting: false },
];

export const SUPPORTED_PLACEHOLDERS: ReadonlyArray<{ token: string; label: string; sample: string }> = [
  { token: "{{patient_name}}", label: "Patient Full Name", sample: "Meera Patel" },
  { token: "{{patient_id}}", label: "Patient ID", sample: "P-00012" },
  { token: "{{patient_age}}", label: "Age", sample: "34" },
  { token: "{{patient_gender}}", label: "Gender", sample: "Female" },
  { token: "{{patient_phone}}", label: "Phone Number", sample: "+91 98765 00000" },
  { token: "{{date}}", label: "Document Date", sample: "29 Dec 2026" },
  { token: "{{doctor_name}}", label: "Doctor Name", sample: "Dr. Vijay J. Sagar" },
  { token: "{{clinic_name}}", label: "Clinic Name", sample: "Aastha Clinic" },
  { token: "{{visit_date}}", label: "Visit Date", sample: "29 Dec 2026" },
  { token: "{{document_number}}", label: "Document Number", sample: "CERT-2026-00001" },
  { token: "{{leave_start_date}}", label: "Leave Start Date", sample: "10 Jan 2026" },
  { token: "{{leave_end_date}}", label: "Leave End Date", sample: "12 Jan 2026" },
  { token: "{{leave_days}}", label: "Leave Days (Inclusive)", sample: "3" },
  { token: "{{follow_up_date}}", label: "Follow-up Date", sample: "15 Jan 2026" },
  { token: "{{recipient_name}}", label: "Recipient Name", sample: "Dr. A. Mehta" },
];

export type PlaceholderContext = {
  patient_name?: string;
  patient_id?: string;
  patient_age?: string | number;
  patient_gender?: string;
  patient_phone?: string;
  date?: string;
  doctor_name?: string;
  clinic_name?: string;
  visit_date?: string;
  document_number?: string;
  leave_start_date?: string;
  leave_end_date?: string;
  leave_days?: string | number | null;
  follow_up_date?: string;
  recipient_name?: string;
};

export function resolveDocumentPlaceholders(
  input: string,
  ctx: PlaceholderContext,
): { resolved: string; missingTokens: string[]; usedTokens: string[] } {
  const missingTokens: string[] = [];
  const usedTokens: string[] = [];
  const resolved = input.replace(/\{\{([a-z0-9_]+)\}\}/gi, (match, rawKey: string) => {
    const key = rawKey.toLowerCase() as keyof PlaceholderContext;
    if (!usedTokens.includes(match)) usedTokens.push(match);
    const val = ctx[key];
    if (val === undefined || val === null || String(val).trim() === "") {
      if (!missingTokens.includes(match)) missingTokens.push(match);
      return match;
    }
    return String(val);
  });
  return { resolved, missingTokens, usedTokens };
}

export function stripResolvedPlaceholdersForTemplate(
  text: string,
  patient?: { fullName?: string; id?: string; phone?: string; age?: number },
  docNumber?: string,
): string {
  let out = text || "";
  if (docNumber && docNumber.trim()) {
    out = out.split(docNumber.trim()).join("{{document_number}}");
  }
  if (patient?.fullName && patient.fullName.trim().length > 2) {
    const escaped = patient.fullName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(escaped, "gi"), "{{patient_name}}");
  }
  if (patient?.id && patient.id.trim().length > 2) {
    out = out.split(patient.id.trim()).join("{{patient_id}}");
  }
  if (patient?.phone && patient.phone.trim().length >= 6) {
    const digits = patient.phone.replace(/\D/g, "").slice(-10);
    if (digits.length === 10) {
      out = out.replace(new RegExp(`\\+?91[\\s-]?${digits.slice(0, 5)}[\\s-]?${digits.slice(5)}`, "g"), "{{patient_phone}}");
      out = out.split(patient.phone.trim()).join("{{patient_phone}}");
      out = out.split(digits).join("{{patient_phone}}");
    }
  }
  return out;
}

const ALLOWED_TAGS = new Set(["b", "strong", "i", "em", "u", "p", "br", "ul", "ol", "li", "h3", "h4", "table", "thead", "tbody", "tr", "th", "td"]);

export function sanitizeDocumentHtml(raw: string): string {
  if (!raw) return "";
  let clean = raw
    .replace(/<(script|style|iframe|object|embed|svg|math|noscript)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\b(on[a-z]+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src|action|formaction)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  clean = clean.replace(/<\/?([a-z0-9]+)[^>]*>/gi, (match, tagName: string) => {
    const lower = tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(lower)) return "";
    const isClosing = match.startsWith("</");
    if (lower === "br") return isClosing ? "" : "<br />";
    return isClosing ? `</${lower}>` : `<${lower}>`;
  });
  return clean.trim();
}

export function stripHtmlToPlainText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|h3|h4|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function calculateInclusiveDays(startISO?: string, endISO?: string): { days: number | null; error?: string } {
  if (!startISO || !endISO) return { days: null };
  const sMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startISO.trim());
  const eMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endISO.trim());
  if (!sMatch || !eMatch) return { days: null, error: "Enter valid YYYY-MM-DD start and end dates." };
  const startUtc = Date.UTC(Number(sMatch[1]), Number(sMatch[2]) - 1, Number(sMatch[3]));
  const endUtc = Date.UTC(Number(eMatch[1]), Number(eMatch[2]) - 1, Number(eMatch[3]));
  if (endUtc < startUtc) return { days: null, error: "End date cannot be earlier than start date." };
  const diffDays = Math.round((endUtc - startUtc) / 86_400_000) + 1;
  if (diffDays > 366) return { days: null, error: "Leave range exceeds 366 days. Please verify dates." };
  return { days: diffDays };
}

export function nextDocumentNumber(prefix: string, existingNumbers: string[], year?: number): string {
  const yr = year ?? new Date().getFullYear();
  const re = new RegExp(`^${prefix}-${yr}-(\\d+)$`);
  let max = 0;
  for (const num of existingNumbers) {
    const m = re.exec(num);
    if (m) {
      const n = Number.parseInt(m[1], 10);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return `${prefix}-${yr}-${String(max + 1).padStart(5, "0")}`;
}

export function validateDocumentForFinalization(
  doc: Pick<GeneratedDocument, "type" | "patientId" | "issueDate" | "fields" | "reviewedByDoctor">,
): { ok: boolean; errors: string[] } {
  const def = getDocumentTypeDef(doc.type);
  const errors: string[] = [];
  if (!doc.patientId || !doc.patientId.trim()) errors.push("Select a patient before finalizing this document.");
  if (!doc.issueDate || !/^\d{4}-\d{2}-\d{2}$/.test(doc.issueDate)) errors.push("Enter a valid document issue date.");
  if (def.requiresDoctorStatement) {
    const stmt = (
      doc.fields.clinicalStatement ||
      doc.fields.reasonForReferral ||
      doc.fields.bodyPlainText ||
      stripHtmlToPlainText(doc.fields.bodyHtml || "")
    ).trim();
    if (stmt.length < 5) errors.push("Doctor must manually enter the clinical statement or document body.");
  }
  if (def.requiresFitnessDecision) {
    if (!doc.fields.fitnessConclusion) {
      errors.push("Select an explicit fitness conclusion (no default is chosen automatically).");
    } else if (doc.fields.fitnessConclusion === "Custom" && !(doc.fields.fitnessCustomText || "").trim()) {
      errors.push("Enter the custom fitness statement.");
    }
  }
  if (def.requiresLeaveDates) {
    if (!doc.fields.leaveStartDate || !doc.fields.leaveEndDate) {
      errors.push("Enter both leave start and end dates.");
    } else {
      const calc = calculateInclusiveDays(doc.fields.leaveStartDate, doc.fields.leaveEndDate);
      if (calc.error || !calc.days) errors.push(calc.error ?? "Invalid leave date range.");
    }
  }
  if (def.requiresInvestigations && (!doc.fields.investigationItems || doc.fields.investigationItems.length === 0)) {
    errors.push("Add at least one investigation item.");
  }
  if (def.requiresRecipient && !(doc.fields.recipientName || "").trim()) {
    errors.push("Specify a referral recipient.");
  }
  if (!doc.reviewedByDoctor) errors.push("Confirm doctor review before finalizing.");
  return { ok: errors.length === 0, errors };
}

export const EXTENDED_PAPER_DIMENSIONS: Record<Exclude<ExtendedPaperSize, "CUSTOM">, { label: string; widthMm: number; heightMm: number }> = {
  A4: { label: "A4 (210 × 297 mm)", widthMm: 210, heightMm: 297 },
  A5: { label: "A5 (148 × 210 mm)", widthMm: 148, heightMm: 210 },
  A6: { label: "A6 (105 × 148 mm)", widthMm: 105, heightMm: 148 },
  THERMAL_80: { label: "80mm Thermal Roll", widthMm: 80, heightMm: 220 },
  THERMAL_58: { label: "58mm Thermal Roll", widthMm: 58, heightMm: 200 },
  CARD_CR80: { label: "CR80 ID Card (85.6 × 53.98 mm)", widthMm: 85.6, heightMm: 53.98 },
};

export function getExtendedPaperMm(
  paperSize: ExtendedPaperSize,
  orientation: "portrait" | "landscape",
  customWidthMm?: number,
  customHeightMm?: number,
): { widthMm: number; heightMm: number } {
  const base =
    paperSize === "CUSTOM"
      ? { widthMm: Math.max(40, Math.min(420, customWidthMm ?? 210)), heightMm: Math.max(40, Math.min(594, customHeightMm ?? 297)) }
      : EXTENDED_PAPER_DIMENSIONS[paperSize];
  if (paperSize === "THERMAL_80" || paperSize === "THERMAL_58") return { widthMm: base.widthMm, heightMm: base.heightMm };
  if (paperSize === "CARD_CR80") {
    return orientation === "landscape" ? { widthMm: 85.6, heightMm: 53.98 } : { widthMm: 53.98, heightMm: 85.6 };
  }
  return orientation === "landscape" ? { widthMm: base.heightMm, heightMm: base.widthMm } : { widthMm: base.widthMm, heightMm: base.heightMm };
}

export function getPrintableAreaMm(widthMm: number, heightMm: number, margins: MarginMm): { widthMm: number; heightMm: number; warning?: string } {
  const pw = Math.max(0, widthMm - margins.left - margins.right);
  const ph = Math.max(0, heightMm - margins.top - margins.bottom);
  let warning: string | undefined;
  if (pw < 40 || ph < 30) {
    warning = "Printable area is unusually narrow. Reduce page margins to prevent clipping.";
  } else if (margins.top < 3 || margins.bottom < 3 || margins.left < 3 || margins.right < 3) {
    warning = "Margins below 3 mm may clip on standard office laser/inkjet printers.";
  }
  return { widthMm: Math.round(pw * 10) / 10, heightMm: Math.round(ph * 10) / 10, warning };
}

export const TYPOGRAPHY_PRESETS: Record<TypographyPreset, TypographyConfig> = {
  compact: { preset: "compact", fontFamily: "noto", headingSizePt: 13, bodySizePt: 9.5, labelSizePt: 8, lineHeight: 1.4, paragraphSpacingPt: 5, sectionSpacingPt: 10, tableRowPaddingPx: 4, colorMode: "color" },
  standard: { preset: "standard", fontFamily: "noto", headingSizePt: 15, bodySizePt: 10.5, labelSizePt: 8.5, lineHeight: 1.55, paragraphSpacingPt: 8, sectionSpacingPt: 14, tableRowPaddingPx: 7, colorMode: "color" },
  large: { preset: "large", fontFamily: "noto", headingSizePt: 18, bodySizePt: 12, labelSizePt: 9.5, lineHeight: 1.65, paragraphSpacingPt: 10, sectionSpacingPt: 18, tableRowPaddingPx: 9, colorMode: "color" },
};

export const FONT_FAMILY_STACKS: Record<TypographyConfig["fontFamily"], string> = {
  system: `"Noto Sans Gujarati", "Noto Sans Devanagari", system-ui, -apple-system, sans-serif`,
  noto: `var(--font-figtree), var(--font-anek-gujarati-brand), "Noto Sans Gujarati", "Noto Sans Devanagari", "Noto Sans", system-ui, sans-serif`,
  serif: `Georgia, "Noto Serif Gujarati", "Noto Serif Devanagari", "Times New Roman", serif`,
  mono: `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`,
};

export function createDefaultLetterhead(overrides?: Partial<LetterheadConfiguration>): LetterheadConfiguration {
  return {
    id: "lh-default-aastha",
    name: "Aastha Clinic Standard",
    layoutMode: "logo_left",
    showLogo: true,
    useCustomLogo: false,
    logoSizePx: 46,
    logoAlign: "left",
    clinicName: "Aastha Clinic",
    clinicNameGu: "આસ્થા ક્લીનીક",
    tagline: "Classical Homeopathy & Family Care",
    doctorName: clinic.doctor,
    qualification: clinic.degree,
    registrationLabel: "",
    address: clinic.address,
    phone: clinic.phone || "",
    email: "",
    website: "",
    timingsLine: `${clinic.weekdays} | ${clinic.sunday}`,
    accentColor: "#046c4b",
    borderStyle: "solid",
    prePrintedHeaderMm: 34,
    prePrintedFooterMm: 18,
    offsetTopMm: 0,
    offsetLeftMm: 0,
    offsetRightMm: 0,
    offsetBottomMm: 0,
    footerText: "Aastha Clinic — Demo Document Record (Verify physically before official use)",
    showSignatureSpace: true,
    signatureLabel: "Doctor's Signature & Stamp",
    signatureHeightMm: 18,
    showPageNumbers: true,
    showPrintDate: true,
    showDocumentRefQr: true,
    showDocumentBarcode: false,
    showDraftWatermark: true,
    ...overrides,
  };
}

export const DEFAULT_PAPER_PRESETS: PaperPreset[] = [
  { id: "preset-a4-standard", name: "Standard A4 Printer", paperSize: "A4", orientation: "portrait", margins: { top: 12, right: 12, bottom: 12, left: 12 }, prePrintedLetterhead: false, prePrintedHeaderMm: 0, prePrintedFooterMm: 0, offsetTopMm: 0, offsetLeftMm: 0, colorMode: "color", description: "Office laser/inkjet A4 portrait with balanced 12 mm margins." },
  { id: "preset-a5-rx", name: "A5 Prescription Printer", paperSize: "A5", orientation: "portrait", margins: { top: 8, right: 8, bottom: 8, left: 8 }, prePrintedLetterhead: false, prePrintedHeaderMm: 0, prePrintedFooterMm: 0, offsetTopMm: 0, offsetLeftMm: 0, colorMode: "color", description: "Half-sheet A5 portrait for prescriptions, referrals, and lab requests." },
  { id: "preset-thermal-80", name: "80mm Thermal Printer", paperSize: "THERMAL_80", orientation: "portrait", margins: { top: 4, right: 4, bottom: 4, left: 4 }, prePrintedLetterhead: false, prePrintedHeaderMm: 0, prePrintedFooterMm: 0, offsetTopMm: 0, offsetLeftMm: 0, colorMode: "monochrome", description: "Monochrome receipt & token roll (80 mm width)." },
  { id: "preset-thermal-58", name: "58mm Thermal Printer", paperSize: "THERMAL_58", orientation: "portrait", margins: { top: 3, right: 3, bottom: 3, left: 3 }, prePrintedLetterhead: false, prePrintedHeaderMm: 0, prePrintedFooterMm: 0, offsetTopMm: 0, offsetLeftMm: 0, colorMode: "monochrome", description: "Compact monochrome thermal roll (58 mm width)." },
  { id: "preset-preprinted-a4", name: "Pre-printed Letterhead", paperSize: "A4", orientation: "portrait", margins: { top: 8, right: 12, bottom: 8, left: 12 }, prePrintedLetterhead: true, prePrintedHeaderMm: 36, prePrintedFooterMm: 20, offsetTopMm: 0, offsetLeftMm: 0, colorMode: "monochrome", description: "Hides digital header/footer and reserves top/bottom mm for physical stationery." },
  { id: "preset-cr80-card", name: "Patient ID Card (CR80)", paperSize: "CARD_CR80", orientation: "landscape", margins: { top: 0, right: 0, bottom: 0, left: 0 }, prePrintedLetterhead: false, prePrintedHeaderMm: 0, prePrintedFooterMm: 0, offsetTopMm: 0, offsetLeftMm: 0, colorMode: "color", description: "Standard wallet ID card (85.6 × 53.98 mm)." },
];

export const DEFAULT_GLOBAL_PRINT_SETTINGS: GlobalPrintSettings = {
  defaultLanguage: "en",
  defaultColorMode: "color",
  defaultCopies: 1,
  defaultPaperPresetId: "preset-a4-standard",
  showPrintDateByDefault: true,
  showPageNumbersByDefault: true,
  includeQrByDefault: true,
  includeBarcodeByDefault: false,
  excludeInternalNotesByDefault: true,
  showPrePrintedGuidesInPreview: true,
  prePrintedProfiles: {
    prescription: { enabled: false, headerMm: 34, footerMm: 18, offsetTopMm: 0, offsetBottomMm: 0, offsetLeftMm: 0, offsetRightMm: 0, showReferenceNote: true },
    certificate: { enabled: false, headerMm: 36, footerMm: 20, offsetTopMm: 0, offsetBottomMm: 0, offsetLeftMm: 0, offsetRightMm: 0, showReferenceNote: true },
    case_paper: { enabled: false, headerMm: 30, footerMm: 16, offsetTopMm: 0, offsetBottomMm: 0, offsetLeftMm: 0, offsetRightMm: 0, showReferenceNote: true },
    invoice: { enabled: false, headerMm: 32, footerMm: 16, offsetTopMm: 0, offsetBottomMm: 0, offsetLeftMm: 0, offsetRightMm: 0, showReferenceNote: true },
    blank_letterhead: { enabled: true, headerMm: 36, footerMm: 20, offsetTopMm: 0, offsetBottomMm: 0, offsetLeftMm: 0, offsetRightMm: 0, showReferenceNote: true },
  },
  perDocumentDefaults: {
    patient_id_card: { paperPresetId: "preset-cr80-card", copies: 1, colorMode: "color" },
    registration_slip: { paperPresetId: "preset-thermal-80", copies: 1, colorMode: "monochrome" },
    token_slip: { paperPresetId: "preset-thermal-80", copies: 1, colorMode: "monochrome" },
    appointment_slip: { paperPresetId: "preset-a5-rx", copies: 1, colorMode: "color" },
    case_paper: { paperPresetId: "preset-a4-standard", copies: 1, colorMode: "color", prePrintedKey: "case_paper" },
    prescription: { paperPresetId: "preset-a5-rx", copies: 1, colorMode: "color", prePrintedKey: "prescription" },
    invoice: { paperPresetId: "preset-a4-standard", copies: 1, colorMode: "color", prePrintedKey: "invoice" },
    payment_receipt: { paperPresetId: "preset-a5-rx", copies: 1, colorMode: "monochrome" },
    medical_certificate: { paperPresetId: "preset-a4-standard", copies: 1, colorMode: "color", prePrintedKey: "certificate" },
    referral_letter: { paperPresetId: "preset-a4-standard", copies: 1, colorMode: "color", prePrintedKey: "blank_letterhead" },
    investigation_request: { paperPresetId: "preset-a5-rx", copies: 1, colorMode: "monochrome" },
    clinical_summary: { paperPresetId: "preset-a4-standard", copies: 1, colorMode: "color" },
  },
  updatedAt: "2026-12-29T00:00:00.000Z",
};

export const PRE_PRINTED_PROFILE_LABELS: Record<LetterheadPresetKey, string> = {
  prescription: "Prescription Pad",
  certificate: "Medical Certificate Stationery",
  case_paper: "Case Paper Pad",
  invoice: "Billing / Invoice Stationery",
  blank_letterhead: "Blank Clinic Letterhead",
};

export const GLOBAL_PRINT_DOC_LABELS: Record<GlobalPrintDocKey, string> = {
  patient_id_card: "Patient ID Card",
  registration_slip: "Registration Slip",
  token_slip: "Queue Token Slip",
  appointment_slip: "Appointment Slip",
  case_paper: "Case Paper",
  prescription: "Prescription",
  invoice: "Invoice",
  payment_receipt: "Payment Receipt",
  medical_certificate: "Medical Certificate",
  referral_letter: "Referral Letter",
  investigation_request: "Investigation Request",
  clinical_summary: "Clinical Summary",
};

export const DEFAULT_CUSTOM_PRINT_TEMPLATES: CustomPrintTemplate[] = [
  {
    id: "ctpl-cert-a4",
    name: "Standard Medical Certificate (A4)",
    category: "certificates",
    docTypeKey: "general_medical_certificate",
    description: "Clean A4 emerald letterhead with blank signature block and unremovable demo watermark.",
    paperSize: "A4",
    orientation: "portrait",
    margins: { top: 12, right: 14, bottom: 12, left: 14 },
    letterhead: createDefaultLetterhead({ name: "Aastha Certificate Letterhead" }),
    typography: { ...TYPOGRAPHY_PRESETS.standard },
    sections: [
      { id: "header", label: "Letterhead & Clinic Info", visible: true, order: 0 },
      { id: "meta", label: "Document Number & Date", visible: true, order: 1 },
      { id: "patient", label: "Patient Identification", visible: true, order: 2 },
      { id: "body", label: "Certificate Content", visible: true, order: 3 },
      { id: "signature", label: "Doctor Signature Space", visible: true, order: 4 },
      { id: "footer", label: "Footer & Reference QR", visible: true, order: 5 },
    ],
    language: "en",
    isDefault: true,
    isSystem: true,
    archived: false,
    version: 1,
    updatedAt: "2026-12-29T00:00:00.000Z",
  },
  {
    id: "ctpl-cert-preprinted",
    name: "Pre-printed Certificate Stationery (A4)",
    category: "certificates",
    docTypeKey: "general_medical_certificate",
    description: "Hides digital header/footer and reserves top 36 mm / bottom 20 mm for pre-printed pads.",
    paperSize: "A4",
    orientation: "portrait",
    margins: { top: 8, right: 14, bottom: 8, left: 14 },
    letterhead: createDefaultLetterhead({ id: "lh-preprinted-cert", name: "Pre-printed Certificate", layoutMode: "pre_printed", presetKey: "certificate", prePrintedHeaderMm: 36, prePrintedFooterMm: 20 }),
    typography: { ...TYPOGRAPHY_PRESETS.standard, colorMode: "monochrome" },
    sections: [
      { id: "header", label: "Letterhead Reserved Space", visible: true, order: 0 },
      { id: "meta", label: "Document Number & Date", visible: true, order: 1 },
      { id: "patient", label: "Patient Identification", visible: true, order: 2 },
      { id: "body", label: "Certificate Content", visible: true, order: 3 },
      { id: "signature", label: "Doctor Signature Space", visible: true, order: 4 },
      { id: "footer", label: "Reserved Footer Space", visible: true, order: 5 },
    ],
    language: "en",
    isDefault: false,
    isSystem: true,
    archived: false,
    version: 1,
    updatedAt: "2026-12-29T00:00:00.000Z",
  },
  {
    id: "ctpl-ref-a4",
    name: "Specialist Referral Letter (A4)",
    category: "referrals",
    docTypeKey: "specialist_referral_letter",
    description: "Formal referral letter layout with recipient card and clinical summary sections.",
    paperSize: "A4",
    orientation: "portrait",
    margins: { top: 12, right: 14, bottom: 12, left: 14 },
    letterhead: createDefaultLetterhead({ id: "lh-ref-a4", name: "Referral Letterhead", layoutMode: "doctor_left" }),
    typography: { ...TYPOGRAPHY_PRESETS.standard },
    sections: [
      { id: "header", label: "Letterhead & Clinic Info", visible: true, order: 0 },
      { id: "meta", label: "Document Number & Date", visible: true, order: 1 },
      { id: "patient", label: "Patient Identification", visible: true, order: 2 },
      { id: "body", label: "Referral Content", visible: true, order: 3 },
      { id: "signature", label: "Doctor Signature Space", visible: true, order: 4 },
      { id: "footer", label: "Footer & Reference QR", visible: true, order: 5 },
    ],
    language: "en",
    isDefault: true,
    isSystem: true,
    archived: false,
    version: 1,
    updatedAt: "2026-12-29T00:00:00.000Z",
  },
  {
    id: "ctpl-lab-a5",
    name: "Investigation Requisition (A5)",
    category: "clinical",
    docTypeKey: "lab_investigation_request",
    description: "Compact monochrome A5 lab & radiology order slip optimized for crisp ink savings.",
    paperSize: "A5",
    orientation: "portrait",
    margins: { top: 8, right: 9, bottom: 8, left: 9 },
    letterhead: createDefaultLetterhead({ id: "lh-lab-a5", name: "Compact Lab Header", layoutMode: "minimal_text", showLogo: true, logoSizePx: 32, signatureHeightMm: 12 }),
    typography: { ...TYPOGRAPHY_PRESETS.compact, colorMode: "monochrome" },
    sections: [
      { id: "header", label: "Letterhead & Clinic Info", visible: true, order: 0 },
      { id: "meta", label: "Document Number & Date", visible: true, order: 1 },
      { id: "patient", label: "Patient Identification", visible: true, order: 2 },
      { id: "body", label: "Investigation Checklist", visible: true, order: 3 },
      { id: "signature", label: "Doctor Signature Space", visible: true, order: 4 },
      { id: "footer", label: "Footer & Reference QR", visible: true, order: 5 },
    ],
    language: "en",
    isDefault: true,
    isSystem: true,
    archived: false,
    version: 1,
    updatedAt: "2026-12-29T00:00:00.000Z",
  },
  {
    id: "ctpl-gu-cert",
    name: "Gujarati Certificate (A4)",
    category: "certificates",
    docTypeKey: "general_medical_certificate",
    description: "Multilingual certificate template with Gujarati headings and Unicode font stack.",
    paperSize: "A4",
    orientation: "portrait",
    margins: { top: 12, right: 14, bottom: 12, left: 14 },
    letterhead: createDefaultLetterhead({ id: "lh-gu-cert", name: "Gujarati Letterhead", layoutMode: "centered" }),
    typography: { ...TYPOGRAPHY_PRESETS.standard },
    sections: [
      { id: "header", label: "Letterhead & Clinic Info", visible: true, order: 0 },
      { id: "meta", label: "Document Number & Date", visible: true, order: 1 },
      { id: "patient", label: "Patient Identification", visible: true, order: 2 },
      { id: "body", label: "Certificate Content", visible: true, order: 3 },
      { id: "signature", label: "Doctor Signature Space", visible: true, order: 4 },
      { id: "footer", label: "Footer & Reference QR", visible: true, order: 5 },
    ],
    language: "gu",
    isDefault: false,
    isSystem: true,
    archived: false,
    version: 1,
    updatedAt: "2026-12-29T00:00:00.000Z",
  },
];

function csvCell(val: string | number | undefined | null): string {
  const s = String(val ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}

export function buildDocumentRegisterCsv(docs: GeneratedDocument[]): string {
  const header = ["Document Number", "Title", "Category", "Type", "Status", "Language", "Patient ID", "Patient Name", "Issue Date", "Version", "Print Initiated Count"].map(csvCell).join(",");
  const rows = docs.map((d) =>
    [d.documentNumber, d.title, d.category, d.type, d.status, d.language.toUpperCase(), d.patientId, d.patientName, d.issueDate, d.version, d.printCount]
      .map(csvCell)
      .join(","),
  );
  return [header, ...rows].join("\n");
}

export function buildOpaqueDocumentRef(docNumber: string): string {
  const clean = (docNumber || "DRAFT").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
  return `AC-DOC:${clean || "DRAFT"}`;
}
