export type InstructionLanguage = "English" | "Gujarati" | "Hindi";

export type RxCategory = "General OPD" | "Homeopathy" | "Follow-up" | "Custom";

export type DigitalRxStatus =
  | "Draft"
  | "Finalized"
  | "Revised"
  | "Cancelled"
  | "Archived";

export type MedicineCategory =
  | "Homeopathy"
  | "Biochemic"
  | "Mother Tincture"
  | "General OPD"
  | "Topical"
  | "Consumable"
  | "Supportive"
  | "Other";

export type MedicineFormulation =
  | "Tablet"
  | "Capsule"
  | "Syrup"
  | "Drops"
  | "Liquid"
  | "Globules"
  | "Powder"
  | "Ointment"
  | "Cream"
  | "Gel"
  | "Spray"
  | "Dilution"
  | "Biochemic"
  | "Mother Tincture"
  | "Other";

export type PotencyScale =
  | "X"
  | "C"
  | "CH"
  | "M"
  | "LM"
  | "Q"
  | "Mother tincture"
  | "Custom";

export type TimingRelation =
  | ""
  | "Before food"
  | "After food"
  | "With food"
  | "Empty stomach"
  | "Bedtime"
  | "As directed"
  | "Custom";

export type DurationUnit = "Days" | "Weeks" | "Months" | "Custom";

export type StructuredTiming = {
  morning?: string;
  afternoon?: string;
  evening?: string;
  night?: string;
};

export type RxLineItem = {
  id: string;
  medicineId?: string;
  medicineName: string;
  genericName?: string;
  category: MedicineCategory;
  formulation: string; // Allows custom formulation labels
  strengthOrPotency?: string;
  isHomeopathyMode?: boolean;
  potencyScale?: PotencyScale;
  preparationType?: string;
  repetitionInstructions?: string;
  dosageAmount?: string;
  dosageUnit?: string;
  timingMode: "structured" | "custom";
  structuredTiming: StructuredTiming;
  frequency?: string;
  timingRelation?: TimingRelation;
  customInstructions?: string;
  durationValue?: string;
  durationUnit: DurationUnit;
  startDate?: string;
  endDate?: string;
  quantity?: string;
  quantityUnit?: string;
  route?: string;
  instructionLanguage: InstructionLanguage;
  remarks?: string;
  timingReviewed?: boolean;
  snapshotUpdatedAt?: string;
};

export type RxAdvice = {
  general?: string;
  dietary?: string;
  lifestyle?: string;
  precautions?: string;
  activity?: string;
  additional?: string;
  followUpAdvice?: string;
  includeInPrint: boolean;
};

export type RxInvestigationRef = {
  id: string;
  name: string;
  category?: string;
  instructions?: string;
  linkedCaseInvestigationId?: string;
  includeInPrint: boolean;
};

export type RxReferral = {
  doctorName?: string;
  facility?: string;
  notes?: string;
  includeInPrint: boolean;
};

export type RxFollowUpPlan = {
  mode: "none" | "date" | "days" | "weeks" | "months";
  offsetValue?: number;
  date?: string;
  time?: string;
  reason?: string;
  instructions?: string;
  bookAppointment: boolean;
  appointmentId?: string;
  followUpId?: string;
};

export type RxRevisionSnapshot = {
  items: RxLineItem[];
  advice: RxAdvice;
  investigations: RxInvestigationRef[];
  printLanguage: InstructionLanguage;
  followUpDate?: string;
  category: RxCategory;
};

export type PrescriptionRevision = {
  id: string;
  prescriptionId: string;
  prescriptionNumber: string;
  revisionNumber: number;
  reason: string;
  changedBy: string;
  createdAt: string;
  previousSnapshot: RxRevisionSnapshot;
  updatedSummary: string;
};

export type DigitalPrescription = {
  id: string; // RX-2026-00001 or legacy RX-00001
  prescriptionNumber: string; // RX-2026-00001
  patientId: string;
  patientName: string;
  caseId?: string;
  caseNumber?: string;
  visitId?: string;
  visitNumber?: number;
  appointmentId?: string;
  queueTokenId?: string;
  sourcePrescriptionId?: string;
  assignedDoctor: string;
  date: string; // YYYY-MM-DD (Asia/Kolkata)
  time: string; // HH:mm
  category: RxCategory;
  printLanguage: InstructionLanguage;
  isFirstVisit?: boolean;
  status: DigitalRxStatus;
  revision: number;
  items: RxLineItem[];
  advice: RxAdvice;
  investigations: RxInvestigationRef[];
  referral: RxReferral;
  followUpPlan: RxFollowUpPlan;
  internalNotes?: string; // Strictly excluded from prints, previews, CSV, global search
  invoiceIds?: string[];
  createdAt: string;
  updatedAt: string;
  finalizedAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  archivedAt?: string;
  archiveReason?: string;
};

export type PrescriptionDraft = {
  draftKey: string;
  prescriptionId: string;
  patientId: string;
  caseId?: string;
  visitId?: string;
  assignedDoctor: string;
  baseRevision: number;
  savedAt: string;
  tabId: string;
  prescription: DigitalPrescription;
};

export type MedicineCatalogEntry = {
  id: string; // MED-00001 (shares ID with pharmacy medicines when linked)
  name: string;
  genericName?: string;
  shortName?: string;
  category: MedicineCategory;
  formulation: string;
  potencies: string[];
  manufacturer?: string;
  description?: string;
  isFavourite: boolean;
  archived: boolean;
  lastUsedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type SavedMedicineEntry = {
  id: string;
  label: string;
  category: MedicineCategory;
  itemTemplate: Omit<RxLineItem, "id" | "snapshotUpdatedAt" | "timingReviewed">;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type PrescriptionTemplateCategory =
  | "Blank General Prescription"
  | "Blank Homeopathy Prescription"
  | "Blank Follow-up Prescription"
  | "Blank Advice Template"
  | "Custom Doctor Template";

export type PrescriptionTemplate = {
  id: string;
  name: string;
  description: string;
  category: PrescriptionTemplateCategory;
  rxCategory: RxCategory;
  defaultLanguage: InstructionLanguage;
  preferredPaperSize: "A4" | "A5";
  visibleFields: {
    showPotency: boolean;
    showFormulation: boolean;
    showRoute: boolean;
    showQuantity: boolean;
    showRemarks: boolean;
    homeopathyMode: boolean;
  };
  medicineEntries: Array<Omit<RxLineItem, "id" | "snapshotUpdatedAt">>;
  adviceSnippet?: Partial<RxAdvice>;
  printSections: {
    showAdvice: boolean;
    showInvestigations: boolean;
    showFollowUp: boolean;
    showReferral: boolean;
  };
  isDefault?: boolean;
  isSystem?: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
};

export type InstructionSnippetCategory =
  | "General advice"
  | "Dietary advice"
  | "Follow-up instructions"
  | "Administration instructions"
  | "Custom notes";

export type InstructionSnippet = {
  id: string;
  title: string;
  category: InstructionSnippetCategory;
  language: InstructionLanguage;
  content: string;
  isFavourite: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
};

export type FollowUpWorkflowStatus =
  | "Scheduled"
  | "Appointment Booked"
  | "In Consultation"
  | "Completed"
  | "Rescheduled"
  | "Missed"
  | "Cancelled";

export type FollowUpContactAttempt = {
  id: string;
  at: string;
  method: "Phone" | "In Person" | "Note";
  outcome: string;
  notes?: string;
  by: string;
};

export type FollowUpActivity = {
  id: string;
  at: string;
  action: string;
  details: string;
  by: string;
};

export type FollowUpReminderState = {
  readAt?: string;
  dismissedAt?: string;
  snoozedUntil?: string; // ISO YYYY-MM-DD
};

export type RxPrintTemplateId =
  | "standard-a4"
  | "compact-a5"
  | "homeopathy"
  | "pre-printed"
  | "multilingual"
  | "instruction-sheet"
  | "blank-rx";

export type PrescriptionPrintSettings = {
  templateId: RxPrintTemplateId;
  paperSize: "A4" | "A5";
  headerHeightMm: number;
  footerHeightMm: number;
  showLogo: boolean;
  showDoctorInfo: boolean;
  clinicAlign: "left" | "center" | "right";
  patientLayout: "grid" | "compact";
  fontScale: "compact" | "normal" | "large";
  rowSpacing: "compact" | "normal" | "relaxed";
  language: InstructionLanguage;
  signatureSpaceMm: number;
  showFollowUp: boolean;
  showAdvice: boolean;
  showInvestigations: boolean;
  showReferral: boolean;
  showReference: boolean;
  prePrintedLetterhead: boolean;
  monochrome: boolean;
  showStrength: boolean;
  showDosage: boolean;
  showTiming: boolean;
  showDuration: boolean;
  showInstructions: boolean;
  includeInstructionSheet: boolean;
  instructionLargeText: boolean;
};

export type FollowUpPrintDocType =
  | "slip"
  | "daily-register"
  | "upcoming-list"
  | "missed-report";
