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

export type StaffRole = "Receptionist" | "Dispenser" | "Clinic Assistant";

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
  | "Scheduled"
  | "Confirmed"
  | "Checked In"
  | "In Consultation"
  | "Completed"
  | "Cancelled"
  | "No Show";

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
  reason: string;
  notes?: string;
  fee: number;
  createdAt: string;
};

export type QueueStatus = "Waiting" | "In Consultation" | "Completed" | "Skipped";

export type QueueToken = {
  id: string; // Q-001
  tokenNumber: number;
  patientId: string;
  patientName: string;
  appointmentId?: string;
  checkedInAt: string; // HH:mm
  session: "Morning" | "Evening";
  priority: "Normal" | "Follow-up" | "Urgent";
  status: QueueStatus;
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
};

export type Supplier = {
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
};
