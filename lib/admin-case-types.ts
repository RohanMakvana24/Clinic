export type ConsultationMode =
  | "Quick OPD Case"
  | "Detailed Homeopathy Case"
  | "Follow-up Consultation";

export type ClinicalCaseStatus =
  | "Draft"
  | "In Progress"
  | "Open"
  | "Under Treatment"
  | "Completed"
  | "Closed"
  | "Archived";

export type VisitStatus = "Draft" | "In Progress" | "Completed" | "Amended";

export type VisitType =
  | "New Consultation"
  | "Follow-up"
  | "Acute Review"
  | "Tele-Review"
  | "Walk-in";

export type CaseCategory =
  | "Acute"
  | "Chronic"
  | "Constitutional"
  | "Pediatric"
  | "Gynecology"
  | "Respiratory"
  | "Skin"
  | "Digestive"
  | "Joint / Musculoskeletal"
  | "General";

export type ClinicalSectionKey =
  | "visitInfo"
  | "complaints"
  | "hpi"
  | "vitals"
  | "pastHistory"
  | "familyHistory"
  | "personalHistory"
  | "physicalExam"
  | "systemicExam"
  | "homeopathy"
  | "investigations"
  | "assessment"
  | "treatmentPlan"
  | "advice"
  | "attachments"
  | "followUp"
  | "internalNotes";

export type ChiefComplaint = {
  id: string;
  complaint: string;
  duration: string;
  durationUnit: "Hours" | "Days" | "Weeks" | "Months" | "Years";
  location?: string;
  sensation?: string;
  onset?: string;
  character?: string;
  severity?: number; // 0-10 optional scale
  aggravatingFactors?: string;
  relievingFactors?: string;
  associatedSymptoms?: string;
  notes?: string;
};

export type HistoryPresentIllness = {
  description?: string;
  progression?: string;
  previousTreatments?: string;
  previousResponse?: string;
  triggeringEvents?: string;
  timelineNotes?: string;
};

export type VitalsEntry = {
  bpSystolic?: number;
  bpDiastolic?: number;
  pulse?: number;
  temperature?: number;
  temperatureUnit: "F" | "C";
  spo2?: number;
  respiratoryRate?: number;
  weightKg?: number;
  heightCm?: number;
  bmi?: number;
  bloodSugar?: number;
  bloodSugarType?: "Fasting" | "PP" | "Random";
  notes?: string;
  recordedAt?: string;
};

export type PastConditionState =
  | "Not recorded"
  | "Present"
  | "Absent"
  | "Unknown";

export type PastMedicalHistory = {
  conditions: Array<{
    name: string;
    state: PastConditionState;
    details?: string;
  }>;
  previousIllnesses?: string;
  surgeries?: string;
  hospitalizations?: string;
  allergies?: string;
  currentMedications?: string;
  longTermTreatments?: string;
  immunizationHistory?: string;
  notes?: string;
};

export type FamilyHistoryEntry = {
  id: string;
  relation: string;
  condition: string;
  status?: string;
  age?: string;
  notes?: string;
  linkedPatientId?: string;
};

export type PersonalHistory = {
  diet?: string;
  sleepPattern?: string;
  waterIntake?: string;
  bowelHabits?: string;
  bladderHabits?: string;
  occupation?: string;
  lifestyleNotes?: string;
  substanceHabits?: string;
  exercise?: string;
  notes?: string;
};

export type ExamFindingState =
  | "Not examined"
  | "Finding present"
  | "Finding absent";

export type PhysicalExamination = {
  generalAppearance?: string;
  buildNourishment?: string;
  findings: Array<{
    name: string;
    state: ExamFindingState;
    notes?: string;
  }>;
  skinNotes?: string;
  oralCavityNotes?: string;
  lymphNodesNotes?: string;
  localExamination?: string;
  additionalFindings?: string;
};

export type SystemicExamKey =
  | "respiratory"
  | "cardiovascular"
  | "gastrointestinal"
  | "neurological"
  | "musculoskeletal"
  | "ent"
  | "dermatological"
  | "other";

export type SystemicExamination = Record<
  SystemicExamKey,
  {
    state: ExamFindingState;
    findings?: string;
    notes?: string;
  }
>;

export type InvestigationStatus =
  | "Ordered"
  | "Pending"
  | "Received"
  | "Reviewed";

export type InvestigationRecord = {
  id: string;
  name: string;
  category: string;
  advisedDate: string;
  status: InvestigationStatus;
  resultSummary?: string;
  doctorNotes?: string;
  documentId?: string;
};

export type ClinicalAssessment = {
  summary?: string;
  provisionalDiagnosis?: string;
  diagnoses: Array<{
    id: string;
    label: string;
    type: "Primary" | "Secondary" | "Differential";
    notes?: string;
  }>;
  differentialNotes?: string;
  doctorNotes?: string;
  severity?: "Mild" | "Moderate" | "Severe" | "Not specified";
  prognosis?: string;
};

export type TreatmentPlan = {
  approach?: string;
  planNotes?: string;
  remedyNotes?: string;
  nonPharmacological?: string;
  referrals?: string;
  monitoringPlan?: string;
};

export type PatientAdvice = {
  dietAdvice?: string;
  lifestyleAdvice?: string;
  homeCare?: string;
  precautions?: string;
  generalInstructions?: string;
  language: "English" | "Gujarati" | "Hindi" | "Multilingual";
  includeInPrint: boolean;
};

export type HomeopathyPhysicalGenerals = {
  appetite?: {
    status?: string;
    timing?: string;
    quantity?: string;
    changesReported?: string;
    notes?: string;
  };
  thirst?: {
    pattern?: string;
    frequency?: string;
    quantity?: string;
    waterTempPreference?: string;
    notes?: string;
  };
  foodDesires?: {
    tags: string[];
    preferences?: string;
    cravings?: string;
    notes?: string;
  };
  foodAversions?: {
    tags: string[];
    avoided?: string;
    reactions?: string;
    notes?: string;
  };
  digestion?: {
    observations?: string;
    discomfort?: string;
    mealRelated?: string;
    notes?: string;
  };
  perspiration?: {
    amount?: string;
    location?: string;
    timing?: string;
    associated?: string;
    notes?: string;
  };
  sleep?: {
    duration?: string;
    position?: string;
    quality?: string;
    difficultyFallingAsleep?: string;
    interruptedSleep?: string;
    notes?: string;
  };
  dreams?: {
    description?: string;
    frequency?: string;
    recurring?: string;
    experiences?: string;
  };
  thermalPreference?: {
    heatSensitivity?: string;
    coldSensitivity?: string;
    weatherPreference?: string;
    seasonalObservations?: string;
    notes?: string;
  };
  stool?: {
    frequency?: string;
    consistency?: string;
    color?: string;
    associated?: string;
    notes?: string;
  };
  urine?: {
    frequency?: string;
    color?: string;
    urgency?: string;
    nightFrequency?: string;
    associated?: string;
    notes?: string;
  };
};

export type MentalEmotionalHistory = {
  temperament?: string;
  emotionalObservations?: string;
  stressHistory?: string;
  anxietyObservations?: string;
  fears?: string;
  irritability?: string;
  moodChanges?: string;
  memoryConcentration?: string;
  socialBehavior?: string;
  sleepEmotional?: string;
  significantLifeEvents?: string;
  patientConcerns?: string;
  doctorObservations?: string;
  includeInPatientPrint?: boolean;
};

export type ModalityEntry = {
  id: string;
  type: "Aggravating" | "Relieving";
  linkedComplaintId?: string;
  tags: string[];
  timeOfDay?: string;
  weatherSeason?: string;
  foodDrink?: string;
  motionRest?: string;
  notes?: string;
};

export type AdditionalHomeopathyDocs = {
  constitutionalObservations?: string;
  individualCharacteristics?: string;
  characteristicSymptoms?: string;
  concomitantSymptoms?: string;
  symptomPatterns?: string;
  causativeFactors?: string;
  previousHomeopathicTreatment?: string;
  previousMedicineHistory?: string;
  clinicianRecordedResponse?: string;
  miasmaticNotes?: string;
  repertorizationNotes?: string;
  remedyConsiderationNotes?: string;
  practitionerObservations?: string;
};

export type SpecialHistory = {
  menstrualObstetric: {
    enabled: boolean;
    menstrualHistory?: string;
    cycleObservations?: string;
    obstetricHistory?: string;
    notes?: string;
  };
  pediatric: {
    enabled: boolean;
    birthHistory?: string;
    milestones?: string;
    feedingHistory?: string;
    notes?: string;
  };
  geriatric: {
    enabled: boolean;
    mobility?: string;
    cognition?: string;
    polypharmacyNotes?: string;
    notes?: string;
  };
};

export type HomeopathyHistory = {
  physicalGenerals: HomeopathyPhysicalGenerals;
  mentalEmotional: MentalEmotionalHistory;
  modalities: ModalityEntry[];
  additionalDocs: AdditionalHomeopathyDocs;
  specialHistory: SpecialHistory;
};

export type ProgressOption =
  | "Improved"
  | "Unchanged"
  | "Worsened"
  | "Resolved"
  | "New complaint"
  | "Unable to assess";

export type SymptomProgressEntry = {
  id: string;
  symptom: string;
  previousSeverity?: number;
  currentSeverity?: number;
  status: ProgressOption;
  notes?: string;
};

export type FollowUpPlan = {
  option: "none" | "3days" | "7days" | "14days" | "30days" | "custom";
  date?: string;
  time?: string;
  purpose?: string;
  instructions?: string;
  bookAppointment: boolean;
  appointmentId?: string;
};

export type CaseAttachmentLink = {
  documentId: string;
  name: string;
  category: string;
  linkedAt: string;
  notes?: string;
};

export type InternalDoctorNotes = {
  text?: string;
  flags?: string;
  followUpReminders?: string;
};

export type CaseTemplate = {
  id: string;
  name: string;
  description: string;
  mode: ConsultationMode;
  category: CaseCategory;
  visibleSections: ClinicalSectionKey[];
  isDefault?: boolean;
  isSystem?: boolean;
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type DoctorTextSnippet = {
  id: string;
  title: string;
  section: "advice" | "examination" | "assessment" | "treatment" | "general";
  language: "English" | "Gujarati" | "Hindi";
  content: string;
  createdAt: string;
  updatedAt: string;
};

export type ConsultationVisit = {
  id: string; // VST-00001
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
  date: string; // ISO YYYY-MM-DD
  time: string; // HH:mm
  status: VisitStatus;
  revision: number;
  appointmentId?: string;
  queueTokenId?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  durationSeconds?: number;
  referenceVisitId?: string;
  chiefComplaints: ChiefComplaint[];
  historyPresentIllness: HistoryPresentIllness;
  vitals: VitalsEntry;
  pastMedicalHistory: PastMedicalHistory;
  familyHistory: FamilyHistoryEntry[];
  personalHistory: PersonalHistory;
  physicalExamination: PhysicalExamination;
  systemicExamination: SystemicExamination;
  homeopathy: HomeopathyHistory;
  investigations: InvestigationRecord[];
  clinicalAssessment: ClinicalAssessment;
  treatmentPlan: TreatmentPlan;
  advice: PatientAdvice;
  attachments: CaseAttachmentLink[];
  followUpPlan: FollowUpPlan;
  internalNotes: InternalDoctorNotes;
  symptomProgress: SymptomProgressEntry[];
  additionalFieldValues?: Record<string, string>;
  prescriptionIds?: string[];
  invoiceIds?: string[];
};

export type ClinicalCase = {
  id: string;
  caseNumber: string;
  patientId: string;
  patientName: string;
  assignedDoctor: string;
  category: CaseCategory;
  defaultMode: ConsultationMode;
  templateId?: string;
  status: ClinicalCaseStatus;
  visitIds: string[];
  appointmentId?: string;
  queueTokenId?: string;
  firstConsultationDate: string;
  latestConsultationDate: string;
  primaryDiagnosis?: string;
  primaryComplaint?: string;
  nextFollowUpDate?: string;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
  archiveReason?: string;
};

export type CaseDraft = {
  draftKey: string;
  caseId: string;
  visitId: string;
  patientId: string;
  baseRevision: number;
  savedAt: string;
  tabId: string;
  visit: ConsultationVisit;
};

export type CaseRevisionChange = {
  field: string;
  previousValue: string;
  updatedValue: string;
};

export type CaseRevision = {
  id: string;
  caseId: string;
  visitId: string;
  visitNumber: number;
  reason: string;
  changedBy: string;
  createdAt: string;
  changes: CaseRevisionChange[];
};

export type CaseActivity = {
  id: string;
  caseId: string;
  visitId?: string;
  actor: string;
  action: string;
  details: string;
  createdAt: string;
};

export type CasePrintDocType =
  | "complete-case"
  | "quick-opd"
  | "detailed-homeopathy"
  | "follow-up-report"
  | "patient-summary"
  | "investigation-request"
  | "blank-case"
  | "blank-homeopathy";

export type CasePrintSections = {
  patientDetails: boolean;
  complaints: boolean;
  hpi: boolean;
  vitals: boolean;
  medicalHistory: boolean;
  familyHistory: boolean;
  personalHistory: boolean;
  examination: boolean;
  homeopathyGenerals: boolean;
  homeopathyMental: boolean;
  homeopathyModalities: boolean;
  homeopathyAdditional: boolean;
  investigations: boolean;
  clinicalAssessment: boolean;
  treatmentPlan: boolean;
  advice: boolean;
  followUp: boolean;
  internalNotes: boolean;
  signatureSpace: boolean;
};
