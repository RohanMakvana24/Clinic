"use client";

import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  EyeOff,
  Globe,
  Hash,
  Play,
  Printer,
  Stethoscope,
  UserCheck,
  UserX,
  Wallet,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import {
  Button,
  PatientAvatar,
  SideDrawer,
  StatusBadge,
} from "@/components/admin/ui";
import {
  buildAppointmentHistory,
  getValidAppointmentActions,
  type AppointmentActionKey,
  type EnrichedAppointmentRow,
} from "@/lib/admin-appointments";
import { formatDate, formatINR, formatTime } from "@/lib/admin-format";
import { AppointmentActivityTimeline } from "./AppointmentActivityTimeline";

type AppointmentDetailsDrawerProps = {
  appointment: EnrichedAppointmentRow;
  onClose: () => void;
  onAction: (action: AppointmentActionKey, appt: EnrichedAppointmentRow) => void;
};

export function AppointmentDetailsDrawer({
  appointment,
  onClose,
  onAction,
}: AppointmentDetailsDrawerProps) {
  const validActions = getValidAppointmentActions(
    appointment.status,
    Boolean(appointment.token),
  );
  const history = buildAppointmentHistory(appointment);
  const hasAllergy =
    appointment.patient?.allergies &&
    appointment.patient.allergies.trim().toLowerCase() !== "none known" &&
    appointment.patient.allergies.trim().toLowerCase() !== "none";
  const wasRescheduled = Boolean(
    appointment.originalDate &&
      appointment.originalTime &&
      (appointment.originalDate !== appointment.date ||
        appointment.originalTime.slice(0, 5) !== appointment.time.slice(0, 5)),
  );

  return (
    <SideDrawer
      open={true}
      onClose={onClose}
      title={`Appointment ${appointment.id}`}
      description={`${formatDate(appointment.date)} · ${formatTime(appointment.time)} (${appointment.sessionResolved} Session)`}
      widthClass="max-w-[540px]"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {appointment.patientId !== "PENDING" && (
              <Link
                href={`/admin/patients/${appointment.patientId}`}
                onClick={onClose}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12.5px] font-medium text-[#2c383b] transition-colors hover:bg-[#f6f8fa]"
              >
                <span>Patient Profile</span>
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </Link>
            )}
            <Button
              variant="outline"
              size="sm"
              icon={Printer}
              onClick={() => onAction("print_slip", appointment)}
            >
              Print Slip
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {validActions.includes("cancel") && (
              <Button
                variant="danger"
                size="sm"
                icon={XCircle}
                onClick={() => onAction("cancel", appointment)}
              >
                Cancel
              </Button>
            )}
            {validActions.includes("reschedule") && (
              <Button
                variant="outline"
                size="sm"
                icon={CalendarClock}
                onClick={() => onAction("reschedule", appointment)}
              >
                Reschedule
              </Button>
            )}
            {validActions.includes("confirm") && (
              <Button
                size="sm"
                icon={CheckCircle2}
                onClick={() => onAction("confirm", appointment)}
              >
                Confirm
              </Button>
            )}
            {validActions.includes("check_in") && (
              <Button
                size="sm"
                icon={UserCheck}
                onClick={() => onAction("check_in", appointment)}
              >
                Check In
              </Button>
            )}
            {validActions.includes("start_consultation") && (
              <Button
                size="sm"
                icon={Play}
                onClick={() => onAction("start_consultation", appointment)}
              >
                Start Consultation
              </Button>
            )}
            {validActions.includes("complete") && (
              <Button
                size="sm"
                icon={CheckCircle2}
                onClick={() => onAction("complete", appointment)}
              >
                Complete Visit
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Patient Header Card */}
        <div className="flex items-start justify-between gap-3 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-4">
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
              <p className="mt-0.5 font-mono text-[12px] text-[#647175]">
                {appointment.patientId === "PENDING"
                  ? "Unlinked Online Request"
                  : appointment.patientId}{" "}
                · {appointment.patientPhoneRaw || appointment.patientPhone}
              </p>
              {appointment.patient && (
                <p className="mt-0.5 text-[12px] text-[#526063]">
                  {appointment.patient.age} yrs · {appointment.patient.gender} ·
                  Blood {appointment.patient.bloodGroup}
                </p>
              )}
            </div>
          </div>
          <StatusBadge status={appointment.status} />
        </div>

        {/* Allergy Alert */}
        {hasAllergy && (
          <div className="flex items-center gap-2 rounded-xl border border-[#f5d08a] bg-[#fffbeb] px-3.5 py-2.5 text-[12.5px] text-[#92400e]">
            <AlertTriangle className="size-4 shrink-0 text-[#d97706]" aria-hidden="true" />
            <span>
              <strong>Allergy Alert:</strong> {appointment.patient?.allergies}
            </span>
          </div>
        )}

        {/* Rescheduled Timing Notice */}
        {wasRescheduled && appointment.originalDate && appointment.originalTime && (
          <div className="flex items-start gap-2 rounded-xl border border-[#c7d2fe] bg-[#eef2ff] px-3.5 py-2.5 text-[12px] text-[#3730a3]">
            <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Appointment Rescheduled</p>
              <p className="mt-0.5 tabular-nums">
                Originally requested:{" "}
                <span className="line-through">
                  {formatDate(appointment.originalDate)} at{" "}
                  {formatTime(appointment.originalTime)}
                </span>{" "}
                → Now:{" "}
                <strong>
                  {formatDate(appointment.date)} at {formatTime(appointment.time)}
                </strong>
              </p>
            </div>
          </div>
        )}

        {/* Cancel / Reject Reason Banner */}
        {appointment.status === "Cancelled" &&
          (appointment.rejectReason || appointment.cancelReason) && (
            <div className="rounded-xl border border-[#f5c2c0] bg-[#fef3f2] px-3.5 py-2.5 text-[12.5px] text-[#b42318]">
              <p className="font-semibold">
                {appointment.rejectReason
                  ? "Rejection Reason"
                  : "Cancellation Reason"}
              </p>
              <p className="mt-0.5">
                {appointment.rejectReason ?? appointment.cancelReason}
              </p>
            </div>
          )}

        {/* Separated Patient-Visible Message vs Internal Remark */}
        {(appointment.patientMessage || appointment.internalRemark) && (
          <div className="space-y-2">
            {appointment.patientMessage && (
              <div className="flex items-start gap-2 rounded-xl border border-[#d5e8df] bg-[#edf6f2]/80 px-3 py-2 text-[12px] text-[#065f46]">
                <Globe className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-[11px] font-semibold">
                    Latest Patient-Visible Message
                  </p>
                  <p>{appointment.patientMessage}</p>
                </div>
              </div>
            )}
            {appointment.internalRemark && (
              <div className="flex items-start gap-2 rounded-xl border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-[12px] text-[#92400e]">
                <EyeOff className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-[11px] font-semibold">
                    Internal Remark (Staff Only)
                  </p>
                  <p>{appointment.internalRemark}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Quick Operational Actions */}
        {(validActions.includes("generate_token") ||
          validActions.includes("no_show")) && (
          <div className="flex flex-wrap gap-2">
            {validActions.includes("generate_token") && (
              <Button
                variant="secondary"
                size="sm"
                icon={Hash}
                onClick={() => onAction("generate_token", appointment)}
              >
                Generate Queue Token
              </Button>
            )}
            {validActions.includes("no_show") && (
              <Button
                variant="outline"
                size="sm"
                icon={UserX}
                onClick={() => onAction("no_show", appointment)}
              >
                Mark No Show
              </Button>
            )}
          </div>
        )}

        {/* Booking Details Grid */}
        <section className="space-y-2.5 border-t border-[#eef1f3] pt-4">
          <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-[#162123]">
            <Stethoscope className="size-4 text-[#046c4b]" aria-hidden="true" />
            <span>Booking Details</span>
          </h3>
          <dl className="grid grid-cols-2 gap-3 text-[12.5px]">
            <div className="rounded-lg border border-[#eef1f3] px-3 py-2">
              <dt className="text-[11px] text-[#6d7a7d]">Reference</dt>
              <dd className="mt-0.5 font-mono font-semibold text-[#046c4b]">
                {appointment.id}
              </dd>
            </div>
            <div className="rounded-lg border border-[#eef1f3] px-3 py-2">
              <dt className="text-[11px] text-[#6d7a7d]">Queue Token</dt>
              <dd className="mt-0.5 font-mono font-semibold text-[#162123]">
                {appointment.tokenNumber !== null
                  ? `#${String(appointment.tokenNumber).padStart(2, "0")} (${appointment.token?.status})`
                  : "Not issued"}
              </dd>
            </div>
            <div className="rounded-lg border border-[#eef1f3] px-3 py-2">
              <dt className="text-[11px] text-[#6d7a7d]">Visit Type</dt>
              <dd className="mt-0.5 font-medium text-[#162123]">
                {appointment.type}
              </dd>
            </div>
            <div className="rounded-lg border border-[#eef1f3] px-3 py-2">
              <dt className="text-[11px] text-[#6d7a7d]">Booking Source</dt>
              <dd className="mt-0.5 font-medium text-[#162123]">
                {appointment.sourceResolved}
              </dd>
            </div>
            <div className="rounded-lg border border-[#eef1f3] px-3 py-2">
              <dt className="text-[11px] text-[#6d7a7d]">Doctor</dt>
              <dd className="mt-0.5 font-medium text-[#162123]">
                {appointment.doctorName}
              </dd>
            </div>
            <div className="rounded-lg border border-[#eef1f3] px-3 py-2">
              <dt className="inline-flex items-center gap-1 text-[11px] text-[#6d7a7d]">
                <Wallet className="size-3" aria-hidden="true" />
                <span>Consultation Fee</span>
              </dt>
              <dd className="mt-0.5 font-mono font-semibold text-[#046c4b] tabular-nums">
                {formatINR(appointment.fee)}
              </dd>
            </div>
          </dl>
        </section>

        {/* Reason & Notes */}
        <section className="space-y-2 border-t border-[#eef1f3] pt-4 text-[12.5px]">
          <div>
            <p className="text-[11.5px] font-medium text-[#6d7a7d]">
              Reason for Visit
            </p>
            <p className="mt-1 rounded-lg bg-[#f6f8fa] px-3 py-2 text-[#162123]">
              {appointment.reason}
            </p>
          </div>
          {appointment.notes && (
            <div>
              <p className="text-[11.5px] font-medium text-[#6d7a7d]">
                Additional Notes
              </p>
              <p className="mt-1 rounded-lg bg-[#f6f8fa] px-3 py-2 text-[#2c383b]">
                {appointment.notes}
              </p>
            </div>
          )}
        </section>

        {/* Chronological Activity History */}
        <section className="space-y-2.5 border-t border-[#eef1f3] pt-4">
          <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-[#162123]">
            <Clock className="size-4 text-[#046c4b]" aria-hidden="true" />
            <span>Activity History ({history.length})</span>
          </h3>
          <AppointmentActivityTimeline events={history} />
        </section>
      </div>
    </SideDrawer>
  );
}
