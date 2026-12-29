// Phase 09: Medical Certificates, Clinical Documents, Letterhead Designer & Print Center Types

export type DocumentCategory =
  | "medical_certificate"
  | "clinical_letter"
  | "investigation"
  | "patient_document"
  | "custom_document";

export type GeneratedDocumentType =
  | "general_medical_certificate"
  | "medical_fitness_certificate"
  | "sick_leave_certificate"
  | "medical_attendance_certificate"
  | "school_college_certificate"
  | "workplace_medical_certificate"
  | "return_to_work_certificate"
  | "treatment_certificate"
  | "patient_visit_certificate"
  | "custom_medical_certificate"
  | "specialist_referral_letter"
  | "hospital_referral_letter"
  | "diagnostic_referral_letter"
  | "doctor_to_doctor_letter"
  | "clinical_opinion_letter"
  | "general_clinic_letter"
  | "lab_investigation_request"
  | "radiology_imaging_request"
  | "diagnostic_test_checklist"
  | "follow_up_investigation_list"
  | "custom_test_order"
  | "treatment_summary"
  | "consultation_summary"
  | "visit_confirmation_slip"
  | "follow_up_instruction_sheet"
  | "medicine_instruction_sheet"
  | "patient_information_handout"
  | "clinic_receipt_summary"
  | "blank_letterhead_document"
  | "custom_notice"
  | "custom_clinic_letter"
  | "custom_patient_letter"
  | "custom_administrative_document";

export type GeneratedDocumentStatus =
  | "Draft"
  | "In Review"
  | "Finalized"
  | "Revised"
  | "Cancelled"
  | "Archived";

export type DocumentLanguage = "en" | "gu" | "hi";

export type FitnessConclusion =
  | ""
  | "Fit"
  | "Temporarily Unfit"
  | "Fit with Restrictions"
  | "Pending Review"
  | "Custom";

export type InvestigationPriority = "Routine" | "Urgent" | "Stat";
export type InvestigationStatus =
  | "Requested"
  | "Pending"
  | "Sample Collected"
  | "Report Received"
  | "Reviewed"
  | "Cancelled";

export type InvestigationItem = {
  id: string;
  name: string;
  category: string;
  fastingRequired?: boolean;
  priority: InvestigationPriority;
  sampleType?: string;
  instructions?: string;
  status: InvestigationStatus;
  linkedUploadedDocId?: string;
  notes?: string;
};

export type ReferralRecipient = {
  id: string;
  name: string;
  specialty: string;
  hospitalOrLab: string;
  address: string;
  phone?: string;
  email?: string;
  category: "Specialist" | "Hospital" | "Diagnostic Lab" | "Imaging Center" | "Other";
  isDemo?: boolean;
  notes?: string;
};

export type ExtendedPaperSize =
  | "A4"
  | "A5"
  | "A6"
  | "THERMAL_80"
  | "THERMAL_58"
  | "CARD_CR80"
  | "CUSTOM";

export type LetterheadLayoutMode =
  | "logo_left"
  | "centered"
  | "doctor_left"
  | "minimal_text"
  | "full_width"
  | "pre_printed";

export type LetterheadPresetKey =
  | "prescription"
  | "certificate"
  | "case_paper"
  | "invoice"
  | "blank_letterhead";

export type MarginMm = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

export type LetterheadConfiguration = {
  id: string;
  name: string;
  layoutMode: LetterheadLayoutMode;
  presetKey?: LetterheadPresetKey;
  showLogo: boolean;
  useCustomLogo: boolean;
  logoBlobKey?: string;
  logoSizePx: number;
  logoAlign: "left" | "center" | "right";
  clinicName: string;
  clinicNameGu: string;
  tagline: string;
  doctorName: string;
  qualification: string;
  registrationLabel: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  timingsLine: string;
  accentColor: string;
  borderStyle: "solid" | "double" | "subtle" | "none";
  prePrintedHeaderMm: number;
  prePrintedFooterMm: number;
  offsetTopMm: number;
  offsetLeftMm: number;
  offsetRightMm: number;
  offsetBottomMm: number;
  footerText: string;
  showSignatureSpace: boolean;
  signatureLabel: string;
  signatureHeightMm: number;
  showPageNumbers: boolean;
  showPrintDate: boolean;
  showDocumentRefQr: boolean;
  showDocumentBarcode: boolean;
  showDraftWatermark: boolean;
};

export type TypographyPreset = "compact" | "standard" | "large";

export type TypographyConfig = {
  preset: TypographyPreset;
  fontFamily: "system" | "noto" | "serif" | "mono";
  headingSizePt: number;
  bodySizePt: number;
  labelSizePt: number;
  lineHeight: number;
  paragraphSpacingPt: number;
  sectionSpacingPt: number;
  tableRowPaddingPx: number;
  colorMode: "color" | "monochrome";
};

export type TemplateSectionConfig = {
  id: string;
  label: string;
  visible: boolean;
  order: number;
};

export type CustomPrintTemplate = {
  id: string;
  name: string;
  category:
    | "patient"
    | "clinical"
    | "certificates"
    | "referrals"
    | "financial"
    | "appointment";
  docTypeKey: string;
  description: string;
  paperSize: ExtendedPaperSize;
  customWidthMm?: number;
  customHeightMm?: number;
  orientation: "portrait" | "landscape";
  margins: MarginMm;
  letterhead: LetterheadConfiguration;
  typography: TypographyConfig;
  sections: TemplateSectionConfig[];
  language: DocumentLanguage;
  bodyTemplateHtml?: string;
  isDefault: boolean;
  isSystem: boolean;
  archived: boolean;
  version: number;
  updatedAt: string;
};

export type PaperPreset = {
  id: string;
  name: string;
  paperSize: ExtendedPaperSize;
  customWidthMm?: number;
  customHeightMm?: number;
  orientation: "portrait" | "landscape";
  margins: MarginMm;
  prePrintedLetterhead: boolean;
  prePrintedHeaderMm: number;
  prePrintedFooterMm: number;
  offsetTopMm: number;
  offsetLeftMm: number;
  colorMode: "color" | "monochrome";
  description: string;
};

export type GlobalPrintDocKey =
  | "patient_id_card"
  | "registration_slip"
  | "token_slip"
  | "appointment_slip"
  | "case_paper"
  | "prescription"
  | "invoice"
  | "payment_receipt"
  | "medical_certificate"
  | "referral_letter"
  | "investigation_request"
  | "clinical_summary";

export type GlobalPrintSettings = {
  defaultLanguage: DocumentLanguage;
  defaultColorMode: "color" | "monochrome";
  defaultCopies: number;
  defaultPaperPresetId: string;
  showPrintDateByDefault: boolean;
  showPageNumbersByDefault: boolean;
  includeQrByDefault: boolean;
  includeBarcodeByDefault: boolean;
  excludeInternalNotesByDefault: boolean;
  showPrePrintedGuidesInPreview: boolean;
  prePrintedProfiles: Record<LetterheadPresetKey, {
    enabled: boolean;
    headerMm: number;
    footerMm: number;
    offsetTopMm: number;
    offsetBottomMm: number;
    offsetLeftMm: number;
    offsetRightMm: number;
    showReferenceNote: boolean;
  }>;
  perDocumentDefaults: Record<GlobalPrintDocKey, {
    paperPresetId: string;
    copies: number;
    colorMode: "color" | "monochrome";
    prePrintedKey?: LetterheadPresetKey;
  }>;
  updatedAt: string;
};

export type DocumentPatientSnapshot = {
  patientId: string;
  fullName: string;
  age: number;
  gender: string;
  bloodGroup?: string;
  phone?: string;
  city?: string;
};

export type SummaryIncludedSections = {
  patientInfo: boolean;
  chiefComplaint: boolean;
  medicalHistory: boolean;
  allergies: boolean;
  vitals: boolean;
  diagnosis: boolean;
  finalizedPrescriptions: boolean;
  investigations: boolean;
  followUpPlan: boolean;
  advice: boolean;
  internalNotes: boolean;
};

export type DocumentFields = {
  addressedTo?: string;
  purpose?: string;
  subject?: string;
  clinicalStatement?: string;
  diagnosisText?: string;
  remarks?: string;
  fitnessConclusion?: FitnessConclusion;
  fitnessCustomText?: string;
  fitnessRestrictions?: string;
  examDate?: string;
  leaveStartDate?: string;
  leaveEndDate?: string;
  leaveDaysCount?: number | null;
  visitDate?: string;
  visitStartTime?: string;
  visitEndTime?: string;
  attendedWith?: string;
  returnDate?: string;
  workCapacityNotes?: string;
  institutionName?: string;
  institutionAddress?: string;
  rollOrEmpId?: string;
  recipientId?: string;
  recipientName?: string;
  recipientSpecialty?: string;
  recipientFacility?: string;
  recipientAddress?: string;
  reasonForReferral?: string;
  relevantHistory?: string;
  currentTreatment?: string;
  specificQuestion?: string;
  referralUrgency?: InvestigationPriority;
  investigationItems?: InvestigationItem[];
  clinicalIndication?: string;
  summarySections?: SummaryIncludedSections;
  linkedPrescriptionId?: string;
  followUpDate?: string;
  bodyHtml?: string;
  bodyPlainText?: string;
  plainTextFallback?: boolean;
};

export type DocumentSnapshot = {
  capturedAt: string;
  capturedBy: string;
  documentNumber: string;
  title: string;
  type: GeneratedDocumentType;
  category: DocumentCategory;
  language: DocumentLanguage;
  issueDate: string;
  issueTime: string;
  patient: DocumentPatientSnapshot;
  doctorName: string;
  doctorDegree: string;
  fields: DocumentFields;
  letterhead: LetterheadConfiguration;
  typography: TypographyConfig;
  paperSize: ExtendedPaperSize;
  orientation: "portrait" | "landscape";
  margins: MarginMm;
  isDemoWatermarkRequired: boolean;
};

export type DocumentRevision = {
  version: number;
  revisedAt: string;
  revisedBy: string;
  reason: string;
  snapshot: DocumentSnapshot;
};

export type DocumentActivityEntry = {
  id: string;
  at: string;
  by: string;
  action: string;
  details?: string;
};

export type GeneratedDocument = {
  id: string;
  documentNumber: string;
  category: DocumentCategory;
  type: GeneratedDocumentType;
  title: string;
  status: GeneratedDocumentStatus;
  language: DocumentLanguage;
  patientId: string;
  patientName: string;
  relatedCaseId?: string;
  relatedVisitId?: string;
  relatedAppointmentId?: string;
  relatedPrescriptionId?: string;
  relatedUploadedDocIds?: string[];
  issueDate: string;
  issueTime: string;
  doctorName: string;
  doctorDegree: string;
  templateId?: string;
  fields: DocumentFields;
  letterheadSnapshot?: LetterheadConfiguration;
  typographySnapshot?: TypographyConfig;
  paperSize: ExtendedPaperSize;
  orientation: "portrait" | "landscape";
  margins: MarginMm;
  reviewedByDoctor: boolean;
  reviewedAt?: string;
  finalizedAt?: string;
  finalizedBy?: string;
  idempotencyKey?: string;
  version: number;
  currentSnapshot?: DocumentSnapshot;
  revisions: DocumentRevision[];
  cancelledAt?: string;
  cancelledBy?: string;
  cancelReason?: string;
  archivedAt?: string;
  internalNotes?: string;
  isDemoWatermarkRequired: boolean;
  activity: DocumentActivityEntry[];
  createdAt: string;
  updatedAt: string;
  printCount: number;
  lastPrintInitiatedAt?: string;
};

export type DocumentDraft = {
  draftKey: string;
  patientId: string;
  documentId?: string;
  type: GeneratedDocumentType;
  title: string;
  language: DocumentLanguage;
  issueDate: string;
  issueTime: string;
  relatedCaseId?: string;
  relatedPrescriptionId?: string;
  templateId?: string;
  fields: DocumentFields;
  internalNotes?: string;
  paperSize: ExtendedPaperSize;
  orientation: "portrait" | "landscape";
  margins: MarginMm;
  savedAt: string;
  tabId: string;
};

export type DocumentTemplateDef = {
  id: string;
  name: string;
  category: DocumentCategory;
  type: GeneratedDocumentType;
  language: DocumentLanguage;
  description: string;
  defaultSubject?: string;
  defaultPurpose?: string;
  bodyTemplateText?: string;
  bodyTemplateHtml?: string;
  defaultInvestigationNames?: string[];
  isSystem: boolean;
  archived: boolean;
  updatedAt: string;
};

export type PrintActivityAction =
  | "print_dialog_opened"
  | "pdf_export_initiated"
  | "reprint_dialog_opened"
  | "bulk_print_dialog_opened"
  | "alignment_test_opened";

export type PrintActivityEntry = {
  id: string;
  at: string;
  by: string;
  action: PrintActivityAction;
  actionLabel: string;
  docType: string;
  docNumber: string;
  title: string;
  patientId?: string;
  patientName?: string;
  paperSize: string;
  copies: number;
  colorMode: "color" | "monochrome";
  prePrintedLetterhead: boolean;
  version?: number;
  sourceRoute?: string;
  bulkCount?: number;
};

export type DocumentStoreMeta = {
  phase9MigrationVersion: number;
  processedFinalizationKeys: string[];
  favouriteDocTypes: GeneratedDocumentType[];
  recentDocTypes: GeneratedDocumentType[];
  favouriteInvestigationNames: string[];
};
