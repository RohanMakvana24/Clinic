export type Gender = "Female" | "Male" | "Other";

export type Doctor = {
  id: string;
  name: string;
  degree: string;
  registrationNo: string;
  specialization: string;
  email: string;
  phone: string;
  clinicName: string;
  city: string;
};

export type StaffRole = "Doctor" | "Pharmacist" | "Receptionist" | "Dispenser" | "Clinic Assistant";

export type StaffMember = {
  id: string;
  name: string;
  role: StaffRole;
  phone: string;
  email: string;
  shift: "Morning" | "Evening" | "Full Day";
  status: "Active" | "On Leave";
  joinedDate: string;
};

export type BloodGroup =
  | "A+"
  | "A-"
  | "B+"
  | "B-"
  | "O+"
  | "O-"
  | "AB+"
  | "AB-"
  | "Unknown";

export type Patient = {
  id: string; // AC-00001
  name: string;
  age: number;
  gender: Gender;
  phone: string; // Masked Indian mobile
  email?: string;
  area: string;
  city: string;
  bloodGroup: BloodGroup;
  allergies: string;
  dob?: string; // Optional ISO YYYY-MM-DD
  medicalNotes?: string;
  totalVisits: number;
  lastVisit: string; // ISO date YYYY-MM-DD
  createdAt: string; // ISO date YYYY-MM-DD
  status: "Active" | "Inactive" | "Archived";
  // Phase 3B optional extended profile fields
  photoDataUrl?: string;
  registrationTime?: string; // HH:mm
  title?: "Mr" | "Mrs" | "Miss" | "Master" | "Baby" | "Other";
  ageUnit?: "Years" | "Months";
  ageIsApprox?: boolean;
  maritalStatus?: "Single" | "Married" | "Widowed" | "Divorced" | "Other";
  occupation?: string;
  heightCm?: number;
  weightKg?: number;
  bmi?: number;
  alternatePhone?: string;
  addressLine?: string;
  district?: string;
  state?: string;
  pinCode?: string;
  guardianName?: string;
  guardianRelation?: string;
  emergencyName?: string;
  emergencyPhone?: string;
  familyMemberIds?: string[];
  conditions?: string[];
  currentMedications?: string;
  previousSurgeries?: string;
  familyHistory?: string;
  pastTreatmentHistory?: string;
  specialAlerts?: string;
  patientType?: "New" | "Returning" | "Chronic" | "Pediatric" | "Senior Citizen";
  referralSource?:
    | "Walk-in"
    | "Google"
    | "Friend"
    | "Existing Patient"
    | "Doctor Referral"
    | "Other";
  referredBy?: string;
  assignedDoctor?: string;
  initialFee?: number;
  preferredLanguage?: "Gujarati" | "Hindi" | "English";
  remarks?: string;
};

export type AppointmentStatus =
  | "Requested"
  | "Scheduled"
  | "Confirmed"
  | "Checked In"
  | "Waiting"
  | "In Consultation"
  | "Completed"
  | "Cancelled"
  | "No Show";

export type BookingSource = "Online" | "Phone" | "Walk-in";

export type CancellationReasonCategory =
  | "Doctor unavailable"
  | "Patient request"
  | "Emergency"
  | "Duplicate booking"
  | "Invalid request"
  | "Other";

export type AppointmentStatusEvent = {
  status: AppointmentStatus;
  at: string; // ISO timestamp
  action?: string; // e.g., "Appointment Confirmed", "Rescheduled", "Token Generated"
  note?: string;
  by?: string;
  previousDate?: string;
  previousTime?: string;
  newDate?: string;
  newTime?: string;
  patientVisible?: boolean;
  patientMessage?: string;
  internalRemark?: string;
};

export type AppointmentType =
  | "New Consultation"
  | "Follow-up"
  | "Acute Review"
  | "Tele-Review";

export type Appointment = {
  id: string; // APT-00001
  patientId: string;
  patientName: string;
  doctorName: string;
  date: string; // ISO YYYY-MM-DD
  time: string; // 24h HH:mm
  durationMins: number;
  type: AppointmentType;
  status: AppointmentStatus;
  mode?: "Online" | "Walk-in";
  source?: BookingSource;
  reason: string;
  notes?: string;
  cancelReason?: string;
  cancelCategory?: CancellationReasonCategory;
  internalRemark?: string;
  patientMessage?: string;
  originalDate?: string; // Original requested/booked date preserved on reschedule
  originalTime?: string; // Original requested/booked time preserved on reschedule
  statusHistory?: AppointmentStatusEvent[];
  fee: number;
  createdAt: string;
  // Phase 4C online request metadata (optional for existing records)
  onlineRequest?: boolean;
  submittedAt?: string; // ISO timestamp
  patientPhoneRaw?: string;
  patientAge?: number;
  patientGender?: Gender;
  patientArea?: string;
  patientGroup?: string;
  isExistingPatientClaim?: boolean;
  patientLinked?: boolean;
  hasReports?: boolean;
  takesMedicines?: boolean;
  rejectReason?: string;
  suggestedDate?: string;
  suggestedTime?: string;
  clientRequestKey?: string;
};

export type QueueStatus =
  | "Waiting"
  | "Called"
  | "In Consultation"
  | "Completed"
  | "Skipped"
  | "Cancelled";

export type QueuePriority = "Normal" | "Priority" | "Follow-up" | "Urgent";

export type QueueTokenHistoryEvent = {
  action: string;
  status: QueueStatus;
  at: string; // ISO timestamp
  note?: string;
  by?: string;
};

export type QueueToken = {
  id: string; // Q-001 or Q-YYYYMMDD-001
  tokenNumber: number;
  patientId: string;
  patientName: string;
  appointmentId?: string;
  checkedInAt: string; // HH:mm
  checkedInAtIso?: string; // Full ISO timestamp for live wait duration
  dateISO?: string; // Asia/Kolkata clinic day YYYY-MM-DD (daily reset key)
  session: "Morning" | "Evening";
  priority: QueuePriority;
  status: QueueStatus;
  visitType?: AppointmentType;
  doctorName?: string;
  source?: "Appointment" | "Walk-in";
  remarks?: string; // Internal remarks only — never printed on token slip
  queueOrder?: number; // Custom ordering within priority group
  positionAtIssue?: number;
  estimatedWaitAtIssueMins?: number;
  calledAt?: string; // ISO timestamp when patient was called
  recallCount?: number;
  lastRecalledAt?: string; // ISO timestamp
  consultationStartedAt?: string; // ISO timestamp (persisted timer start)
  completedAt?: string; // ISO timestamp
  durationSeconds?: number; // Exact recorded consultation duration
  consultationRemarks?: string;
  followUpDate?: string; // ISO YYYY-MM-DD
  cancelledAt?: string; // ISO timestamp
  cancelReason?: string;
  history?: QueueTokenHistoryEvent[];
  caseId?: string;
  visitId?: string;
};

export type DoctorBreakState = {
  onBreak: boolean;
  startedAt?: string; // ISO timestamp
  reason?: string;
};

export type CasePaper = {
  id: string; // CASE-00001
  patientId: string;
  patientName: string;
  appointmentId?: string;
  date: string; // ISO YYYY-MM-DD
  chiefComplaint: string;
  duration: string;
  observations: string;
  diagnosis: string;
  remedyPlan: string;
  status: "Open" | "Under Treatment" | "Closed";
  caseNumber?: string;
  archived?: boolean;
};

export type PrescriptionItem = {
  medicineId: string;
  medicineName: string;
  potency: string;
  dosage: string;
  durationDays: number;
};

export type Prescription = {
  id: string; // RX-00001
  caseId: string;
  patientId: string;
  patientName: string;
  date: string; // ISO YYYY-MM-DD
  items: PrescriptionItem[];
  instructions: string;
  nextReviewDate?: string;
  status: "Active" | "Dispensed" | "Completed";
};

export type FollowUpStatus =
  | "Due Today"
  | "Upcoming"
  | "Overdue"
  | "Completed"
  | "Cancelled";

export type FollowUp = {
  id: string; // FU-00001
  patientId: string;
  patientName: string;
  caseId: string;
  dueDate: string; // ISO YYYY-MM-DD
  purpose: string;
  status: FollowUpStatus;
  notes?: string;
  visitId?: string;
  // Phase 7C extensions (optional for backwards compatibility)
  prescriptionId?: string;
  appointmentId?: string;
  assignedDoctor?: string;
  preferredTime?: string; // HH:mm
  priority?: "Normal" | "High" | "Urgent";
  workflowStatus?: import("./admin-rx-types").FollowUpWorkflowStatus;
  instructions?: string; // Patient-visible
  internalRemarks?: string; // Private — strictly excluded from prints/CSV
  completedAt?: string;
  cancelReason?: string;
  contactAttempts?: import("./admin-rx-types").FollowUpContactAttempt[];
  activityHistory?: import("./admin-rx-types").FollowUpActivity[];
  reminderState?: import("./admin-rx-types").FollowUpReminderState;
};

export type Supplier = {
  address?: string;
  gst?: string;
  notes?: string;
  id: string; // SUP-00001
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  paymentTerms: string;
  status: "Active" | "Inactive";
};

export type Medicine = {
  id: string; // MED-00001
  name: string;
  potency: string;
  form: "Dilution" | "Globules" | "Mother Tincture" | "Biochemic" | "Drops" | "Ointment";
  packSize: string;
  batchNo: string;
  supplierId: string;
  quantity: number;
  reorderLevel: number;
  unitPrice: number; // INR
  expiryDate: string; // ISO YYYY-MM-DD
  status: "In Stock" | "Low Stock" | "Out of Stock";
};

export type InvoiceLineItem = {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
};

export type InvoiceStatus = "Paid" | "Partial" | "Pending" | "Overdue";

export type Invoice = {
  id: string; // INV-00001
  patientId: string;
  patientName: string;
  appointmentId?: string;
  date: string; // ISO YYYY-MM-DD
  dueDate: string; // ISO YYYY-MM-DD
  lineItems: InvoiceLineItem[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  status: InvoiceStatus;
};

export type PaymentMethod = "UPI" | "Cash" | "Card" | "Online" | "Bank Transfer";

export type Payment = {
  id: string; // PAY-00001
  invoiceId: string;
  patientId: string;
  patientName: string;
  date: string; // ISO YYYY-MM-DD
  amount: number;
  method: PaymentMethod;
  reference: string;
  status: "Success" | "Refunded";
};

export type ExpenseCategory =
  | "Clinic Rent"
  | "Utilities"
  | "Medicine Stock"
  | "Staff Salary"
  | "Supplies"
  | "Maintenance"
  | "Software";

export type Expense = {
  notes?: string;
  receipt?: { key: string; name: string };
  history?: Omit<Expense, "history">[];
  modifiedAt?: string;
  modifiedBy?: string;
  id: string; // EXP-00001
  title: string;
  category: ExpenseCategory;
  vendor: string;
  date: string; // ISO YYYY-MM-DD
  amount: number;
  method: PaymentMethod;
  status: "Paid" | "Pending";
};

export type NotificationCategory =
  | "appointment"
  | "queue"
  | "pharmacy"
  | "billing"
  | "followup"
  | "system";

export type ClinicNotification = {
  id: string;
  title: string;
  description: string;
  createdAt: string; // ISO timestamp
  category: NotificationCategory;
  unread: boolean;
  href: string;
};

export type ActivityLog = {
  id: string;
  actor: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string; // ISO timestamp
};

export type VitalRecord = {
  id: string; // VIT-00001
  patientId: string;
  date: string; // ISO YYYY-MM-DD
  time: string; // HH:mm
  bpSystolic?: number;
  bpDiastolic?: number;
  pulse?: number; // bpm
  temperatureF?: number; // °F
  weightKg?: number;
  heightCm?: number;
  bmi?: number;
  spo2?: number; // %
  bloodSugar?: number; // mg/dL
  bloodSugarType?: "Fasting" | "PP" | "Random";
  recordedBy: string;
  notes?: string;
  respiratoryRate?: number;
  visitId?: string;
  caseId?: string;
};

export type PatientDocumentCategory =
  | "Blood Reports"
  | "Urine Reports"
  | "X-Ray"
  | "MRI"
  | "CT Scan"
  | "Sonography"
  | "ECG"
  | "Pathology Reports"
  | "Previous Prescriptions"
  | "Discharge Summary"
  | "Medical Certificates"
  | "Referral Letters"
  | "Other Documents"
  // Legacy v3 categories preserved for backwards compatibility
  | "Lab Report"
  | "Prescription Scan"
  | "Imaging"
  | "External Record"
  | "Consent"
  | "Other";

export type LabTestResult = {
  id: string;
  testName: string;
  value: number;
  unit: string;
  referenceRange: string;
};

export type PatientDocument = {
  id: string; // DOC-00001
  patientId: string;
  name: string;
  category: PatientDocumentCategory;
  date: string; // ISO YYYY-MM-DD (report date)
  fileType: string; // PDF, JPG, JPEG, PNG, WEBP
  sizeLabel: string;
  uploadedBy: string;
  notes?: string;
  previewDataUrl?: string; // Legacy only — new uploads use IndexedDB blobKey
  // Phase 3D extended metadata
  patientName?: string;
  fileName?: string;
  sizeBytes?: number;
  mimeType?: string;
  blobKey?: string;
  hasBlob?: boolean;
  isSample?: boolean;
  labName?: string;
  relatedCaseId?: string;
  doctorRemarks?: string;
  uploadedAt?: string; // ISO timestamp
  testResults?: LabTestResult[];
};

export type DoctorNoteCategory =
  | "Clinical"
  | "Follow-up"
  | "Administrative"
  | "Personal";

export type DoctorNote = {
  id: string; // NOTE-00001
  patientId: string;
  content: string;
  category: DoctorNoteCategory;
  author: string;
  createdAt: string; // ISO timestamp
  updatedAt?: string; // ISO timestamp
};

export type ClinicStoreState = {
  demoRemoved?: boolean;
  demoMedicinesAdded?: boolean;
  caseValidityDays?: number;
  pharmacy?: import("./admin-pharmacy").Pharmacy;
  version: number;
  seededAt: string;
  doctor: Doctor;
  staff: StaffMember[];
  patients: Patient[];
  appointments: Appointment[];
  queueTokens: QueueToken[];
  casePapers: CasePaper[];
  prescriptions: Prescription[];
  followUps: FollowUp[];
  invoices: Invoice[];
  payments: Payment[];
  medicines: Medicine[];
  suppliers: Supplier[];
  expenses: Expense[];
  notifications: ClinicNotification[];
  activityLogs: ActivityLog[];
  vitals: VitalRecord[];
  documents: PatientDocument[];
  patientNotes: DoctorNote[];
  doctorBreak?: DoctorBreakState;
  // Phase 06 Digital Clinical Case Paper & Consultation records
  clinicalCases?: import("./admin-case-types").ClinicalCase[];
  consultationVisits?: import("./admin-case-types").ConsultationVisit[];
  caseTemplates?: import("./admin-case-types").CaseTemplate[];
  caseRevisions?: import("./admin-case-types").CaseRevision[];
  caseActivityLogs?: import("./admin-case-types").CaseActivity[];
  doctorSnippets?: import("./admin-case-types").DoctorTextSnippet[];
  // Phase 07 Digital Prescriptions, Medicine Catalogue, Templates & Snippets
  digitalPrescriptions?: import("./admin-rx-types").DigitalPrescription[];
  prescriptionRevisions?: import("./admin-rx-types").PrescriptionRevision[];
  medicineCatalog?: import("./admin-rx-types").MedicineCatalogEntry[];
  savedMedicineEntries?: import("./admin-rx-types").SavedMedicineEntry[];
  prescriptionTemplates?: import("./admin-rx-types").PrescriptionTemplate[];
  instructionSnippets?: import("./admin-rx-types").InstructionSnippet[];
  // Phase 08 Billing, Payments, Outstanding, Refunds & Daily Closing (integer paise internally)
  billingMeta?: import("./admin-billing-types").BillingStoreMeta;
  billingPreferences?: import("./admin-billing-types").BillingPreferences;
  billingServices?: import("./admin-billing-types").BillingService[];
  billingInvoices?: import("./admin-billing-types").BillingInvoice[];
  billingPayments?: import("./admin-billing-types").BillingPayment[];
  billingReceipts?: import("./admin-billing-types").PaymentReceipt[];
  billingRefunds?: import("./admin-billing-types").BillingRefund[];
  billingAdjustments?: import("./admin-billing-types").InvoiceAdjustment[];
  cashMovements?: import("./admin-billing-types").CashMovement[];
  dailyClosings?: import("./admin-billing-types").DailyClosing[];
  // Phase 09 Medical Certificates, Clinical Documents, Letterhead & Print Center
  generatedDocuments?: import("./admin-documents-types").GeneratedDocument[];
  documentTemplates?: import("./admin-documents-types").DocumentTemplateDef[];
  referralRecipients?: import("./admin-documents-types").ReferralRecipient[];
  documentMeta?: import("./admin-documents-types").DocumentStoreMeta;
};

export type ClinicStats = {
  totalPatients: number;
  activePatients: number;
  totalAppointments: number;
  todaysAppointments: number;
  upcomingAppointments: number;
  waitingQueueCount: number;
  openCasesCount: number;
  activePrescriptionsCount: number;
  dueFollowUpsCount: number;
  overdueFollowUpsCount: number;
  lowStockMedicinesCount: number;
  outOfStockMedicinesCount: number;
  totalBilled: number;
  totalCollected: number;
  totalOutstanding: number;
  totalExpenses: number;
  netCashFlow: number;
  unreadNotificationsCount: number;
  pendingOnlineRequestsCount: number;
};
