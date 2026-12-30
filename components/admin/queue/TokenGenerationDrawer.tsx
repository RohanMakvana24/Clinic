"use client";

import {
  AlertCircle,
  CalendarCheck,
  Printer,
  Ticket,
  UserPlus,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  FormField,
  Input,
  SearchableSelect,
  Select,
  SideDrawer,
  Tabs,
  Textarea,
} from "@/components/admin/ui";
import { formatTime } from "@/lib/admin-format";
import {
  computeWaitingPositions,
  findDuplicateActiveToken,
  formatDurationLabel,
  formatTokenNumber,
  getKolkataHHMM,
  getNextDailyTokenNumber,
  isTokenOnDate,
} from "@/lib/admin-queue";
import type {
  AppointmentType,
  Gender,
  QueuePriority,
  QueueToken,
} from "@/lib/admin-types";
import { clinic } from "@/lib/clinic-data";

export type TokenDrawerMode = "appointment" | "existing" | "walkin";

type TokenGenerationDrawerProps = {
  open: boolean;
  initialMode?: TokenDrawerMode;
  todayISO: string;
  baseConsultMins: number;
  onClose: () => void;
  onGenerated: (token: QueueToken, shouldPrint: boolean) => void;
  onError: (message: string) => void;
};

const VISIT_TYPES: AppointmentType[] = [
  "New Consultation",
  "Follow-up",
  "Acute Review",
  "Tele-Review",
];

export function TokenGenerationDrawer({
  open,
  initialMode = "existing",
  todayISO,
  baseConsultMins,
  onClose,
  onGenerated,
  onError,
}: TokenGenerationDrawerProps) {
  const { state, actions } = useClinicStore();

  const [mode, setMode] = useState<TokenDrawerMode>(initialMode);
  const [selectedApptId, setSelectedApptId] = useState("");
  const [selectedPatientId, setSelectedPatientId] = useState("");

  // Inline walk-in registration fields
  const [walkName, setWalkName] = useState("");
  const [walkPhone, setWalkPhone] = useState("");
  const [walkAge, setWalkAge] = useState("");
  const [walkGender, setWalkGender] = useState<Gender>("Male");
  const [walkArea, setWalkArea] = useState("Rajkot");

  // Shared token options
  const [visitType, setVisitType] = useState<AppointmentType>("New Consultation");
  const [doctorName, setDoctorName] = useState(clinic.doctor);
  const [priority, setPriority] = useState<"Normal" | "Priority">("Normal");
  const [remarks, setRemarks] = useState("");

  const todaysTokens = useMemo(
    () => (state ? state.queueTokens.filter((t) => isTokenOnDate(t, todayISO)) : []),
    [state, todayISO],
  );

  const nextTokenNum = useMemo(
    () => getNextDailyTokenNumber(state?.queueTokens ?? [], todayISO),
    [state, todayISO],
  );

  const previewPosition = useMemo(() => {
    const waiting = computeWaitingPositions(todaysTokens, baseConsultMins);
    const activeConsult = todaysTokens.some((t) => t.status === "In Consultation");
    // Priority tokens jump ahead of Normal waiting tokens
    const existingPriorityWaiting = todaysTokens.filter(
      (t) =>
        t.status === "Waiting" &&
        (t.priority === "Priority" || t.priority === "Urgent"),
    ).length;
    const pos =
      priority === "Priority" ? existingPriorityWaiting + 1 : waiting.size + 1;
    const waitMins = (activeConsult ? pos : Math.max(0, pos - 1)) * baseConsultMins;
    return { pos, waitMins };
  }, [todaysTokens, baseConsultMins, priority]);

  const confirmedAppointments = useMemo(() => {
    if (!state) return [];
    const activeApptIds = new Set(
      todaysTokens
        .filter((t) => t.appointmentId && (t.status === "Waiting" || t.status === "In Consultation"))
        .map((t) => t.appointmentId as string),
    );
    return state.appointments
      .filter(
        (a) =>
          (a.date === todayISO || a.status === "Confirmed" || a.status === "Checked In") &&
          a.status !== "Cancelled" &&
          a.status !== "Completed" &&
          a.status !== "No Show" &&
          a.status !== "Requested" &&
          !activeApptIds.has(a.id),
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  }, [state, todayISO, todaysTokens]);

  const appointmentOptions = useMemo(
    () =>
      confirmedAppointments.map((a) => ({
        value: a.id,
        label: `${a.patientName} (${a.id})`,
        sublabel: `${formatTime(a.time)} · ${a.type} · ${a.status}`,
      })),
    [confirmedAppointments],
  );

  const patientOptions = useMemo(
    () =>
      (state?.patients ?? [])
        .filter((p) => p.status !== "Archived")
        .map((p) => ({
          value: p.id,
          label: p.name,
          sublabel: `${p.id} · ${p.phone} · ${p.age}y ${p.gender}`,
        })),
    [state],
  );

  const doctorOptions = useMemo(() => {
    const names = new Set<string>([clinic.doctor]);
    if (state?.doctor.name) names.add(state.doctor.name);
    return [...names].map((n) => ({ value: n, label: n }));
  }, [state]);

  const duplicateToken = useMemo(() => {
    if (!state) return null;
    if (mode === "appointment" && selectedApptId) {
      return findDuplicateActiveToken(state.queueTokens, todayISO, {
        appointmentId: selectedApptId,
      });
    }
    if (mode === "existing" && selectedPatientId) {
      return findDuplicateActiveToken(state.queueTokens, todayISO, {
        patientId: selectedPatientId,
      });
    }
    return null;
  }, [state, mode, selectedApptId, selectedPatientId, todayISO]);

  const handleSubmit = (shouldPrint: boolean) => {
    if (!state) return;

    const nowMs = Date.now();
    const hhmm = getKolkataHHMM(nowMs);
    const hourNum = Number(hhmm.slice(0, 2));
    const session: "Morning" | "Evening" = hourNum < 15 ? "Morning" : "Evening";
    const nowIso = new Date(nowMs).toISOString();

    let patientId = "";
    let patientName = "";
    let appointmentId: string | undefined;
    let resolvedVisitType: AppointmentType = visitType;
    let source: "Appointment" | "Walk-in" = "Walk-in";

    if (mode === "appointment") {
      const appt = state.appointments.find((a) => a.id === selectedApptId);
      if (!appt) {
        onError("Please select a confirmed appointment.");
        return;
      }
      if (!appt.patientId || appt.patientId === "PENDING") {
        onError("Link or register this patient record before issuing a token.");
        return;
      }
      const dup = findDuplicateActiveToken(state.queueTokens, todayISO, {
        appointmentId: appt.id,
      });
      if (dup) {
        onError(
          `Active Token ${formatTokenNumber(dup.tokenNumber)} already exists for ${appt.id}.`,
        );
        return;
      }
      patientId = appt.patientId;
      patientName = appt.patientName;
      appointmentId = appt.id;
      resolvedVisitType = appt.type;
      source = "Appointment";
    } else if (mode === "existing") {
      const pat = state.patients.find((p) => p.id === selectedPatientId);
      if (!pat) {
        onError("Please select a registered patient.");
        return;
      }
      const dup = findDuplicateActiveToken(state.queueTokens, todayISO, {
        patientId: pat.id,
      });
      if (dup) {
        onError(
          `${pat.name} already holds active Token ${formatTokenNumber(dup.tokenNumber)} today.`,
        );
        return;
      }
      patientId = pat.id;
      patientName = pat.name;
      source = "Walk-in";
    } else {
      const cleanName = walkName.trim();
      const cleanPhone = walkPhone.replace(/\D/g, "");
      const parsedAge = Number(walkAge);
      if (cleanName.length < 2) {
        onError("Enter the walk-in patient's full name.");
        return;
      }
      if (cleanPhone.length < 10) {
        onError("Enter a valid 10-digit mobile number.");
        return;
      }
      if (!Number.isFinite(parsedAge) || parsedAge < 0 || parsedAge > 120) {
        onError("Enter a valid age between 0 and 120.");
        return;
      }
      const createdPatient = actions.createPatient({
        name: cleanName,
        phone: `+91 ${cleanPhone.slice(-10, -5)} ${cleanPhone.slice(-5)}`,
        age: Math.round(parsedAge),
        gender: walkGender,
        area: walkArea.trim() || "Rajkot",
        city: "Rajkot",
        allergies: "None known",
        bloodGroup: "Unknown",
        conditions: [],
        remarks: remarks.trim() || undefined,
        status: "Active",
        referralSource: "Walk-in",
        assignedDoctor: doctorName,
        createdAt: todayISO,
      });
      patientId = createdPatient.id;
      patientName = createdPatient.name;
      source = "Walk-in";
    }

    const token = actions.createQueueToken({
      patientId,
      patientName,
      appointmentId,
      checkedInAt: hhmm,
      checkedInAtIso: nowIso,
      dateISO: todayISO,
      session,
      priority: priority as QueuePriority,
      status: "Waiting",
      visitType: resolvedVisitType,
      doctorName,
      source,
      remarks: remarks.trim() || undefined,
      positionAtIssue: previewPosition.pos,
      estimatedWaitAtIssueMins: previewPosition.waitMins,
    });

    onGenerated(token, shouldPrint);
  };

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title="Generate Queue Token"
      description={`Sequential daily numbering resets each clinic day (${todayISO}).`}
      widthClass="max-w-[500px]"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={Ticket}
              disabled={Boolean(duplicateToken)}
              onClick={() => handleSubmit(false)}
            >
              Issue Token
            </Button>
            <Button
              size="sm"
              icon={Printer}
              disabled={Boolean(duplicateToken)}
              onClick={() => handleSubmit(true)}
            >
              Save &amp; Print Slip
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Token Preview Banner */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#cce4d9] bg-[#edf6f2] px-4 py-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#046c4b]">
              Next Daily Token
            </p>
            <p className="mt-0.5 text-[12px] text-[#35554a] tabular-nums">
              Est. Position <strong>#{previewPosition.pos}</strong> · ~
              {formatDurationLabel(previewPosition.waitMins)} wait (est.)
            </p>
          </div>
          <span className="font-mono text-[28px] font-bold leading-none tracking-[0.03em] text-[#046c4b] tabular-nums">
            {formatTokenNumber(nextTokenNum)}
          </span>
        </div>

        {/* Source Mode Switcher */}
        <Tabs
          variant="segmented"
          activeId={mode}
          onChange={(id) => {
            setMode(id as TokenDrawerMode);
          }}
          items={[
            { id: "appointment", label: "Existing appointment", icon: CalendarCheck },
            { id: "existing", label: "Existing Patient", icon: Users },
            { id: "walkin", label: "New Walk-in", icon: UserPlus },
          ]}
          className="w-full"
        />

        {/* Duplicate Warning */}
        {duplicateToken && (
          <div className="flex items-start gap-2 rounded-lg border border-[#fecdca] bg-[#fef2f2] px-3 py-2.5 text-[12.5px] text-[#b42318]">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              An active token (
              <strong>Token {formatTokenNumber(duplicateToken.tokenNumber)}</strong>,{" "}
              {duplicateToken.status}) already exists for this visit today.
            </span>
          </div>
        )}

        {/* Mode-specific Fields */}
        {mode === "appointment" && (
          <FormField
            label="Today's Confirmed Appointment"
            htmlFor="tok-appt"
            hint={
              appointmentOptions.length === 0
                ? "All confirmed appointments already have active tokens or none are scheduled."
                : "Selecting an appointment automatically marks it Waiting once the token is issued."
            }
          >
            <SearchableSelect
              value={selectedApptId}
              onChange={(val) => {
                setSelectedApptId(val);
                const appt = state?.appointments.find((a) => a.id === val);
                if (appt) {
                  setVisitType(appt.type);
                  if (appt.doctorName) setDoctorName(appt.doctorName);
                }
              }}
              options={appointmentOptions}
              placeholder="Search confirmed appointment..."
            />
          </FormField>
        )}

        {mode === "existing" && (
          <FormField label="Search Registered Patient" htmlFor="tok-patient">
            <SearchableSelect
              value={selectedPatientId}
              onChange={setSelectedPatientId}
              options={patientOptions}
              placeholder="Search by name, ID, or mobile..."
            />
          </FormField>
        )}

        {mode === "walkin" && (
          <div className="space-y-3 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3.5">
            <p className="text-[12px] font-semibold text-[#162123]">
              Quick Walk-in Registration
            </p>
            <FormField label="Full Name *" htmlFor="wk-name">
              <Input
                id="wk-name"
                value={walkName}
                onChange={(e) => setWalkName(e.target.value)}
                placeholder="e.g., Rameshbhai Patel"
              />
            </FormField>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Mobile Number *" htmlFor="wk-phone">
                <Input
                  id="wk-phone"
                  inputMode="tel"
                  value={walkPhone}
                  onChange={(e) => setWalkPhone(e.target.value)}
                  placeholder="98250 12345"
                />
              </FormField>
              <FormField label="Area / Locality" htmlFor="wk-area">
                <Input
                  id="wk-area"
                  value={walkArea}
                  onChange={(e) => setWalkArea(e.target.value)}
                  placeholder="Rajkot"
                />
              </FormField>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Age *" htmlFor="wk-age">
                <Input
                  id="wk-age"
                  type="number"
                  min={0}
                  max={120}
                  value={walkAge}
                  onChange={(e) => setWalkAge(e.target.value)}
                  placeholder="Years"
                />
              </FormField>
              <FormField label="Gender" htmlFor="wk-gender">
                <Select
                  id="wk-gender"
                  value={walkGender}
                  onChange={(e) => setWalkGender(e.target.value as Gender)}
                  options={[
                    { value: "Male", label: "Male" },
                    { value: "Female", label: "Female" },
                    { value: "Other", label: "Other" },
                  ]}
                />
              </FormField>
            </div>
          </div>
        )}

        {/* Shared Visit & Priority Fields */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Visit Type" htmlFor="tok-visit">
            <Select
              id="tok-visit"
              value={visitType}
              onChange={(e) => setVisitType(e.target.value as AppointmentType)}
              options={VISIT_TYPES.map((v) => ({ value: v, label: v }))}
            />
          </FormField>
          <FormField label="Assigned Doctor" htmlFor="tok-doctor">
            <Select
              id="tok-doctor"
              value={doctorName}
              onChange={(e) => setDoctorName(e.target.value)}
              options={doctorOptions}
            />
          </FormField>
        </div>

        <FormField
          label="Queue Priority"
          htmlFor="tok-priority"
          hint="Priority tokens appear ahead of Normal tokens while preserving arrival order inside each group."
        >
          <div id="tok-priority" className="grid grid-cols-2 gap-2">
            {(["Normal", "Priority"] as const).map((level) => {
              const active = priority === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => setPriority(level)}
                  className={`h-9 cursor-pointer rounded-lg border text-[13px] font-medium transition-colors ${
                    active
                      ? level === "Priority"
                        ? "border-[#d97706] bg-[#fff8eb] text-[#b45309]"
                        : "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                      : "border-[#d5dcdf] bg-white text-[#475458] hover:bg-[#f6f8fa]"
                  }`}
                >
                  {level}
                </button>
              );
            })}
          </div>
        </FormField>

        <FormField
          label="Internal Remarks (optional)"
          htmlFor="tok-remarks"
          hint="Reception only — never printed on the patient token slip."
        >
          <Textarea
            id="tok-remarks"
            rows={2}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="e.g., Senior citizen, fasting lab review..."
          />
        </FormField>
      </div>
    </SideDrawer>
  );
}
