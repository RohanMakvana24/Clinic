"use client";

import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  DatePicker,
  FormField,
  Modal,
  StatusBadge,
  Textarea,
} from "@/components/admin/ui";
import { formatDate, formatTime, toISODate } from "@/lib/admin-format";
import { getClinicHoursSummary, getSlotsForDate } from "@/lib/admin-slots";
import type { Appointment } from "@/lib/admin-types";

type RescheduleAppointmentModalProps = {
  appointment: Appointment;
  onClose: () => void;
  onRescheduled: (nextDate: string, nextTime: string) => void;
};

export function RescheduleAppointmentModal({
  appointment,
  onClose,
  onRescheduled,
}: RescheduleAppointmentModalProps) {
  const { state, actions } = useClinicStore();
  const todayISO = toISODate(new Date());

  const [nextDate, setNextDate] = useState(
    appointment.date >= todayISO ? appointment.date : todayISO,
  );
  const [nextTime, setNextTime] = useState("");
  const [patientMessage, setPatientMessage] = useState("");
  const [internalRemark, setInternalRemark] = useState("");
  const [error, setError] = useState("");

  const slots = useMemo(() => {
    if (!state || !nextDate) return [];
    return getSlotsForDate(nextDate, state.appointments, appointment.id);
  }, [state, nextDate, appointment.id]);

  const morningSlots = slots.filter((s) => s.session === "Morning");
  const eveningSlots = slots.filter((s) => s.session === "Evening");

  const handleConfirm = () => {
    if (!state) return;
    if (!nextDate || nextDate < todayISO) {
      setError("Please select today or an upcoming date.");
      return;
    }
    if (!nextTime) {
      setError("Please select an available alternative time slot.");
      return;
    }
    if (
      nextDate === appointment.date &&
      nextTime === appointment.time.slice(0, 5)
    ) {
      setError("Choose a different date or time from the current booking.");
      return;
    }

    // Revalidate slot availability live before saving
    const liveSlots = getSlotsForDate(nextDate, state.appointments, appointment.id);
    const chosen = liveSlots.find((s) => s.time === nextTime);
    if (!chosen || chosen.booked || chosen.blocked || chosen.isPastToday) {
      setError(
        chosen?.booked
          ? `Slot was just booked for ${chosen.bookedBy}. Please select another slot.`
          : chosen?.blocked
            ? chosen.blockedReason || "Selected slot is blocked."
            : "Selected time slot is no longer available.",
      );
      return;
    }

    const prevDate = appointment.date;
    const prevTime = appointment.time.slice(0, 5);
    const trimmedPatientMsg = patientMessage.trim();
    const trimmedInternal = internalRemark.trim();

    actions.updateAppointment(appointment.id, {
      date: nextDate,
      time: nextTime,
      // Restore No Show back to Confirmed when rescheduled
      status:
        appointment.status === "No Show" ? "Confirmed" : appointment.status,
      ...(trimmedPatientMsg ? { patientMessage: trimmedPatientMsg } : {}),
      ...(trimmedInternal ? { internalRemark: trimmedInternal } : {}),
      historyEvent: {
        status:
          appointment.status === "No Show" ? "Confirmed" : appointment.status,
        action: "Rescheduled",
        previousDate: prevDate,
        previousTime: prevTime,
        newDate: nextDate,
        newTime: nextTime,
        note: `Moved from ${formatDate(prevDate)} ${formatTime(prevTime)} to ${formatDate(nextDate)} ${formatTime(nextTime)}`,
        patientVisible: true,
        patientMessage:
          trimmedPatientMsg ||
          `Rescheduled from ${formatDate(prevDate)} ${formatTime(prevTime)} to ${formatDate(nextDate)} ${formatTime(nextTime)}.`,
        internalRemark: trimmedInternal || undefined,
        by: state.doctor.name,
      },
    });

    onRescheduled(nextDate, nextTime);
  };

  const renderSlotGroup = (title: string, items: typeof slots) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#647175]">
          {title}
        </p>
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
          {items.map((slot) => {
            const isCurrent =
              nextDate === appointment.date &&
              slot.time === appointment.time.slice(0, 5);
            const disabled =
              slot.booked || slot.blocked || slot.isPastToday || isCurrent;
            const active = nextTime === slot.time;
            return (
              <button
                key={slot.time}
                type="button"
                disabled={disabled}
                title={
                  isCurrent
                    ? "Current appointment slot"
                    : slot.booked
                      ? `Booked (${slot.bookedBy})`
                      : slot.blocked
                        ? slot.blockedReason || "Blocked"
                        : slot.isPastToday
                          ? "Past time"
                          : `Select ${slot.label}`
                }
                onClick={() => {
                  setNextTime(slot.time);
                  if (error) setError("");
                }}
                className={`h-8 rounded-lg border text-[11.5px] font-medium tabular-nums transition-colors ${
                  active
                    ? "border-[#046c4b] bg-[#046c4b] text-white"
                    : isCurrent
                      ? "cursor-not-allowed border-[#93c5fd] bg-[#eff6ff] text-[#1d4ed8]"
                      : disabled
                        ? "cursor-not-allowed border-[#e5e9ec] bg-[#f3f4f6] text-[#9ca3af] line-through"
                        : "cursor-pointer border-[#d5dcdf] bg-white text-[#2c383b] hover:border-[#046c4b] hover:bg-[#edf6f2]"
                }`}
              >
                {slot.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={`Reschedule ${appointment.id}`}
      description="The original appointment reference is preserved and the previous slot is released automatically."
      size="lg"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            icon={CheckCircle2}
            disabled={!nextTime}
            onClick={handleConfirm}
          >
            Confirm Reschedule
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Existing Appointment Summary */}
        <div className="rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-[#162123]">
                {appointment.patientName}{" "}
                <span className="font-mono text-[12px] text-[#046c4b]">
                  ({appointment.id})
                </span>
              </p>
              <p className="mt-0.5 text-[12px] text-[#526063]">
                {appointment.type === "New Consultation"
                  ? "New Visit"
                  : appointment.type}{" "}
                · {appointment.reason}
              </p>
            </div>
            <StatusBadge status={appointment.status} />
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-[#e9edeb] pt-2.5 text-[12px]">
            <span className="inline-flex items-center gap-1 rounded-md border border-[#d5dcdf] bg-white px-2 py-0.5 font-medium text-[#2c383b] tabular-nums">
              <Clock className="size-3.5 text-[#647175]" aria-hidden="true" />
              Current: {formatDate(appointment.date)} ·{" "}
              {formatTime(appointment.time)}
            </span>
            {nextTime && (
              <>
                <ArrowRight className="size-3.5 text-[#046c4b]" aria-hidden="true" />
                <span className="inline-flex items-center gap-1 rounded-md border border-[#a7f3d0] bg-[#ecfdf5] px-2 py-0.5 font-semibold text-[#065f46] tabular-nums">
                  <CalendarClock className="size-3.5" aria-hidden="true" />
                  New: {formatDate(nextDate)} · {formatTime(nextTime)}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Date Picker & Live Clinic Hours */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="New Appointment Date" htmlFor="resched-date" required>
            <DatePicker
              id="resched-date"
              value={nextDate}
              min={todayISO}
              onChange={(e) => {
                setNextDate(e.target.value);
                setNextTime("");
                if (error) setError("");
              }}
            />
          </FormField>
          <div className="flex flex-col justify-end pb-1">
            <p className="text-[11px] font-medium text-[#647175]">
              Clinic Hours (IST)
            </p>
            <p className="text-[12.5px] font-medium text-[#162123]">
              {nextDate ? getClinicHoursSummary(nextDate) : "Select a date"}
            </p>
          </div>
        </div>

        {/* Available Alternative Slots */}
        <div className="space-y-3 rounded-xl border border-[#e5e9ec] p-3.5">
          {slots.length === 0 ? (
            <p className="py-4 text-center text-[12.5px] text-[#647175]">
              No working slots available on this date (clinic closed or holiday).
            </p>
          ) : (
            <>
              {renderSlotGroup("Morning Session", morningSlots)}
              {renderSlotGroup("Evening Session", eveningSlots)}
            </>
          )}
        </div>

        {/* Separate Patient-Visible Message vs Internal Remark */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField
            label="Patient-Visible Message"
            htmlFor="resched-patient-msg"
            hint="Shown on the public My Appointments tracker."
          >
            <Textarea
              id="resched-patient-msg"
              rows={2}
              value={patientMessage}
              onChange={(e) => setPatientMessage(e.target.value)}
              placeholder="Optional note for the patient (e.g. Updated due to schedule change)"
            />
          </FormField>

          <FormField
            label="Internal Remark (Staff Only)"
            htmlFor="resched-internal-remark"
            hint="Never shown to patients."
          >
            <Textarea
              id="resched-internal-remark"
              rows={2}
              value={internalRemark}
              onChange={(e) => setInternalRemark(e.target.value)}
              placeholder="Private clinic note…"
            />
          </FormField>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-[#fca5a5] bg-[#fef2f2] px-3 py-2 text-[12px] font-medium text-[#991b1b]">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </Modal>
  );
}
