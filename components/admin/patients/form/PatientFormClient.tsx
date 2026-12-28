"use client";

import {
  AlertTriangle,
  ArrowLeft,
  CalendarPlus,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  FileHeart,
  FileText,
  History,
  MapPin,
  ReceiptText,
  Save,
  ShieldAlert,
  Stethoscope,
  Trash2,
  User,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  ConfirmDialog,
  DatePicker,
  EmptyState,
  FormField,
  Input,
  Modal,
  PatientAvatar,
  SearchableSelect,
  Select,
  Skeleton,
  Textarea,
  TimePicker,
} from "@/components/admin/ui";
import { formatDate, formatRelativeTime, toISODate } from "@/lib/admin-format";
import {
  ALLERGY_PRESETS,
  BLOOD_GROUP_OPTIONS,
  CONDITION_PRESETS,
  GUARDIAN_RELATION_OPTIONS,
  LANGUAGE_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  PATIENT_TYPE_OPTIONS,
  REFERRAL_SOURCE_OPTIONS,
  TITLE_OPTIONS,
  calcAgeFromDOB,
  calcBMI,
  clearPatientDraft,
  compressPatientPhoto,
  createEmptyPatientForm,
  findDuplicatePatients,
  formatAllergiesFromList,
  hasMeaningfulDraftData,
  isMaskedPhone,
  isValidEmail,
  isValidIndianMobile,
  isValidPinCode,
  loadPatientDraft,
  maskIndianMobile,
  patientToFormValues,
  savePatientDraft,
  type PatientFormValues,
  type StoredPatientDraft,
} from "@/lib/admin-patient-draft";
import { nextSequenceId } from "@/lib/admin-store";
import type { ClinicStoreState, Gender, Patient } from "@/lib/admin-types";
import { PatientMultiTagInput } from "./PatientMultiTagInput";
import { PatientSummaryPanel } from "./PatientSummaryPanel";

type SaveAction = "save" | "book" | "consult";

type PatientFormClientProps = {
  mode: "create" | "edit";
  patientId?: string;
};

function FormSection({
  id,
  icon: Icon,
  title,
  description,
  children,
  collapsible,
  expanded = true,
  onToggle,
  badge,
}: {
  id: string;
  icon: typeof User;
  title: string;
  description: string;
  children: ReactNode;
  collapsible?: boolean;
  expanded?: boolean;
  onToggle?: () => void;
  badge?: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="rounded-[14px] border border-[#e5e9ec] bg-white"
    >
      <div
        className={`flex items-start justify-between gap-3 px-5 py-4 sm:px-6 ${
          expanded ? "border-b border-[#eef1f3]" : ""
        }`}
      >
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-[#edf6f2] text-[#046c4b]">
            <Icon className="size-4" strokeWidth={1.9} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id={id}
                className="text-[15px] font-semibold tracking-[-0.015em] text-[#162123]"
              >
                {title}
              </h2>
              {badge}
            </div>
            <p className="mt-0.5 text-[12.5px] text-[#647175]">{description}</p>
          </div>
        </div>

        {collapsible && onToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#dce3e1] bg-white px-2.5 text-[12px] font-medium text-[#2c383b] transition-colors hover:bg-[#f6f8fa]"
          >
            <span>{expanded ? "Hide" : "Show"}</span>
            {expanded ? (
              <ChevronUp className="size-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="size-3.5" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {expanded && <div className="p-5 sm:p-6">{children}</div>}
    </section>
  );
}

function FormSkeleton() {
  return (
    <div className="space-y-5 pb-24">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-7 w-60" />
        </div>
        <Skeleton className="h-9 w-36 rounded-lg" />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Skeleton className="h-[340px] rounded-[14px]" />
          <Skeleton className="h-[260px] rounded-[14px]" />
        </div>
        <Skeleton className="h-[380px] rounded-[14px]" />
      </div>
    </div>
  );
}

export function PatientFormClient({ mode, patientId }: PatientFormClientProps) {
  const { state, ready } = useClinicStore();

  if (!ready || !state) {
    return <FormSkeleton />;
  }

  const existingPatient =
    mode === "edit" && patientId
      ? state.patients.find((p) => p.id === patientId) ?? null
      : null;

  if (mode === "edit" && !existingPatient) {
    return (
      <div className="py-10">
        <EmptyState
          icon={User}
          title="Patient record not found"
          description={`We could not find a patient with ID "${patientId ?? ""}". It may have been removed or reset.`}
          action={
            <Link
              href="/admin/patients"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#046c4b] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#03553b]"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>Back to Patients</span>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <PatientFormInner
      key={mode === "edit" ? existingPatient!.id : "create-new"}
      mode={mode}
      state={state}
      existingPatient={existingPatient}
    />
  );
}

function PatientFormInner({
  mode,
  state,
  existingPatient,
}: {
  mode: "create" | "edit";
  state: ClinicStoreState;
  existingPatient: Patient | null;
}) {
  const router = useRouter();
  const { actions } = useClinicStore();
  const {
    openBookAppointment,
    openPatientDetails,
    openPrintCenter,
    notify,
  } = useAdminActions();

  const defaultDoctorName = state.doctor.name || "Dr. Vijay J. Sagar";

  const displayPatientId = useMemo(() => {
    if (mode === "edit" && existingPatient) return existingPatient.id;
    return nextSequenceId(
      "AC",
      state.patients.map((p) => p.id),
    );
  }, [mode, existingPatient, state.patients]);

  // One-time lazy initialization: carries over quick-drawer handoff immediately,
  // or prompts to restore an in-progress form draft.
  const [initState] = useState<{
    values: PatientFormValues;
    promptDraft: StoredPatientDraft | null;
    carriedFromQuickDrawer: boolean;
  }>(() => {
    const empty = createEmptyPatientForm(defaultDoctorName);
    if (mode === "edit" && existingPatient) {
      return {
        values: patientToFormValues(existingPatient, defaultDoctorName),
        promptDraft: null,
        carriedFromQuickDrawer: false,
      };
    }
    const stored = loadPatientDraft();
    if (stored && hasMeaningfulDraftData(stored.values)) {
      if (stored.source === "quick-drawer") {
        return {
          values: { ...empty, ...stored.values },
          promptDraft: null,
          carriedFromQuickDrawer: true,
        };
      }
      return {
        values: empty,
        promptDraft: stored,
        carriedFromQuickDrawer: false,
      };
    }
    return {
      values: empty,
      promptDraft: null,
      carriedFromQuickDrawer: false,
    };
  });

  const [values, setValues] = useState<PatientFormValues>(initState.values);
  const [initialSnapshot, setInitialSnapshot] = useState(() =>
    JSON.stringify(initState.values),
  );
  const [promptDraft, setPromptDraft] = useState<StoredPatientDraft | null>(
    initState.promptDraft,
  );
  const [registeredPatient, setRegisteredPatient] = useState<Patient | null>(
    null,
  );
  const [showQuickDrawerBanner, setShowQuickDrawerBanner] = useState(
    initState.carriedFromQuickDrawer,
  );
  const [draftStatus, setDraftStatus] = useState<string | null>(
    initState.carriedFromQuickDrawer
      ? "Continued from Quick Register"
      : null,
  );
  const [medicalOpen, setMedicalOpen] = useState<boolean>(() => {
    if (mode === "create") {
      return Boolean(
        initState.values.allergiesList.length > 0 ||
          initState.values.medicalNotes.trim(),
      );
    }
    return Boolean(
      initState.values.allergiesList.length > 0 ||
        initState.values.conditions.length > 0 ||
        initState.values.currentMedications.trim() ||
        initState.values.previousSurgeries.trim() ||
        initState.values.familyHistory.trim() ||
        initState.values.pastTreatmentHistory.trim() ||
        initState.values.specialAlerts.trim() ||
        initState.values.medicalNotes.trim(),
    );
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [allowDuplicateAck, setAllowDuplicateAck] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [familyPickValue, setFamilyPickValue] = useState("");
  const submittingRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentSnapshot = useMemo(() => JSON.stringify(values), [values]);
  const isDirty = currentSnapshot !== initialSnapshot;

  // Auto-save create-mode drafts (debounced) without triggering synchronous setState on mount
  useEffect(() => {
    if (mode !== "create" || !isDirty || promptDraft || submitting) return;
    const timer = window.setTimeout(() => {
      const result = savePatientDraft(values, "form");
      if (result.quotaExceeded) {
        setDraftStatus("Draft saved without photo (storage limit reached)");
      } else if (result.ok) {
        const now = new Date();
        setDraftStatus(
          `Draft auto-saved at ${String(now.getHours()).padStart(2, "0")}:${String(
            now.getMinutes(),
          ).padStart(2, "0")}`,
        );
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [mode, isDirty, promptDraft, submitting, values]);

  // Warn user before leaving tab with unsaved changes
  useEffect(() => {
    if (!isDirty || submitting) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty, submitting]);

  const setField = <K extends keyof PatientFormValues>(
    key: K,
    value: PatientFormValues[K],
  ) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: "" }));
    }
    if (key === "name" || key === "dob" || key === "phone") {
      setAllowDuplicateAck(false);
    }
  };

  const handleDobChange = (dobISO: string) => {
    const computed = calcAgeFromDOB(dobISO);
    setValues((prev) => ({
      ...prev,
      dob: dobISO,
      ...(computed
        ? {
            age: String(computed.value),
            ageUnit: computed.unit,
            ageIsApprox: false,
          }
        : {}),
    }));
    setErrors((prev) => ({ ...prev, dob: "", age: "" }));
    setAllowDuplicateAck(false);
  };

  const handleAgeChange = (raw: string) => {
    setValues((prev) => ({
      ...prev,
      age: raw,
      // When user manually overrides age, clear exact DOB so we never fabricate a birth date
      dob: raw.trim() ? "" : prev.dob,
    }));
    if (errors.age || errors.dob) {
      setErrors((prev) => ({ ...prev, age: "", dob: "" }));
    }
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressPatientPhoto(file, 256, 0.72);
      setField("photoDataUrl", dataUrl);
      notify("Patient photo attached", "info");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not process image.",
        "error",
      );
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const bmi = useMemo(
    () => calcBMI(values.heightCm, values.weightKg),
    [values.heightCm, values.weightKg],
  );

  const duplicateMatches = useMemo(
    () =>
      findDuplicatePatients(
        state.patients,
        {
          name: values.name,
          dob: values.dob,
          phone: values.phone,
        },
        mode === "edit" ? existingPatient?.id : undefined,
      ),
    [state.patients, values.name, values.dob, values.phone, mode, existingPatient?.id],
  );

  const hasStrongDuplicate = duplicateMatches.some((m) => m.severity === "strong");

  const familyOptions = useMemo(() => {
    const excluded = new Set([
      ...(existingPatient ? [existingPatient.id] : []),
      ...values.familyMemberIds,
    ]);
    return state.patients
      .filter((p) => !excluded.has(p.id) && p.status !== "Archived")
      .map((p) => ({
        value: p.id,
        label: p.name,
        subtitle: `${p.id} · ${p.phone} · ${p.area}`,
      }));
  }, [state.patients, existingPatient, values.familyMemberIds]);

  const linkedFamilyPatients = useMemo(
    () =>
      values.familyMemberIds
        .map((id) => state.patients.find((p) => p.id === id))
        .filter((p): p is Patient => Boolean(p)),
    [values.familyMemberIds, state.patients],
  );

  const doctorOptions = useMemo(() => {
    const names = [defaultDoctorName];
    if (values.assignedDoctor && !names.includes(values.assignedDoctor)) {
      names.push(values.assignedDoctor);
    }
    return names.map((n) => ({ value: n, label: n }));
  }, [defaultDoctorName, values.assignedDoctor]);

  const validate = (): boolean => {
    const next: Record<string, string> = {};

    if (values.name.trim().length < 2) {
      next.name = "Enter the patient's full name.";
    }

    const hasDob = Boolean(values.dob.trim());
    const parsedAge = Number(values.age);
    const maxAge = values.ageUnit === "Months" ? 24 : 120;
    if (!hasDob && !values.age.trim()) {
      next.age = "Enter age or select date of birth.";
    } else if (
      values.age.trim() &&
      (!Number.isFinite(parsedAge) || parsedAge < 0 || parsedAge > maxAge)
    ) {
      next.age =
        values.ageUnit === "Months"
          ? "Enter age between 0 and 24 months."
          : "Enter age between 0 and 120 years.";
    }
    if (hasDob) {
      const parsedDob = calcAgeFromDOB(values.dob);
      if (!parsedDob) {
        next.dob = "Date of birth cannot be in the future.";
      }
    }

    if (!values.gender) {
      next.gender = "Select gender.";
    }

    if (!values.phone.trim()) {
      next.phone = "Enter a 10-digit Indian mobile number.";
    } else if (
      !isMaskedPhone(values.phone) &&
      !isValidIndianMobile(values.phone)
    ) {
      next.phone = "Enter a valid 10-digit mobile number starting with 6–9.";
    }

    if (
      values.alternatePhone.trim() &&
      !isMaskedPhone(values.alternatePhone) &&
      !isValidIndianMobile(values.alternatePhone)
    ) {
      next.alternatePhone = "Enter a valid 10-digit alternate mobile.";
    }

    if (
      values.emergencyPhone.trim() &&
      !isMaskedPhone(values.emergencyPhone) &&
      !isValidIndianMobile(values.emergencyPhone)
    ) {
      next.emergencyPhone = "Enter a valid 10-digit emergency mobile.";
    }

    if (!isValidEmail(values.email)) {
      next.email = "Enter a valid email address.";
    }

    if (!isValidPinCode(values.pinCode)) {
      next.pinCode = "PIN code must be exactly 6 digits.";
    }

    if (values.initialFee.trim()) {
      const feeNum = Number(values.initialFee);
      if (!Number.isFinite(feeNum) || feeNum < 0) {
        next.initialFee = "Fee cannot be negative.";
      }
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const buildPatientPayload = () => {
    const computedAge = values.dob
      ? calcAgeFromDOB(values.dob)
      : null;
    const finalAge = Math.round(
      computedAge ? computedAge.value : Number(values.age || 0),
    );
    const finalAgeUnit = computedAge ? computedAge.unit : values.ageUnit;
    const parsedHeight = values.heightCm.trim()
      ? Number(values.heightCm)
      : undefined;
    const parsedWeight = values.weightKg.trim()
      ? Number(values.weightKg)
      : undefined;
    const parsedFee = values.initialFee.trim()
      ? Number(values.initialFee)
      : undefined;
    const areaText =
      values.area.trim() ||
      values.addressLine.trim() ||
      existingPatient?.area ||
      "Rajkot Central";

    return {
      name: values.name.trim(),
      age: finalAge,
      ageUnit: finalAgeUnit,
      ageIsApprox: values.dob ? false : values.ageIsApprox,
      dob: values.dob.trim() || undefined,
      gender: values.gender,
      bloodGroup: values.bloodGroup,
      phone: maskIndianMobile(values.phone),
      alternatePhone: values.alternatePhone.trim()
        ? maskIndianMobile(values.alternatePhone)
        : undefined,
      email: values.email.trim() || undefined,
      addressLine: values.addressLine.trim() || undefined,
      area: areaText,
      city: values.city.trim() || "Rajkot",
      district: values.district.trim() || "Rajkot",
      state: values.state.trim() || "Gujarat",
      pinCode: values.pinCode.trim() || undefined,
      photoDataUrl: values.photoDataUrl || undefined,
      registrationTime: values.registrationTime || undefined,
      title: values.title || undefined,
      maritalStatus: values.maritalStatus || undefined,
      occupation: values.occupation.trim() || undefined,
      heightCm:
        parsedHeight && Number.isFinite(parsedHeight) ? parsedHeight : undefined,
      weightKg:
        parsedWeight && Number.isFinite(parsedWeight) ? parsedWeight : undefined,
      bmi: bmi?.value,
      guardianName: values.guardianName.trim() || undefined,
      guardianRelation: values.guardianRelation.trim() || undefined,
      emergencyName: values.emergencyName.trim() || undefined,
      emergencyPhone: values.emergencyPhone.trim()
        ? maskIndianMobile(values.emergencyPhone)
        : undefined,
      familyMemberIds:
        values.familyMemberIds.length > 0 ? values.familyMemberIds : undefined,
      allergies: formatAllergiesFromList(values.allergiesList),
      conditions: values.conditions.length > 0 ? values.conditions : undefined,
      currentMedications: values.currentMedications.trim() || undefined,
      previousSurgeries: values.previousSurgeries.trim() || undefined,
      familyHistory: values.familyHistory.trim() || undefined,
      pastTreatmentHistory: values.pastTreatmentHistory.trim() || undefined,
      specialAlerts: values.specialAlerts.trim() || undefined,
      medicalNotes: values.medicalNotes.trim() || undefined,
      patientType: values.patientType,
      referralSource: values.referralSource,
      referredBy: values.referredBy.trim() || undefined,
      assignedDoctor: values.assignedDoctor.trim() || defaultDoctorName,
      initialFee:
        parsedFee != null && Number.isFinite(parsedFee) ? parsedFee : undefined,
      preferredLanguage: values.preferredLanguage,
      remarks: values.remarks.trim() || undefined,
      status: values.status,
    };
  };

  const handleSaveDraftManual = () => {
    const res = savePatientDraft(values, "form");
    if (res.quotaExceeded) {
      setDraftStatus("Draft saved without photo (storage limit reached)");
      notify(
        "Draft saved without photo because browser storage is nearly full.",
        "info",
      );
    } else if (res.ok) {
      const now = new Date();
      setDraftStatus(
        `Draft saved at ${String(now.getHours()).padStart(2, "0")}:${String(
          now.getMinutes(),
        ).padStart(2, "0")}`,
      );
      notify("Registration draft saved locally");
    } else {
      notify("Unable to save draft in browser storage.", "error");
    }
  };

  const handleSubmit = (afterAction: SaveAction) => {
    if (submittingRef.current) return;

    if (!validate()) {
      notify("Please review the highlighted required fields.", "error");
      return;
    }

    if (mode === "create" && hasStrongDuplicate && !allowDuplicateAck) {
      notify(
        "Possible duplicate patient found. Review matches and confirm before saving.",
        "error",
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    try {
      const payload = buildPatientPayload();
      let savedPatient: Patient;

      if (mode === "edit" && existingPatient) {
        actions.updatePatient(existingPatient.id, {
          ...payload,
          // Always preserve original registration date & visit history
          createdAt: existingPatient.createdAt,
          totalVisits: existingPatient.totalVisits,
          lastVisit: existingPatient.lastVisit,
        });
        savedPatient = { ...existingPatient, ...payload };
        notify(`Updated ${savedPatient.name} (${savedPatient.id})`);
      } else {
        savedPatient = actions.createPatient({
          ...payload,
          createdAt: values.registrationDate || toISODate(new Date()),
        });
        clearPatientDraft();
        notify(`Registered ${savedPatient.name} (${savedPatient.id})`);
      }

      setInitialSnapshot(JSON.stringify(values));

      if (afterAction === "book") {
        router.push("/admin/patients");
        openBookAppointment({ initialPatientId: savedPatient.id });
        return;
      }

      if (afterAction === "consult") {
        const today = toISODate(new Date());
        const now = new Date();
        const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(
          now.getMinutes(),
        ).padStart(2, "0")}`;
        const existingActiveAppt = state.appointments.find(
          (a) =>
            a.patientId === savedPatient.id &&
            a.status !== "Cancelled" &&
            a.status !== "Completed" &&
            a.status !== "No Show",
        );

        let targetApptId: string;
        if (existingActiveAppt) {
          actions.updateAppointment(existingActiveAppt.id, {
            status: "In Consultation",
          });
          targetApptId = existingActiveAppt.id;
        } else {
          const newAppt = actions.createAppointment({
            patientId: savedPatient.id,
            patientName: savedPatient.name,
            doctorName: payload.assignedDoctor || defaultDoctorName,
            date: today,
            time: hhmm,
            durationMins: 20,
            type: mode === "edit" && savedPatient.totalVisits > 0
              ? "Follow-up"
              : "New Consultation",
            status: "In Consultation",
            mode: "Walk-in",
            reason:
              payload.medicalNotes?.slice(0, 80) ||
              "Walk-in consultation",
            fee: payload.initialFee ?? 500,
          });
          targetApptId = newAppt.id;
        }

        const token = actions.createQueueToken({
          patientId: savedPatient.id,
          patientName: savedPatient.name,
          appointmentId: targetApptId,
          checkedInAt: hhmm,
          session: now.getHours() < 15 ? "Morning" : "Evening",
          priority: "Normal",
          status: "In Consultation",
        });
        notify(
          `Started consultation with ${savedPatient.name} (Token #${String(
            token.tokenNumber,
          ).padStart(2, "0")})`,
        );
        router.push("/admin/dashboard");
        return;
      }

      if (mode === "create" && afterAction === "save") {
        submittingRef.current = false;
        setSubmitting(false);
        setRegisteredPatient(savedPatient);
        return;
      }

      router.push(
        mode === "edit" ? `/admin/patients/${savedPatient.id}` : "/admin/patients",
      );
    } catch {
      notify(
        "Could not save patient. Try removing the photo if browser storage is full.",
        "error",
      );
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleRequestCancel = () => {
    if (isDirty) {
      setConfirmDiscardOpen(true);
    } else {
      router.push("/admin/patients");
    }
  };

  const handleRestoreDraft = () => {
    if (!promptDraft) return;
    const restored: PatientFormValues = {
      ...createEmptyPatientForm(defaultDoctorName),
      ...promptDraft.values,
    };
    setValues(restored);
    setPromptDraft(null);
    if (
      restored.allergiesList.length > 0 ||
      restored.conditions.length > 0 ||
      restored.medicalNotes.trim() ||
      restored.specialAlerts.trim()
    ) {
      setMedicalOpen(true);
    }
    setDraftStatus("Restored saved draft");
    notify("Draft restored", "info");
  };

  const handleDiscardDraft = () => {
    clearPatientDraft();
    setPromptDraft(null);
    setDraftStatus(null);
    notify("Draft discarded", "info");
  };

  const medicalBadgeCount =
    values.allergiesList.length +
    values.conditions.length +
    (values.currentMedications.trim() ? 1 : 0) +
    (values.specialAlerts.trim() ? 1 : 0);

  return (
    <div className="space-y-5 pb-28">
      {/* 1. Page Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-[12px] font-medium text-[#647175]"
          >
            <span>Clinical</span>
            <span aria-hidden="true">/</span>
            <Link
              href="/admin/patients"
              className="transition-colors hover:text-[#046c4b]"
            >
              Patients
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#162123]">
              {mode === "edit" ? `Edit ${displayPatientId}` : "Register New"}
            </span>
          </nav>

          <div className="mt-1.5 flex flex-wrap items-center gap-3">
            <h1 className="text-[24px] font-semibold leading-[1.18] tracking-[-0.028em] text-[#162123] sm:text-[26px]">
              {mode === "edit" ? "Edit Patient" : "Register New Patient"}
            </h1>
            <span className="inline-flex items-center rounded-md border border-[#cde3d9] bg-[#edf6f2] px-2.5 py-0.5 font-mono text-[12.5px] font-semibold text-[#046c4b] tabular-nums">
              {displayPatientId}
            </span>
          </div>
          <p className="mt-1 text-[13.5px] text-[#5c696d]">
            {mode === "edit"
              ? "Update demographic, contact, emergency, and clinical details. Linked records stay intact."
              : "Complete patient intake with smart validation, duplicate check, and instant draft auto-save."}
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          icon={ArrowLeft}
          onClick={handleRequestCancel}
          className="h-9 self-start sm:self-auto"
        >
          Back to Patients
        </Button>
      </header>

      {/* Draft Recovery Banner */}
      {promptDraft && (
        <div
          role="status"
          className="flex flex-col justify-between gap-3 rounded-[14px] border border-[#cde3d9] bg-[#edf6f2] px-4 py-3.5 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <History
              className="mt-0.5 size-4 shrink-0 text-[#046c4b]"
              aria-hidden="true"
            />
            <div>
              <p className="text-[13px] font-semibold text-[#023b29]">
                Unsaved registration draft found
              </p>
              <p className="mt-0.5 text-[12px] text-[#1b4a3a]">
                Saved {formatRelativeTime(promptDraft.savedAt)}
                {promptDraft.values.name
                  ? ` for "${promptDraft.values.name}"`
                  : ""}
                . Would you like to continue where you left off?
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleDiscardDraft}>
              Discard Draft
            </Button>
            <Button size="sm" onClick={handleRestoreDraft}>
              Restore Draft
            </Button>
          </div>
        </div>
      )}

      {/* Quick Drawer Handoff Banner */}
      {showQuickDrawerBanner && (
        <div className="flex items-center justify-between gap-3 rounded-[14px] border border-[#c7dcff] bg-[#eff6ff] px-4 py-3 text-[12.5px] text-[#1e3a8a]">
          <p>
            Details entered in <strong>Quick Register</strong> have been carried
            over. Complete any additional sections below and save.
          </p>
          <button
            type="button"
            aria-label="Dismiss notice"
            onClick={() => setShowQuickDrawerBanner(false)}
            className="cursor-pointer rounded p-1 hover:bg-[#dbeafe]"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Duplicate Detection Warning */}
      {duplicateMatches.length > 0 && (
        <div
          role="status"
          className={`rounded-[14px] border p-4 ${
            hasStrongDuplicate
              ? "border-[#f5c2c0] bg-[#fef3f2]"
              : "border-[#f5d08a] bg-[#fffbeb]"
          }`}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className={`mt-0.5 size-4.5 shrink-0 ${
                hasStrongDuplicate ? "text-[#b42318]" : "text-[#d97706]"
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p
                className={`text-[13.5px] font-semibold ${
                  hasStrongDuplicate ? "text-[#912018]" : "text-[#92400e]"
                }`}
              >
                {hasStrongDuplicate
                  ? "Potential duplicate patient detected"
                  : "Existing family member shares this mobile number"}
              </p>
              <p
                className={`mt-0.5 text-[12.5px] ${
                  hasStrongDuplicate ? "text-[#7a271a]" : "text-[#78350f]"
                }`}
              >
                {hasStrongDuplicate
                  ? "Verify these existing records before creating a new profile. Family members sharing the same mobile number are always allowed."
                  : "You can continue registering this patient — family members are welcome to share the same mobile number."}
              </p>

              <ul className="mt-3 space-y-2">
                {duplicateMatches.map((match) => (
                  <li
                    key={match.patient.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/5 bg-white/80 px-3 py-2 text-[12.5px]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PatientAvatar
                        name={match.patient.name}
                        src={match.patient.photoDataUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#162123]">
                          {match.patient.name}{" "}
                          <span className="font-mono text-[11.5px] font-normal text-[#647175]">
                            ({match.patient.id})
                          </span>
                        </p>
                        <p className="text-[11.5px] text-[#5c696d]">
                          {match.patient.phone} · {match.patient.age}y ·{" "}
                          {match.reasons.join(", ")}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openPatientDetails(match.patient.id)}
                        className="cursor-pointer rounded-md border border-[#d5dcdf] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#046c4b] hover:bg-[#edf6f2]"
                      >
                        Preview
                      </button>
                      {mode === "create" && (
                        <Link
                          href={`/admin/patients/${match.patient.id}/edit`}
                          className="rounded-md px-2 py-1 text-[11.5px] font-medium text-[#475458] hover:bg-[#f3f6f5]"
                        >
                          Edit
                        </Link>
                      )}
                    </div>
                  </li>
                ))}
              </ul>

              {mode === "create" && hasStrongDuplicate && (
                <label className="mt-3 flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-[#7a271a]">
                  <input
                    type="checkbox"
                    checked={allowDuplicateAck}
                    onChange={(e) => setAllowDuplicateAck(e.target.checked)}
                    className="admin-checkbox"
                  />
                  <span>
                    I verified the list above — proceed and register as a new
                    patient (e.g. family member).
                  </span>
                </label>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Two-Column Main Content */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_316px] xl:grid-cols-[minmax(0,1fr)_344px]">
        <div className="space-y-5">
          {/* 2. Personal Information */}
          <FormSection
            id="sec-personal"
            icon={User}
            title="Personal Information"
            description="Photo, patient identity, date of birth, age, gender, and basic anthropometrics."
          >
            <div className="space-y-5">
              {/* Photo upload + Registration timestamp */}
              <div className="flex flex-col gap-4 rounded-xl border border-[#eef1f3] bg-[#fafbfb] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3.5">
                  <PatientAvatar
                    name={values.name.trim() || "?"}
                    src={values.photoDataUrl || undefined}
                    size="lg"
                    className="!size-14 !text-[17px]"
                  />
                  <div>
                    <p className="text-[13px] font-semibold text-[#162123]">
                      Patient Photo
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[#647175]">
                      JPG, PNG or WebP. Automatically compressed for fast local
                      storage.
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="sr-only"
                        id="patient-photo-input"
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        icon={Camera}
                        loading={uploadingPhoto}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        {values.photoDataUrl ? "Change Photo" : "Upload Photo"}
                      </Button>
                      {values.photoDataUrl && (
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Trash2}
                          onClick={() => setField("photoDataUrl", "")}
                          className="text-[#b42318] hover:bg-[#fef2f2] hover:text-[#b42318]"
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:w-[250px]">
                  <FormField label="Reg. Date" htmlFor="pf-reg-date">
                    <DatePicker
                      id="pf-reg-date"
                      value={values.registrationDate}
                      disabled={mode === "edit"}
                      onChange={(e) => setField("registrationDate", e.target.value)}
                    />
                  </FormField>
                  <FormField label="Reg. Time" htmlFor="pf-reg-time">
                    <TimePicker
                      id="pf-reg-time"
                      value={values.registrationTime}
                      disabled={mode === "edit"}
                      onChange={(e) => setField("registrationTime", e.target.value)}
                    />
                  </FormField>
                </div>
              </div>

              {/* Title + Full name */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[130px_minmax(0,1fr)]">
                <FormField label="Title" htmlFor="pf-title">
                  <Select
                    id="pf-title"
                    value={values.title}
                    onChange={(e) =>
                      setField("title", e.target.value as PatientFormValues["title"])
                    }
                    options={[
                      { value: "", label: "Select" },
                      ...TITLE_OPTIONS.map((t) => ({ value: t, label: t })),
                    ]}
                  />
                </FormField>

                <FormField
                  label="Full Name"
                  htmlFor="pf-name"
                  required
                  error={errors.name}
                >
                  <Input
                    id="pf-name"
                    placeholder="e.g. Dhavalbhai Mehta"
                    value={values.name}
                    onChange={(e) => setField("name", e.target.value)}
                    invalid={Boolean(errors.name)}
                    autoFocus={mode === "create"}
                  />
                </FormField>
              </div>

              {/* DOB + Age + Unit + Approximate */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <FormField
                    label="Date of Birth"
                    htmlFor="pf-dob"
                    hint="Auto-calculates exact age when selected."
                    error={errors.dob}
                  >
                    <DatePicker
                      id="pf-dob"
                      max={toISODate(new Date())}
                      value={values.dob}
                      onChange={(e) => handleDobChange(e.target.value)}
                      invalid={Boolean(errors.dob)}
                    />
                  </FormField>
                </div>

                <div className="sm:col-span-4">
                  <FormField
                    label="Age"
                    htmlFor="pf-age"
                    required={!values.dob}
                    error={errors.age}
                  >
                    <Input
                      id="pf-age"
                      type="number"
                      min={0}
                      max={values.ageUnit === "Months" ? 24 : 120}
                      placeholder={values.ageUnit === "Months" ? "e.g. 8" : "e.g. 34"}
                      value={values.age}
                      onChange={(e) => handleAgeChange(e.target.value)}
                      invalid={Boolean(errors.age)}
                    />
                  </FormField>
                </div>

                <div className="sm:col-span-3">
                  <FormField label="Unit" htmlFor="pf-age-unit">
                    <Select
                      id="pf-age-unit"
                      value={values.ageUnit}
                      onChange={(e) =>
                        setField("ageUnit", e.target.value as "Years" | "Months")
                      }
                      options={[
                        { value: "Years", label: "Years" },
                        { value: "Months", label: "Months" },
                      ]}
                    />
                  </FormField>
                </div>

                {!values.dob && (
                  <div className="sm:col-span-12 -mt-1.5">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] text-[#5c696d]">
                      <input
                        type="checkbox"
                        checked={values.ageIsApprox}
                        onChange={(e) => setField("ageIsApprox", e.target.checked)}
                        className="admin-checkbox"
                      />
                      <span>
                        Approximate age (no exact birth date will be assumed)
                      </span>
                    </label>
                  </div>
                )}
              </div>

              {/* Gender, Blood group, Marital status */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField
                  label="Gender"
                  htmlFor="pf-gender"
                  required
                  error={errors.gender}
                >
                  <Select
                    id="pf-gender"
                    value={values.gender}
                    onChange={(e) => setField("gender", e.target.value as Gender)}
                    options={[
                      { value: "Female", label: "Female" },
                      { value: "Male", label: "Male" },
                      { value: "Other", label: "Other" },
                    ]}
                  />
                </FormField>

                <FormField label="Blood Group" htmlFor="pf-blood">
                  <Select
                    id="pf-blood"
                    value={values.bloodGroup}
                    onChange={(e) =>
                      setField(
                        "bloodGroup",
                        e.target.value as PatientFormValues["bloodGroup"],
                      )
                    }
                    options={BLOOD_GROUP_OPTIONS.map((bg) => ({
                      value: bg,
                      label: bg,
                    }))}
                  />
                </FormField>

                <FormField label="Marital Status" htmlFor="pf-marital">
                  <Select
                    id="pf-marital"
                    value={values.maritalStatus}
                    onChange={(e) =>
                      setField(
                        "maritalStatus",
                        e.target.value as PatientFormValues["maritalStatus"],
                      )
                    }
                    options={[
                      { value: "", label: "Select" },
                      ...MARITAL_STATUS_OPTIONS.map((m) => ({
                        value: m,
                        label: m,
                      })),
                    ]}
                  />
                </FormField>
              </div>

              {/* Occupation, Height, Weight, Auto BMI */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <FormField label="Occupation" htmlFor="pf-occ">
                    <Input
                      id="pf-occ"
                      placeholder="e.g. Business, Homemaker"
                      value={values.occupation}
                      onChange={(e) => setField("occupation", e.target.value)}
                    />
                  </FormField>
                </div>

                <div className="sm:col-span-3">
                  <FormField label="Height (cm)" htmlFor="pf-height">
                    <Input
                      id="pf-height"
                      type="number"
                      min={30}
                      max={260}
                      placeholder="e.g. 168"
                      value={values.heightCm}
                      onChange={(e) => setField("heightCm", e.target.value)}
                    />
                  </FormField>
                </div>

                <div className="sm:col-span-3">
                  <FormField label="Weight (kg)" htmlFor="pf-weight">
                    <Input
                      id="pf-weight"
                      type="number"
                      min={1}
                      max={300}
                      step="0.1"
                      placeholder="e.g. 64"
                      value={values.weightKg}
                      onChange={(e) => setField("weightKg", e.target.value)}
                    />
                  </FormField>
                </div>

                <div className="sm:col-span-2">
                  <span className="mb-1.5 block text-[13px] font-medium text-[#162123]">
                    BMI
                  </span>
                  <div
                    className={`flex h-10 flex-col justify-center rounded-lg border px-2.5 text-center leading-tight ${
                      bmi
                        ? bmi.tone === "ok"
                          ? "border-[#cde3d9] bg-[#edf6f2] text-[#046c4b]"
                          : bmi.tone === "warn"
                            ? "border-[#f5d08a] bg-[#fffbeb] text-[#92400e]"
                            : "border-[#c7dcff] bg-[#eff6ff] text-[#1d4ed8]"
                        : "border-[#e5e9ec] bg-[#fafbfb] text-[#8a9799]"
                    }`}
                  >
                    <span className="text-[13px] font-semibold tabular-nums">
                      {bmi ? bmi.value : "—"}
                    </span>
                    {bmi && (
                      <span className="truncate text-[9.5px] font-medium">
                        {bmi.category}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </FormSection>

          {/* 3. Contact Information */}
          <FormSection
            id="sec-contact"
            icon={MapPin}
            title="Contact Information"
            description="Phone numbers, email address, and residential details."
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  label="Mobile Number"
                  htmlFor="pf-phone"
                  required
                  error={errors.phone}
                  hint={
                    isMaskedPhone(values.phone)
                      ? "Existing masked number preserved. Replace with 10 digits to update."
                      : "Stored masked for privacy inside this frontend demo."
                  }
                >
                  <div className="flex">
                    <span className="inline-flex h-10 shrink-0 items-center rounded-l-lg border border-r-0 border-[#cfd8d5] bg-[#f4f7f6] px-2.5 font-mono text-[12.5px] font-medium text-[#475458]">
                      +91
                    </span>
                    <Input
                      id="pf-phone"
                      type="tel"
                      inputMode="tel"
                      placeholder="9825012345"
                      value={values.phone}
                      onChange={(e) => setField("phone", e.target.value)}
                      invalid={Boolean(errors.phone)}
                      className="rounded-l-none"
                    />
                  </div>
                </FormField>

                <FormField
                  label="Alternate Mobile"
                  htmlFor="pf-alt-phone"
                  error={errors.alternatePhone}
                >
                  <div className="flex">
                    <span className="inline-flex h-10 shrink-0 items-center rounded-l-lg border border-r-0 border-[#cfd8d5] bg-[#f4f7f6] px-2.5 font-mono text-[12.5px] font-medium text-[#475458]">
                      +91
                    </span>
                    <Input
                      id="pf-alt-phone"
                      type="tel"
                      inputMode="tel"
                      placeholder="Optional"
                      value={values.alternatePhone}
                      onChange={(e) => setField("alternatePhone", e.target.value)}
                      invalid={Boolean(errors.alternatePhone)}
                      className="rounded-l-none"
                    />
                  </div>
                </FormField>
              </div>

              <FormField
                label="Email Address"
                htmlFor="pf-email"
                error={errors.email}
              >
                <Input
                  id="pf-email"
                  type="email"
                  placeholder="patient@example.com"
                  value={values.email}
                  onChange={(e) => setField("email", e.target.value)}
                  invalid={Boolean(errors.email)}
                />
              </FormField>

              <FormField label="Residential Address" htmlFor="pf-address">
                <Textarea
                  id="pf-address"
                  rows={2}
                  placeholder="House/Flat no., Society, Street landmark…"
                  value={values.addressLine}
                  onChange={(e) => setField("addressLine", e.target.value)}
                />
              </FormField>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <FormField label="Area / Locality" htmlFor="pf-area">
                  <Input
                    id="pf-area"
                    placeholder="e.g. Kalavad Road"
                    value={values.area}
                    onChange={(e) => setField("area", e.target.value)}
                  />
                </FormField>

                <FormField label="City" htmlFor="pf-city">
                  <Input
                    id="pf-city"
                    value={values.city}
                    onChange={(e) => setField("city", e.target.value)}
                  />
                </FormField>

                <FormField label="District" htmlFor="pf-district">
                  <Input
                    id="pf-district"
                    value={values.district}
                    onChange={(e) => setField("district", e.target.value)}
                  />
                </FormField>

                <FormField
                  label="PIN Code"
                  htmlFor="pf-pin"
                  error={errors.pinCode}
                >
                  <Input
                    id="pf-pin"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="360001"
                    value={values.pinCode}
                    onChange={(e) =>
                      setField(
                        "pinCode",
                        e.target.value.replace(/\D/g, "").slice(0, 6),
                      )
                    }
                    invalid={Boolean(errors.pinCode)}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="State" htmlFor="pf-state">
                  <Input
                    id="pf-state"
                    value={values.state}
                    onChange={(e) => setField("state", e.target.value)}
                  />
                </FormField>
              </div>
            </div>
          </FormSection>

          {/* 4. Family & Emergency Contact */}
          <FormSection
            id="sec-family"
            icon={Users}
            title="Family & Emergency Contact"
            description="Guardian details, emergency contact, and linked family patient profiles."
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  label="Father / Mother / Guardian Name"
                  htmlFor="pf-guardian"
                >
                  <Input
                    id="pf-guardian"
                    placeholder="e.g. Rameshbhai Patel"
                    value={values.guardianName}
                    onChange={(e) => setField("guardianName", e.target.value)}
                  />
                </FormField>

                <FormField label="Relationship" htmlFor="pf-relation">
                  <Select
                    id="pf-relation"
                    value={values.guardianRelation}
                    onChange={(e) => setField("guardianRelation", e.target.value)}
                    options={[
                      { value: "", label: "Select relationship" },
                      ...GUARDIAN_RELATION_OPTIONS.map((r) => ({
                        value: r,
                        label: r,
                      })),
                    ]}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  label="Emergency Contact Name"
                  htmlFor="pf-emerg-name"
                >
                  <Input
                    id="pf-emerg-name"
                    placeholder="Full name"
                    value={values.emergencyName}
                    onChange={(e) => setField("emergencyName", e.target.value)}
                  />
                </FormField>

                <FormField
                  label="Emergency Mobile"
                  htmlFor="pf-emerg-phone"
                  error={errors.emergencyPhone}
                >
                  <div className="flex">
                    <span className="inline-flex h-10 shrink-0 items-center rounded-l-lg border border-r-0 border-[#cfd8d5] bg-[#f4f7f6] px-2.5 font-mono text-[12.5px] font-medium text-[#475458]">
                      +91
                    </span>
                    <Input
                      id="pf-emerg-phone"
                      type="tel"
                      inputMode="tel"
                      placeholder="10-digit mobile"
                      value={values.emergencyPhone}
                      onChange={(e) => setField("emergencyPhone", e.target.value)}
                      invalid={Boolean(errors.emergencyPhone)}
                      className="rounded-l-none"
                    />
                  </div>
                </FormField>
              </div>

              <div className="border-t border-[#eef1f3] pt-4">
                <FormField
                  label="Link Existing Family Member"
                  htmlFor="pf-family-search"
                  hint="Search clinic records by name, AC ID, or phone to link family profiles."
                >
                  <SearchableSelect
                    id="pf-family-search"
                    value={familyPickValue}
                    options={familyOptions}
                    placeholder="Search and link a family member…"
                    searchPlaceholder="Search name, AC ID, or area…"
                    emptyLabel="No matching patients found"
                    onChange={(val) => {
                      if (!val) return;
                      if (!values.familyMemberIds.includes(val)) {
                        setField("familyMemberIds", [
                          ...values.familyMemberIds,
                          val,
                        ]);
                      }
                      setFamilyPickValue("");
                    }}
                  />
                </FormField>

                {linkedFamilyPatients.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {linkedFamilyPatients.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center gap-2 rounded-lg border border-[#dce3e1] bg-[#fafbfb] py-1.5 pl-2 pr-1.5 text-[12px]"
                      >
                        <PatientAvatar
                          name={member.name}
                          src={member.photoDataUrl}
                          size="sm"
                        />
                        <button
                          type="button"
                          onClick={() => openPatientDetails(member.id)}
                          className="cursor-pointer font-semibold text-[#162123] hover:text-[#046c4b]"
                        >
                          {member.name}
                        </button>
                        <span className="font-mono text-[11px] text-[#647175]">
                          {member.id}
                        </span>
                        <button
                          type="button"
                          aria-label={`Unlink ${member.name}`}
                          onClick={() =>
                            setField(
                              "familyMemberIds",
                              values.familyMemberIds.filter(
                                (id) => id !== member.id,
                              ),
                            )
                          }
                          className="grid size-5 cursor-pointer place-items-center rounded text-[#7a878a] hover:bg-[#fee2e2] hover:text-[#b42318]"
                        >
                          <X className="size-3" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </FormSection>

          {/* 5. Medical Information (Optional, Collapsible) */}
          <FormSection
            id="sec-medical"
            icon={FileHeart}
            title="Medical Information"
            description="Optional clinical background — allergies, conditions, history, and safety alerts."
            collapsible
            expanded={medicalOpen}
            onToggle={() => setMedicalOpen((prev) => !prev)}
            badge={
              medicalBadgeCount > 0 ? (
                <span className="rounded-md bg-[#edf6f2] px-1.5 py-0.5 text-[11px] font-semibold text-[#046c4b] tabular-nums">
                  {medicalBadgeCount} added
                </span>
              ) : (
                <span className="rounded-md bg-[#f4f7f6] px-1.5 py-0.5 text-[11px] font-medium text-[#647175]">
                  Optional
                </span>
              )
            }
          >
            <div className="space-y-5">
              <PatientMultiTagInput
                id="pf-allergies"
                label="Known Allergies"
                placeholder="Search allergies or type a custom entry…"
                presets={ALLERGY_PRESETS}
                value={values.allergiesList}
                onChange={(next) => setField("allergiesList", next)}
                tone="amber"
                hint="Shown prominently in patient preview and summary panel."
              />

              <PatientMultiTagInput
                id="pf-conditions"
                label="Existing Medical Conditions"
                placeholder="Select Diabetes, Hypertension, Asthma, or add custom…"
                presets={CONDITION_PRESETS}
                value={values.conditions}
                onChange={(next) => setField("conditions", next)}
                tone="emerald"
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Current Medications" htmlFor="pf-meds">
                  <Textarea
                    id="pf-meds"
                    rows={2}
                    placeholder="Ongoing prescriptions or supplements…"
                    value={values.currentMedications}
                    onChange={(e) =>
                      setField("currentMedications", e.target.value)
                    }
                  />
                </FormField>

                <FormField label="Previous Surgeries" htmlFor="pf-surgeries">
                  <Textarea
                    id="pf-surgeries"
                    rows={2}
                    placeholder="Past operations and year if known…"
                    value={values.previousSurgeries}
                    onChange={(e) =>
                      setField("previousSurgeries", e.target.value)
                    }
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Family Medical History" htmlFor="pf-fam-hist">
                  <Textarea
                    id="pf-fam-hist"
                    rows={2}
                    placeholder="Hereditary conditions, asthma, diabetes, cardiac…"
                    value={values.familyHistory}
                    onChange={(e) => setField("familyHistory", e.target.value)}
                  />
                </FormField>

                <FormField label="Past Treatment History" htmlFor="pf-past-tx">
                  <Textarea
                    id="pf-past-tx"
                    rows={2}
                    placeholder="Prior homeopathic or allopathic treatments…"
                    value={values.pastTreatmentHistory}
                    onChange={(e) =>
                      setField("pastTreatmentHistory", e.target.value)
                    }
                  />
                </FormField>
              </div>

              <div className="rounded-xl border border-[#f5c2c0] bg-[#fef7f6] p-3.5">
                <label
                  htmlFor="pf-alerts"
                  className="flex items-center gap-1.5 text-[13px] font-semibold text-[#912018]"
                >
                  <ShieldAlert className="size-4" aria-hidden="true" />
                  <span>Special Medical Alerts</span>
                </label>
                <p className="mt-0.5 text-[11.5px] text-[#7a271a]">
                  High-priority flags (e.g. Pacemaker, Pregnancy, Severe drug
                  reaction) surfaced in every patient preview.
                </p>
                <Input
                  id="pf-alerts"
                  placeholder="Optional critical clinical alert…"
                  value={values.specialAlerts}
                  onChange={(e) => setField("specialAlerts", e.target.value)}
                  className="mt-2 border-[#f2c6c3] bg-white"
                />
              </div>

              <FormField label="Additional Doctor Notes" htmlFor="pf-doc-notes">
                <Textarea
                  id="pf-doc-notes"
                  rows={3}
                  placeholder="Constitutional notes, lifestyle remarks, or clinical observations…"
                  value={values.medicalNotes}
                  onChange={(e) => setField("medicalNotes", e.target.value)}
                />
              </FormField>
            </div>
          </FormSection>

          {/* 6. Registration Information */}
          <FormSection
            id="sec-registration"
            icon={FileText}
            title="Registration Information"
            description="Visit classification, referral source, assigned doctor, fee, and language preference."
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField label="Patient Type" htmlFor="pf-type">
                  <Select
                    id="pf-type"
                    value={values.patientType}
                    onChange={(e) =>
                      setField(
                        "patientType",
                        e.target.value as PatientFormValues["patientType"],
                      )
                    }
                    options={PATIENT_TYPE_OPTIONS.map((t) => ({
                      value: t,
                      label: t,
                    }))}
                  />
                </FormField>

                <FormField label="Referral Source" htmlFor="pf-ref-src">
                  <Select
                    id="pf-ref-src"
                    value={values.referralSource}
                    onChange={(e) =>
                      setField(
                        "referralSource",
                        e.target.value as PatientFormValues["referralSource"],
                      )
                    }
                    options={REFERRAL_SOURCE_OPTIONS.map((r) => ({
                      value: r,
                      label: r,
                    }))}
                  />
                </FormField>

                <FormField label="Referring Person" htmlFor="pf-ref-by">
                  <Input
                    id="pf-ref-by"
                    placeholder="Doctor / patient / friend name"
                    value={values.referredBy}
                    onChange={(e) => setField("referredBy", e.target.value)}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField label="Assigned Doctor" htmlFor="pf-doctor">
                  <Select
                    id="pf-doctor"
                    value={values.assignedDoctor}
                    onChange={(e) => setField("assignedDoctor", e.target.value)}
                    options={doctorOptions}
                  />
                </FormField>

                <FormField
                  label="Initial Consultation Fee (₹)"
                  htmlFor="pf-fee"
                  error={errors.initialFee}
                >
                  <Input
                    id="pf-fee"
                    type="number"
                    min={0}
                    step={50}
                    value={values.initialFee}
                    onChange={(e) => setField("initialFee", e.target.value)}
                    invalid={Boolean(errors.initialFee)}
                  />
                </FormField>

                <FormField label="Preferred Language" htmlFor="pf-lang">
                  <Select
                    id="pf-lang"
                    value={values.preferredLanguage}
                    onChange={(e) =>
                      setField(
                        "preferredLanguage",
                        e.target.value as PatientFormValues["preferredLanguage"],
                      )
                    }
                    options={LANGUAGE_OPTIONS.map((l) => ({
                      value: l,
                      label: l,
                    }))}
                  />
                </FormField>
              </div>

              {mode === "edit" && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <FormField label="Record Status" htmlFor="pf-status">
                    <Select
                      id="pf-status"
                      value={values.status}
                      onChange={(e) =>
                        setField("status", e.target.value as Patient["status"])
                      }
                      options={[
                        { value: "Active", label: "Active" },
                        { value: "Inactive", label: "Inactive" },
                        { value: "Archived", label: "Archived" },
                      ]}
                    />
                  </FormField>
                </div>
              )}

              <FormField label="Additional Remarks" htmlFor="pf-remarks">
                <Textarea
                  id="pf-remarks"
                  rows={2}
                  placeholder="Reception notes, preferred visit slot, or billing comments…"
                  value={values.remarks}
                  onChange={(e) => setField("remarks", e.target.value)}
                />
              </FormField>
            </div>
          </FormSection>
        </div>

        {/* 7. Sticky Live Summary Panel */}
        <PatientSummaryPanel
          patientId={displayPatientId}
          mode={mode}
          values={values}
          draftStatus={draftStatus}
          totalVisits={existingPatient?.totalVisits}
        />
      </div>

      {/* 8. Sticky Bottom Action Bar */}
      <div className="sticky bottom-0 z-20 -mx-4 border-t border-[#dce3e1] bg-white/95 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="mx-auto flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-[12px] text-[#5c696d]">
            <Clock className="size-3.5 text-[#7a878a]" aria-hidden="true" />
            <span>
              {draftStatus
                ? draftStatus
                : mode === "edit"
                  ? `Editing ${displayPatientId} · Registered ${formatDate(values.registrationDate)}`
                  : isDirty
                    ? "Unsaved changes"
                    : "Ready to register"}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={submitting}
              onClick={handleRequestCancel}
            >
              Cancel
            </Button>

            {mode === "create" && (
              <Button
                variant="outline"
                size="sm"
                icon={Save}
                disabled={submitting}
                onClick={handleSaveDraftManual}
              >
                Save Draft
              </Button>
            )}

            <Button
              variant="secondary"
              size="sm"
              icon={CalendarPlus}
              loading={submitting}
              onClick={() => handleSubmit("book")}
            >
              Save &amp; Book Appointment
            </Button>

            <Button
              variant="secondary"
              size="sm"
              icon={Stethoscope}
              loading={submitting}
              onClick={() => handleSubmit("consult")}
            >
              Save &amp; Start Consultation
            </Button>

            <Button
              size="sm"
              icon={mode === "edit" ? Save : UserPlus}
              loading={submitting}
              onClick={() => handleSubmit("save")}
              className="px-4"
            >
              {mode === "edit" ? "Update Patient" : "Save Patient"}
            </Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDiscardOpen}
        onCancel={() => setConfirmDiscardOpen(false)}
        onConfirm={() => {
          setConfirmDiscardOpen(false);
          router.push("/admin/patients");
        }}
        title="Discard unsaved changes?"
        description={
          mode === "edit"
            ? "You have unsaved updates to this patient record. Leaving now will discard them."
            : "You have unsaved entries in this registration form. Leaving now will return to the patient directory."
        }
        confirmLabel="Discard & Leave"
        cancelLabel="Keep Editing"
      />

      {registeredPatient && (
        <Modal
          open={true}
          onClose={() => router.push(`/admin/patients/${registeredPatient.id}`)}
          title="Patient Registered Successfully"
          description={`${registeredPatient.name} (${registeredPatient.id}) is saved and ready for printing or consultation.`}
          size="md"
          footer={
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/admin/patients")}
            >
              Back to Directory
            </Button>
          }
        >
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-[#cde3d9] bg-[#edf6f2] p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#046c4b] text-white">
                <CheckCircle2 className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold text-[#162123]">
                  {[registeredPatient.title, registeredPatient.name]
                    .filter(Boolean)
                    .join(" ")}
                </p>
                <p className="font-mono text-[12px] font-semibold text-[#046c4b]">
                  {registeredPatient.id} · {registeredPatient.phone}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Button
                icon={CreditCard}
                onClick={() =>
                  openPrintCenter({
                    docType: "id-card",
                    patientIds: [registeredPatient.id],
                  })
                }
                className="justify-center"
              >
                Print ID Card
              </Button>
              <Button
                variant="outline"
                icon={ReceiptText}
                onClick={() =>
                  openPrintCenter({
                    docType: "registration-slip",
                    patientIds: [registeredPatient.id],
                  })
                }
                className="justify-center"
              >
                Print Registration Slip
              </Button>
              <Button
                variant="outline"
                icon={CalendarPlus}
                onClick={() => {
                  const pid = registeredPatient.id;
                  setRegisteredPatient(null);
                  router.push(`/admin/patients/${pid}`);
                  openBookAppointment({ initialPatientId: pid });
                }}
                className="justify-center"
              >
                Book Appointment
              </Button>
              <Button
                variant="outline"
                icon={Stethoscope}
                onClick={() => {
                  const pid = registeredPatient.id;
                  const pName = registeredPatient.name;
                  const now = new Date();
                  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(
                    now.getMinutes(),
                  ).padStart(2, "0")}`;
                  const appt = actions.createAppointment({
                    patientId: pid,
                    patientName: pName,
                    doctorName: registeredPatient.assignedDoctor || defaultDoctorName,
                    date: toISODate(now),
                    time: hhmm,
                    durationMins: 20,
                    type: "New Consultation",
                    status: "In Consultation",
                    mode: "Walk-in",
                    reason:
                      registeredPatient.medicalNotes?.slice(0, 80) ||
                      "Walk-in consultation",
                    fee: registeredPatient.initialFee ?? 500,
                  });
                  actions.createQueueToken({
                    patientId: pid,
                    patientName: pName,
                    appointmentId: appt.id,
                    checkedInAt: hhmm,
                    session: now.getHours() < 15 ? "Morning" : "Evening",
                    priority: "Normal",
                    status: "In Consultation",
                  });
                  notify(`Started consultation with ${pName}`);
                  router.push("/admin/dashboard");
                }}
                className="justify-center"
              >
                Start Consultation
              </Button>
            </div>

            <Button
              variant="secondary"
              icon={User}
              onClick={() => router.push(`/admin/patients/${registeredPatient.id}`)}
              className="w-full justify-center"
            >
              View Profile
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
