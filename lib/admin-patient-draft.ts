import { toISODate } from "./admin-format";
import type { BloodGroup, Gender, Patient } from "./admin-types";

export const PATIENT_REG_DRAFT_KEY = "aastha_patient_reg_draft_v1";

export const TITLE_OPTIONS = [
  "Mr",
  "Mrs",
  "Miss",
  "Master",
  "Baby",
  "Other",
] as const;

export const BLOOD_GROUP_OPTIONS: readonly BloodGroup[] = [
  "Unknown",
  "A+",
  "A-",
  "B+",
  "B-",
  "O+",
  "O-",
  "AB+",
  "AB-",
];

export const MARITAL_STATUS_OPTIONS = [
  "Single",
  "Married",
  "Widowed",
  "Divorced",
  "Other",
] as const;

export const GUARDIAN_RELATION_OPTIONS = [
  "Father",
  "Mother",
  "Spouse",
  "Son",
  "Daughter",
  "Sibling",
  "Guardian",
  "Other",
] as const;

export const PATIENT_TYPE_OPTIONS = [
  "New",
  "Returning",
  "Chronic",
  "Pediatric",
  "Senior Citizen",
] as const;

export const REFERRAL_SOURCE_OPTIONS = [
  "Walk-in",
  "Google",
  "Friend",
  "Existing Patient",
  "Doctor Referral",
  "Other",
] as const;

export const LANGUAGE_OPTIONS = ["Gujarati", "Hindi", "English"] as const;

export const ALLERGY_PRESETS = [
  "Dust",
  "Pollen",
  "Penicillin",
  "Sulfa drugs",
  "Aspirin / NSAIDs",
  "Dairy / Lactose",
  "Peanuts",
  "Seafood",
  "Latex",
  "Perfume / Strong odor",
  "Cold weather",
];

export const CONDITION_PRESETS = [
  "Diabetes",
  "Hypertension",
  "Asthma",
  "Thyroid",
  "Heart Disease",
  "Migraine",
  "PCOS",
  "Arthritis",
  "Allergic Rhinitis",
  "Others",
];

export type PatientFormValues = {
  // Personal
  photoDataUrl: string;
  registrationDate: string; // YYYY-MM-DD
  registrationTime: string; // HH:mm
  title: "" | NonNullable<Patient["title"]>;
  name: string;
  dob: string;
  age: string;
  ageUnit: "Years" | "Months";
  ageIsApprox: boolean;
  gender: Gender;
  bloodGroup: BloodGroup;
  maritalStatus: "" | NonNullable<Patient["maritalStatus"]>;
  occupation: string;
  heightCm: string;
  weightKg: string;
  // Contact
  phone: string;
  alternatePhone: string;
  email: string;
  addressLine: string;
  area: string;
  city: string;
  district: string;
  state: string;
  pinCode: string;
  // Family & Emergency
  guardianName: string;
  guardianRelation: string;
  emergencyName: string;
  emergencyPhone: string;
  familyMemberIds: string[];
  // Medical
  allergiesList: string[];
  conditions: string[];
  currentMedications: string;
  previousSurgeries: string;
  familyHistory: string;
  pastTreatmentHistory: string;
  specialAlerts: string;
  medicalNotes: string;
  // Registration
  patientType: NonNullable<Patient["patientType"]>;
  referralSource: NonNullable<Patient["referralSource"]>;
  referredBy: string;
  assignedDoctor: string;
  initialFee: string;
  preferredLanguage: NonNullable<Patient["preferredLanguage"]>;
  remarks: string;
  status: Patient["status"];
};

export type StoredPatientDraft = {
  savedAt: string;
  source?: "form" | "quick-drawer";
  values: Partial<PatientFormValues>;
};

export function currentHHmm(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes(),
  ).padStart(2, "0")}`;
}

export function createEmptyPatientForm(
  defaultDoctorName = "Dr. Vijay J. Sagar",
): PatientFormValues {
  return {
    photoDataUrl: "",
    registrationDate: toISODate(new Date()),
    registrationTime: currentHHmm(),
    title: "",
    name: "",
    dob: "",
    age: "",
    ageUnit: "Years",
    ageIsApprox: false,
    gender: "Female",
    bloodGroup: "Unknown",
    maritalStatus: "",
    occupation: "",
    heightCm: "",
    weightKg: "",
    phone: "",
    alternatePhone: "",
    email: "",
    addressLine: "",
    area: "",
    city: "Rajkot",
    district: "Rajkot",
    state: "Gujarat",
    pinCode: "",
    guardianName: "",
    guardianRelation: "",
    emergencyName: "",
    emergencyPhone: "",
    familyMemberIds: [],
    allergiesList: [],
    conditions: [],
    currentMedications: "",
    previousSurgeries: "",
    familyHistory: "",
    pastTreatmentHistory: "",
    specialAlerts: "",
    medicalNotes: "",
    patientType: "New",
    referralSource: "Walk-in",
    referredBy: "",
    assignedDoctor: defaultDoctorName,
    initialFee: "500",
    preferredLanguage: "Gujarati",
    remarks: "",
    status: "Active",
  };
}

export function parseAllergiesToList(raw: string | undefined): string[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed.toLowerCase() === "none" ||
    trimmed.toLowerCase() === "none known" ||
    trimmed.toLowerCase() === "no known allergies"
  ) {
    return [];
  }
  return trimmed
    .split(/[,;|]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function formatAllergiesFromList(list: string[]): string {
  const clean = list.map((s) => s.trim()).filter(Boolean);
  return clean.length > 0 ? clean.join(", ") : "None known";
}

export function patientToFormValues(
  patient: Patient,
  defaultDoctorName = "Dr. Vijay J. Sagar",
): PatientFormValues {
  return {
    photoDataUrl: patient.photoDataUrl ?? "",
    registrationDate: patient.createdAt || toISODate(new Date()),
    registrationTime: patient.registrationTime ?? "10:00",
    title: patient.title ?? "",
    name: patient.name ?? "",
    dob: patient.dob ?? "",
    age: String(patient.age ?? ""),
    ageUnit: patient.ageUnit ?? "Years",
    ageIsApprox: Boolean(patient.ageIsApprox),
    gender: patient.gender ?? "Female",
    bloodGroup: patient.bloodGroup ?? "Unknown",
    maritalStatus: patient.maritalStatus ?? "",
    occupation: patient.occupation ?? "",
    heightCm: patient.heightCm != null ? String(patient.heightCm) : "",
    weightKg: patient.weightKg != null ? String(patient.weightKg) : "",
    phone: patient.phone ?? "",
    alternatePhone: patient.alternatePhone ?? "",
    email: patient.email ?? "",
    addressLine: patient.addressLine ?? "",
    area: patient.area ?? "",
    city: patient.city || "Rajkot",
    district: patient.district ?? "Rajkot",
    state: patient.state ?? "Gujarat",
    pinCode: patient.pinCode ?? "",
    guardianName: patient.guardianName ?? "",
    guardianRelation: patient.guardianRelation ?? "",
    emergencyName: patient.emergencyName ?? "",
    emergencyPhone: patient.emergencyPhone ?? "",
    familyMemberIds: patient.familyMemberIds ?? [],
    allergiesList: parseAllergiesToList(patient.allergies),
    conditions: patient.conditions ?? [],
    currentMedications: patient.currentMedications ?? "",
    previousSurgeries: patient.previousSurgeries ?? "",
    familyHistory: patient.familyHistory ?? "",
    pastTreatmentHistory: patient.pastTreatmentHistory ?? "",
    specialAlerts: patient.specialAlerts ?? "",
    medicalNotes: patient.medicalNotes ?? "",
    patientType: patient.patientType ?? (patient.totalVisits > 1 ? "Returning" : "New"),
    referralSource: patient.referralSource ?? "Walk-in",
    referredBy: patient.referredBy ?? "",
    assignedDoctor: patient.assignedDoctor ?? defaultDoctorName,
    initialFee: patient.initialFee != null ? String(patient.initialFee) : "500",
    preferredLanguage: patient.preferredLanguage ?? "Gujarati",
    remarks: patient.remarks ?? "",
    status: patient.status ?? "Active",
  };
}

export function isMaskedPhone(phone: string): boolean {
  return phone.includes("•") || phone.includes("*");
}

export function extractIndianMobileDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidIndianMobile(raw: string): boolean {
  const digits = extractIndianMobileDigits(raw);
  return /^[6-9]\d{9}$/.test(digits);
}

export function maskIndianMobile(raw: string): string {
  const trimmed = raw.trim();
  if (isMaskedPhone(trimmed)) return trimmed;
  const digits = extractIndianMobileDigits(trimmed).slice(-10);
  if (digits.length < 10) return trimmed;
  return `+91 ${digits.slice(0, 2)}•••• ${digits.slice(6)}`;
}

export function isValidPinCode(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  return /^\d{6}$/.test(trimmed);
}

export function isValidEmail(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function calcAgeFromDOB(
  dobISO: string,
  refDate = new Date(),
): { value: number; unit: "Years" | "Months" } | null {
  if (!dobISO) return null;
  const dob = new Date(`${dobISO}T12:00:00`);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date(
    refDate.getFullYear(),
    refDate.getMonth(),
    refDate.getDate(),
    12,
  );
  if (dob > today) return null;

  let years = today.getFullYear() - dob.getFullYear();
  let months = today.getMonth() - dob.getMonth();
  if (today.getDate() < dob.getDate()) {
    months--;
  }
  if (months < 0) {
    years--;
    months += 12;
  }
  if (years < 1) {
    const totalMonths = Math.max(0, months);
    return { value: totalMonths, unit: "Months" };
  }
  return { value: Math.min(120, years), unit: "Years" };
}

export function formatPatientAge(
  age: number | string,
  unit: "Years" | "Months" = "Years",
  isApprox = false,
): string {
  const n = Number(age);
  if (age === "" || !Number.isFinite(n) || n < 0) return "—";
  const prefix = isApprox ? "~" : "";
  if (unit === "Months") {
    return `${prefix}${Math.round(n)} ${Math.round(n) === 1 ? "mo" : "mos"}`;
  }
  return `${prefix}${Math.round(n)} ${Math.round(n) === 1 ? "yr" : "yrs"}`;
}

export function calcBMI(
  heightCmRaw: string | number,
  weightKgRaw: string | number,
): { value: number; category: string; tone: "ok" | "warn" | "info" } | null {
  const h = Number(heightCmRaw);
  const w = Number(weightKgRaw);
  if (!Number.isFinite(h) || !Number.isFinite(w) || h <= 30 || h > 260 || w <= 1 || w > 300) {
    return null;
  }
  const hm = h / 100;
  const value = Math.round((w / (hm * hm)) * 10) / 10;
  if (value < 18.5) return { value, category: "Underweight", tone: "info" };
  if (value < 25) return { value, category: "Normal", tone: "ok" };
  if (value < 30) return { value, category: "Overweight", tone: "warn" };
  return { value, category: "Obese", tone: "warn" };
}

export type DuplicateMatch = {
  patient: Patient;
  reasons: string[];
  severity: "strong" | "family-mobile";
};

export function findDuplicatePatients(
  patients: Patient[],
  candidate: { name: string; dob?: string; phone: string },
  excludeId?: string,
): DuplicateMatch[] {
  const nameNorm = candidate.name.trim().toLowerCase();
  const nameTokens = nameNorm.split(/\s+/).filter((t) => t.length >= 3);
  const rawDigits = extractIndianMobileDigits(candidate.phone);
  const tail4 = rawDigits.length >= 4 ? rawDigits.slice(-4) : "";
  const dob = candidate.dob?.trim() || "";

  if (nameNorm.length < 3 && !tail4 && !dob) return [];

  const matches: DuplicateMatch[] = [];

  for (const p of patients) {
    if (excludeId && p.id === excludeId) continue;

    const pName = p.name.trim().toLowerCase();
    const exactName = nameNorm.length >= 3 && pName === nameNorm;
    const partialName =
      !exactName &&
      nameNorm.length >= 4 &&
      (pName.includes(nameNorm) || nameNorm.includes(pName));
    const sharedFirstToken =
      !exactName &&
      !partialName &&
      nameTokens.length >= 2 &&
      pName.startsWith(nameTokens[0]);

    const pDigits = p.phone.replace(/\D/g, "");
    const pTail4 = pDigits.length >= 4 ? pDigits.slice(-4) : "";
    const phoneMatch = Boolean(tail4 && pTail4 && tail4 === pTail4);
    const dobMatch = Boolean(dob && p.dob && p.dob === dob);

    const reasons: string[] = [];
    if (exactName) reasons.push("Same name");
    else if (partialName) reasons.push("Similar name");
    else if (sharedFirstToken && (phoneMatch || dobMatch)) {
      reasons.push("Matching first name");
    }
    if (dobMatch) reasons.push("Same date of birth");
    if (phoneMatch) reasons.push("Same mobile ending");

    if (reasons.length === 0) continue;

    const isStrong =
      (exactName && (phoneMatch || dobMatch)) ||
      (exactName && !phoneMatch && !dobMatch) ||
      (partialName && (phoneMatch || dobMatch)) ||
      (dobMatch && phoneMatch);

    if (isStrong || phoneMatch) {
      matches.push({
        patient: p,
        reasons,
        severity: isStrong ? "strong" : "family-mobile",
      });
    }
  }

  return matches
    .sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "strong" ? -1 : 1))
    .slice(0, 5);
}

export function loadPatientDraft(): StoredPatientDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PATIENT_REG_DRAFT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      "values" in parsed &&
      typeof (parsed as StoredPatientDraft).values === "object"
    ) {
      return parsed as StoredPatientDraft;
    }
    return null;
  } catch {
    return null;
  }
}

export function savePatientDraft(
  values: Partial<PatientFormValues>,
  source: "form" | "quick-drawer" = "form",
): { ok: boolean; quotaExceeded?: boolean } {
  if (typeof window === "undefined") return { ok: false };
  try {
    const payload: StoredPatientDraft = {
      savedAt: new Date().toISOString(),
      source,
      values,
    };
    window.localStorage.setItem(PATIENT_REG_DRAFT_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch {
    // Retry without photo data URL in case the image pushed localStorage over quota
    if (values.photoDataUrl) {
      try {
        const lightPayload: StoredPatientDraft = {
          savedAt: new Date().toISOString(),
          source,
          values: { ...values, photoDataUrl: "" },
        };
        window.localStorage.setItem(
          PATIENT_REG_DRAFT_KEY,
          JSON.stringify(lightPayload),
        );
        return { ok: true, quotaExceeded: true };
      } catch {
        return { ok: false, quotaExceeded: true };
      }
    }
    return { ok: false, quotaExceeded: true };
  }
}

export function clearPatientDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PATIENT_REG_DRAFT_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function hasMeaningfulDraftData(
  values: Partial<PatientFormValues> | undefined,
): boolean {
  if (!values) return false;
  return Boolean(
    values.name?.trim() ||
      values.phone?.trim() ||
      values.dob?.trim() ||
      values.age?.trim() ||
      values.email?.trim() ||
      values.addressLine?.trim() ||
      values.area?.trim() ||
      values.medicalNotes?.trim() ||
      values.specialAlerts?.trim() ||
      values.guardianName?.trim() ||
      values.photoDataUrl ||
      (values.allergiesList && values.allergiesList.length > 0) ||
      (values.conditions && values.conditions.length > 0),
  );
}

/**
 * Compresses an uploaded image file client-side to a compact JPEG data URL
 * so it fits comfortably inside localStorage demo persistence.
 */
export function compressPatientPhoto(
  file: File,
  maxDimension = 256,
  quality = 0.72,
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please upload an image file (JPG, PNG, or WebP)."));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error("Image is too large. Please choose a photo under 8 MB."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("Unsupported image format."));
      img.onload = () => {
        const scale = Math.min(
          1,
          maxDimension / Math.max(img.width, img.height),
        );
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas image compression is unavailable."));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
