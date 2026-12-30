"use client";

import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  History,
  Link2,
  Pill,
  Printer,
  ShieldCheck,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useSimple } from "../simple/Mode";
import { useRole } from "../management/Roles";
import { useMemo, useState } from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  ConfirmDialog,
  DatePicker,
  FormField,
  PatientAvatar,
  SideDrawer,
  StatusBadge,
} from "@/components/admin/ui";
import {
  buildAppointmentHistory,
  type EnrichedAppointmentRow,
} from "@/lib/admin-appointments";
import { formatDate, formatINR, formatTime, toISODate } from "@/lib/admin-format";
import {
  findPatientMatchesForRequest,
  formatSubmittedTimestamp,
} from "@/lib/admin-online-requests";
import { getClinicHoursSummary, getSlotsForDate } from "@/lib/admin-slots";
import type { CancellationReasonCategory, Patient } from "@/lib/admin-types";
import { AppointmentActivityTimeline } from "./AppointmentActivityTimeline";
import { CancelRejectModal } from "./CancelRejectModal";
import { RescheduleAppointmentModal } from "./RescheduleAppointmentModal";

type OnlineRequestReviewDrawerProps = {
  appointment: EnrichedAppointmentRow;
  onClose: () => void;
  onNotify: (message: string, variant?: "success" | "error" | "info") => void;
};

export function OnlineRequestReviewDrawer({
  appointment,
  onClose,
  onNotify,
}: OnlineRequestReviewDrawerProps) {
  const { state, actions } = useClinicStore();
  const simple = useSimple();
  const nurse = useRole() === "Receptionist";
  const { openPrintCenter } = useAdminActions();
  const todayISO = toISODate(new Date());

  const [mode, setMode] = useState<"review" | "suggest">("review");
  const [suggestDate, setSuggestDate] = useState(appointment.date);
  const [suggestTime, setSuggestTime] = useState("");
  const [showReschedule, setShowReschedule] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [confirmLinkPatient, setConfirmLinkPatient] = useState<Patient | null>(
    null,
  );

  const isLinked =
    Boolean(appointment.patient) && appointment.patientId !== "PENDING";
  const isPending =
    appointment.status === "Requested" || appointment.status === "Scheduled";

  // Fuzzy match suggestions (never auto-merged!)
  const matches = useMemo(() => {
    if (!state || isLinked) return [];
    return findPatientMatchesForRequest(appointment, state.patients);
  }, [state, appointment, isLinked]);

  // Previous visit history for linked patient
  const previousVisits = useMemo(() => {
    if (!state || !isLinked) return [];
    return state.appointments
      .filter(
        (a) =>
          a.patientId === appointment.patientId &&
          a.id !== appointment.id,
      )
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
      .slice(0, 5);
  }, [state, isLinked, appointment.patientId, appointment.id]);

  // Live slot availability recheck for requested date/time
  const requestedSlotCheck = useMemo(() => {
    if (!state) return { available: true, conflictText: "" };
    const slots = getSlotsForDate(
      appointment.date,
      state.appointments,
      appointment.id,
    );
    const match = slots.find((s) => s.time === appointment.time.slice(0, 5));
    if (!match) {
      return {
        available: false,
        conflictText: "Requested time falls outside clinic working hours.",
      };
    }
    if (match.blocked) {
      return {
        available: false,
        conflictText: match.blockedReason || "Slot is blocked by doctor availability.",
      };
    }
    if (match.booked) {
      return {
        available: false,
        conflictText: `Slot conflict: already booked for ${match.bookedBy}.`,
      };
    }
    if (match.isPastToday || appointment.date < todayISO) {
      return {
        available: false,
        conflictText: "Requested date/time has already passed.",
      };
    }
    return { available: true, conflictText: "" };
  }, [state, appointment, todayISO]);

  // Suggest different time slot list
  const suggestSlots = useMemo(() => {
    if (!state) return [];
    return getSlotsForDate(suggestDate, state.appointments, appointment.id);
  }, [state, suggestDate, appointment.id]);

  const history = useMemo(
    () => buildAppointmentHistory(appointment),
    [appointment],
  );

  const handleApprove = () => {
    if (!state) return;
    // Prevent duplicate approvals
    const latest = state.appointments.find((a) => a.id === appointment.id);
    if (!latest || latest.status === "Confirmed") {
      onNotify(`${appointment.id} is already confirmed.`, "info");
      return;
    }
    if (latest.status === "Cancelled" || latest.status === "Completed") {
      onNotify(
        `Cannot confirm ${appointment.id} because it is marked ${latest.status}.`,
        "error",
      );
      return;
    }

    // Revalidate slot availability immediately before confirmation
    const liveSlots = getSlotsForDate(
      appointment.date,
      state.appointments,
      appointment.id,
    );
    const slot = liveSlots.find((s) => s.time === appointment.time.slice(0, 5));
    if (
      !slot ||
      slot.booked ||
      slot.blocked ||
      slot.isPastToday ||
      appointment.date < todayISO
    ) {
      onNotify(
        "Slot is no longer available. Suggest an alternative slot or reschedule.",
        "error",
      );
      return;
    }

    actions.updateAppointment(appointment.id, {
      status: "Confirmed",
      patientMessage: `Your appointment is confirmed for ${formatDate(appointment.date)} at ${formatTime(appointment.time)}. Please arrive 10 minutes early.`,
      historyEvent: {
        status: "Confirmed",
        action: "Appointment Confirmed",
        note: `Confirmed slot: ${formatDate(appointment.date)} at ${formatTime(appointment.time)}`,
        patientMessage: `Confirmed for ${formatDate(appointment.date)} at ${formatTime(appointment.time)}.`,
        patientVisible: true,
        by: nurse ? "Nurse (demo)" : state.doctor.name,
      },
    });
    onNotify(
      `Confirmed ${appointment.id} for ${appointment.patientName} (${formatDate(appointment.date)} at ${formatTime(appointment.time)})`,
    );
    onClose();
  };

  const handleSuggestSubmit = () => {
    if (!state) return;
    if (!suggestDate || suggestDate < todayISO) {
      onNotify("Select a valid upcoming date.", "error");
      return;
    }
    const chosen = suggestSlots.find((s) => s.time === suggestTime);
    if (!chosen || chosen.booked || chosen.blocked || chosen.isPastToday) {
      onNotify("Choose an available clinic time slot.", "error");
      return;
    }
    actions.updateAppointment(appointment.id, {
      date: suggestDate,
      time: suggestTime,
      suggestedDate: suggestDate,
      suggestedTime: suggestTime,
      status: "Requested",
      patientMessage: `Clinic suggested ${formatDate(suggestDate)} at ${formatTime(suggestTime)}. Please contact us if this time does not suit you.`,
      historyEvent: {
        status: "Requested",
        action: "Alternative Slot Suggested",
        previousDate: appointment.date,
        previousTime: appointment.time.slice(0, 5),
        newDate: suggestDate,
        newTime: suggestTime,
        note: `Suggested alternative slot: ${formatDate(suggestDate)} at ${formatTime(suggestTime)}`,
        patientMessage: `Suggested alternative time: ${formatDate(suggestDate)} at ${formatTime(suggestTime)}.`,
        patientVisible: true,
        by: nurse ? "Nurse (demo)" : state.doctor.name,
      },
    });
    onNotify(
      `Suggested ${formatDate(suggestDate)} at ${formatTime(suggestTime)} for ${appointment.patientName}`,
    );
    setMode("review");
  };

  const handleRejectConfirm = (payload: {
    category: CancellationReasonCategory;
    reasonText: string;
    patientMessage: string;
    internalRemark: string;
  }) => {
    if (!state) return;
    actions.updateAppointment(appointment.id, {
      status: "Cancelled",
      cancelCategory: payload.category,
      cancelReason: payload.reasonText,
      rejectReason: payload.reasonText,
      patientMessage: payload.patientMessage,
      internalRemark: payload.internalRemark || undefined,
      historyEvent: {
        status: "Cancelled",
        action: "Appointment Rejected",
        note: payload.reasonText,
        patientMessage: payload.patientMessage,
        internalRemark: payload.internalRemark || undefined,
        patientVisible: true,
        by: nurse ? "Nurse (demo)" : state.doctor.name,
      },
    });
    setShowRejectModal(false);
    onNotify(`Rejected request ${appointment.id} — slot released`);
    onClose();
  };

  const handleConfirmLinkPatient = () => {
    if (!confirmLinkPatient || !state) return;
    actions.updateAppointment(appointment.id, {
      patientId: confirmLinkPatient.id,
      patientName: confirmLinkPatient.name,
      patientLinked: true,
      historyEvent: {
        status: appointment.status,
        action: "Patient Linked",
        note: `Linked to existing patient record ${confirmLinkPatient.id} (${confirmLinkPatient.name})`,
        patientVisible: false,
        by: nurse ? "Nurse (demo)" : state.doctor.name,
      },
    });
    onNotify(
      `Linked ${appointment.id} to ${confirmLinkPatient.name} (${confirmLinkPatient.id})`,
    );
    setConfirmLinkPatient(null);
  };

  const handleRegisterAndLinkPatient = () => {
    if (!state) return;
    const rawDigits = (appointment.patientPhoneRaw ?? "")
      .replace(/\D/g, "")
      .slice(-10);
    const maskedPhone =
      rawDigits.length === 10
        ? `+91 ${rawDigits.slice(0, 2)}XXX ${rawDigits.slice(5, 7)}${rawDigits.slice(7)}`
        : appointment.patientPhoneRaw || "+91 9XXXX XXXXX";

    const created = actions.createPatient({
      name: appointment.patientName,
      age: appointment.patientAge ?? 30,
      gender: appointment.patientGender ?? "Other",
      phone: maskedPhone,
      area: appointment.patientArea || "Rajkot",
      city: "Rajkot",
      bloodGroup: "Unknown",
      allergies: "None known",
      medicalNotes: appointment.notes
        ? `Online request note: ${appointment.notes}`
        : undefined,
      status: "Active",
      referralSource: "Google",
      patientType: "New",
    });

    actions.updateAppointment(appointment.id, {
      patientId: created.id,
      patientLinked: true,
      historyEvent: {
        status: appointment.status,
        action: "Patient Linked",
        note: `Registered new patient ${created.id} and linked request`,
        patientVisible: false,
        by: nurse ? "Nurse (demo)" : state.doctor.name,
      },
    });

    onNotify(
      `Registered ${created.name} (${created.id}) and linked to ${appointment.id}`,
    );
  };

  return (
    <>
      <SideDrawer
        open={true}
        onClose={onClose}
        title={`Review Request ${appointment.id}`}
        description={`Submitted ${formatSubmittedTimestamp(appointment.submittedAt)}`}
        widthClass="max-w-[590px]"
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            {isPending ? (
              <>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    variant="danger"
                    size="sm"
                    icon={XCircle}
                    onClick={() => setShowRejectModal(true)}
                  >
                    Reject
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={CalendarClock}
                    onClick={() => setShowReschedule(true)}
                  >
                    Reschedule
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSuggestDate(appointment.date);
                      setSuggestTime("");
                      setMode(mode === "suggest" ? "review" : "suggest");
                    }}
                  >
                    Suggest Slot
                  </Button>
                </div>
                <Button
                  size="sm"
                  icon={CheckCircle2}
                  disabled={!requestedSlotCheck.available || (simple && !isLinked)}
                  onClick={handleApprove}
                >
                  {simple && !isLinked ? "Link a patient first" : "Confirm Appointment"}
                </Button>
              </>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={Printer}
                    onClick={() =>
                      openPrintCenter({
                        docType:
                          appointment.status === "Confirmed" ||
                          appointment.status === "Completed"
                            ? "appointment-slip"
                            : "appointment-request-slip",
                        appointmentId: appointment.id,
                      })
                    }
                  >
                    Print Slip
                  </Button>
                  {isLinked && !simple && (
                    <Link
                      href={`/admin/patients/${appointment.patientId}`}
                      onClick={onClose}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f6f8fa]"
                    >
                      <span>Patient Profile</span>
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </Link>
                  )}
                </div>
                <Button variant="outline" size="sm" onClick={onClose}>
                  Close
                </Button>
              </>
            )}
          </div>
        }
      >
        <div className="space-y-5">
          {/* Request Summary Card */}
          <div className="rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <PatientAvatar
                  name={appointment.patientName}
                  src={appointment.patient?.photoDataUrl}
                  size="lg"
                />
                <div className="min-w-0">
                  <p className="truncate text-[16px] font-semibold text-[#162123]">
                    {appointment.patientName}
                  </p>
                  <p className="font-mono text-[12px] text-[#5c696d]">
                    {appointment.patientPhoneRaw || appointment.patientPhone}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#526063]">
                    {appointment.patientAge !== undefined && (
                      <span>{appointment.patientAge} yrs</span>
                    )}
                    {appointment.patientGender && (
                      <span>· {appointment.patientGender}</span>
                    )}
                    {appointment.patientArea && (
                      <span>· {appointment.patientArea}</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <StatusBadge status={appointment.status} />
                <button
                  type="button"
                  onClick={() =>
                    openPrintCenter({
                      docType:
                        appointment.status === "Confirmed"
                          ? "appointment-slip"
                          : "appointment-request-slip",
                      appointmentId: appointment.id,
                    })
                  }
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#046c4b] hover:underline"
                >
                  <Printer className="size-3" aria-hidden="true" />
                  Print Slip
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#e9edeb] pt-3 text-[11.5px]">
              <span className="inline-flex items-center gap-1 rounded-md border border-[#dbeafe] bg-[#eff6ff] px-2 py-0.5 font-medium text-[#1d4ed8]">
                <Globe className="size-3" aria-hidden="true" />
                {appointment.sourceResolved}
              </span>
              <span className="rounded-md border border-[#e2e7e5] bg-white px-2 py-0.5 font-medium text-[#475458]">
                {appointment.isExistingPatientClaim
                  ? "Claims Existing Patient"
                  : "New Patient"}
              </span>
              <span
                className={`rounded-md border px-2 py-0.5 font-medium ${
                  isLinked
                    ? "border-[#cce4d9] bg-[#edf6f2] text-[#046c4b]"
                    : "border-[#fcd34d] bg-[#fffbeb] text-[#92400e]"
                }`}
              >
                {isLinked ? `Linked: ${appointment.patientId}` : "Not Linked Yet"}
              </span>
            </div>
          </div>

          {/* Slot Availability Recheck Banner */}
          {isPending && (
            <div
              className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-[12.5px] ${
                requestedSlotCheck.available
                  ? "border-[#a7f3d0] bg-[#ecfdf5] text-[#065f46]"
                  : "border-[#fca5a5] bg-[#fef2f2] text-[#991b1b]"
              }`}
            >
              {requestedSlotCheck.available ? (
                <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              )}
              <div>
                <p className="font-semibold">
                  {requestedSlotCheck.available
                    ? "Requested slot is available"
                    : "Slot unavailable — action required"}
                </p>
                <p className="text-[12px] tabular-nums">
                  {formatDate(appointment.date)} at {formatTime(appointment.time)}
                  {requestedSlotCheck.conflictText
                    ? ` — ${requestedSlotCheck.conflictText}`
                    : " (No conflicting appointments)"}
                </p>
                {appointment.originalDate &&
                  appointment.originalTime &&
                  (appointment.originalDate !== appointment.date ||
                    appointment.originalTime !== appointment.time.slice(0, 5)) && (
                    <p className="mt-0.5 text-[11.5px] opacity-85">
                      Originally requested: {formatDate(appointment.originalDate)}{" "}
                      at {formatTime(appointment.originalTime)}
                    </p>
                  )}
              </div>
            </div>
          )}

          {/* Inline Suggest Alternative Slot Panel */}
          {mode === "suggest" && (
            <section className="space-y-3 rounded-xl border border-[#bfdbfe] bg-[#eff6ff]/60 p-4">
              <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-[#1e40af]">
                <CalendarClock className="size-4" aria-hidden="true" />
                <span>Suggest Alternative Slot</span>
              </h3>
              <FormField label="New Date" htmlFor="req-suggest-date">
                <DatePicker
                  id="req-suggest-date"
                  value={suggestDate}
                  min={todayISO}
                  onChange={(e) => {
                    setSuggestDate(e.target.value);
                    setSuggestTime("");
                  }}
                />
              </FormField>
              <p className="text-[11px] text-[#475458]">
                {getClinicHoursSummary(suggestDate)}
              </p>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                {suggestSlots.map((slot) => {
                  const disabled = slot.booked || slot.blocked || slot.isPastToday;
                  const active = suggestTime === slot.time;
                  return (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={disabled}
                      title={
                        slot.blocked
                          ? slot.blockedReason || "Blocked"
                          : slot.booked
                            ? `Booked (${slot.bookedBy})`
                            : undefined
                      }
                      onClick={() => setSuggestTime(slot.time)}
                      className={`h-8 rounded-lg border text-[11.5px] font-medium tabular-nums ${
                        active
                          ? "border-[#046c4b] bg-[#046c4b] text-white"
                          : disabled
                            ? "cursor-not-allowed border-[#e5e9ec] bg-[#f3f4f6] text-[#9ca3af] line-through"
                            : "cursor-pointer border-[#dce3e1] bg-white text-[#2c383b] hover:border-[#046c4b]"
                      }`}
                    >
                      {slot.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setMode("review")}>
                  Cancel
                </Button>
                <Button size="sm" onClick={handleSuggestSubmit}>
                  Save Suggested Slot
                </Button>
              </div>
            </section>
          )}

          {/* Request Clinical Details */}
          <section className="space-y-2.5 border-t border-[#eef1f3] pt-4 text-[12.5px]">
            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-[#eef1f3] px-3 py-2">
                <dt className="text-[11px] text-[#6d7a7d]">Visit Type</dt>
                <dd className="mt-0.5 font-semibold text-[#162123]">
                  {appointment.type === "New Consultation"
                    ? "New Visit"
                    : appointment.type}
                </dd>
              </div>
              <div className="rounded-lg border border-[#eef1f3] px-3 py-2">
                <dt className="text-[11px] text-[#6d7a7d]">Consultation Fee</dt>
                <dd className="mt-0.5 font-mono font-semibold text-[#046c4b] tabular-nums">
                  {formatINR(appointment.fee)}
                </dd>
              </div>
            </dl>
            <div className="rounded-lg bg-[#f6f8fa] px-3 py-2.5">
              <p className="text-[11px] font-medium text-[#6d7a7d]">
                Health Concern
              </p>
              <p className="mt-0.5 font-medium text-[#162123]">
                {appointment.reason}
              </p>
            </div>
            {appointment.notes && (
              <div className="rounded-lg bg-[#f6f8fa] px-3 py-2.5">
                <p className="text-[11px] font-medium text-[#6d7a7d]">
                  Patient Notes
                </p>
                <p className="mt-0.5 text-[#2c383b]">{appointment.notes}</p>
              </div>
            )}
            <div className="flex flex-wrap gap-2 text-[11.5px]">
              {appointment.hasReports && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#d5e8df] bg-[#edf6f2] px-2 py-1 text-[#046c4b]">
                  <FileText className="size-3.5" aria-hidden="true" />
                  Bringing previous reports
                </span>
              )}
              {appointment.takesMedicines && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#fde68a] bg-[#fffbeb] px-2 py-1 text-[#92400e]">
                  <Pill className="size-3.5" aria-hidden="true" />
                  Taking regular medicines
                </span>
              )}
            </div>
          </section>

          {/* Patient Record Linking & Previous Visit History */}
          <section className="space-y-3 border-t border-[#eef1f3] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-[#162123]">
                <Users className="size-4 text-[#046c4b]" aria-hidden="true" />
                <span>Patient Record Linking</span>
              </h3>
              {!isLinked && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={UserPlus}
                  onClick={handleRegisterAndLinkPatient}
                >
                  Register New Patient
                </Button>
              )}
            </div>

            {isLinked && appointment.patient ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#d5e8df] bg-[#edf6f2]/70 p-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PatientAvatar
                      name={appointment.patient.name}
                      src={appointment.patient.photoDataUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-[#162123]">
                        {appointment.patient.name}
                      </p>
                      <p className="font-mono text-[11px] text-[#046c4b]">
                        {appointment.patient.id} · {appointment.patient.totalVisits}{" "}
                        past visit{appointment.patient.totalVisits === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>
                  {!simple && <Link
                    href={`/admin/patients/${appointment.patient.id}`}
                    className="text-[12px] font-semibold text-[#046c4b] hover:underline"
                  >
                    View EMR
                  </Link>}
                </div>

                {/* Previous Visit History */}
                {!simple && <div className="rounded-xl border border-[#e5e9ec] bg-white p-3">
                  <p className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-[#2c383b]">
                    <History className="size-3.5 text-[#046c4b]" aria-hidden="true" />
                    <span>Previous Visit History</span>
                  </p>
                  {previousVisits.length === 0 ? (
                    <p className="text-[11.5px] text-[#647175]">
                      No prior appointments on record yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#eef1f3] text-[12px]">
                      {previousVisits.map((v) => (
                        <li
                          key={v.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-1.5"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-[11px] font-semibold text-[#046c4b]">
                              {v.id}
                            </span>{" "}
                            ·{" "}
                            <span className="text-[#2c383b] tabular-nums">
                              {formatDate(v.date)} {formatTime(v.time)}
                            </span>
                            <p className="truncate text-[11px] text-[#647175]">
                              {v.type} — {v.reason}
                            </p>
                          </div>
                          <StatusBadge status={v.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>}
              </div>
            ) : matches.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#dce3e1] bg-[#fafbfb] p-3 text-[12.5px] text-[#647175]">
                No matching patient records found by name or phone. Use{" "}
                <strong>Register New Patient</strong> to create a dedicated AC ID
                without overwriting any family member&apos;s chart.
              </p>
            ) : (
              <div className="space-y-2">
                <p className="text-[11.5px] text-[#647175]">
                  Possible matches found — review carefully and confirm before
                  linking. Family members sharing a phone number are never merged
                  automatically.
                </p>
                {matches.map((m) => (
                  <div
                    key={m.patient.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#e5e9ec] bg-white p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-[#162123]">
                        {m.patient.name}{" "}
                        <span className="font-mono text-[11.5px] text-[#046c4b]">
                          ({m.patient.id})
                        </span>
                      </p>
                      <p className="text-[11.5px] text-[#647175]">
                        {m.patient.age}y {m.patient.gender} · {m.patient.phone} ·{" "}
                        {m.patient.totalVisits} visits
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {m.reasons.map((r) => (
                          <span
                            key={r}
                            className="rounded bg-[#edf6f2] px-1.5 py-0.5 text-[10.5px] font-medium text-[#046c4b]"
                          >
                            {r}
                          </span>
                        ))}
                        {m.sharedFamilyPhone && (
                          <span className="rounded bg-[#fffbeb] px-1.5 py-0.5 text-[10.5px] font-medium text-[#92400e]">
                            Shared family phone — verify identity
                          </span>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      icon={Link2}
                      onClick={() => setConfirmLinkPatient(m.patient)}
                    >
                      Link
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Activity History */}
          <section className="space-y-2.5 border-t border-[#eef1f3] pt-4">
            <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-[#162123]">
              <Clock className="size-4 text-[#046c4b]" aria-hidden="true" />
              <span>Activity History ({history.length})</span>
            </h3>
            <AppointmentActivityTimeline events={history} />
          </section>
        </div>
      </SideDrawer>

      {showReschedule && (
        <RescheduleAppointmentModal
          appointment={appointment}
          onClose={() => setShowReschedule(false)}
          onRescheduled={(nextDate, nextTime) => {
            setShowReschedule(false);
            onNotify(
              `Rescheduled ${appointment.id} to ${formatDate(nextDate)} at ${formatTime(nextTime)}`,
            );
          }}
        />
      )}

      {showRejectModal && (
        <CancelRejectModal
          appointment={appointment}
          mode="reject"
          onClose={() => setShowRejectModal(false)}
          onConfirm={handleRejectConfirm}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmLinkPatient)}
        onCancel={() => setConfirmLinkPatient(null)}
        onConfirm={handleConfirmLinkPatient}
        title="Confirm patient record link?"
        description={
          confirmLinkPatient
            ? `Link online request ${appointment.id} ("${appointment.patientName}") to existing patient ${confirmLinkPatient.name} (${confirmLinkPatient.id})? Please verify identity before linking if the phone number is shared by family members.`
            : ""
        }
        confirmLabel="Confirm Link"
        cancelLabel="Cancel"
        tone="primary"
      />
    </>
  );
}
