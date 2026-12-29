"use client";

import { CalendarCheck, Clock, UserPlus } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  ConfirmDialog,
  DatePicker,
  FormField,
  Input,
  SearchableSelect,
  SideDrawer,
  Textarea,
} from "@/components/admin/ui";
import { toISODate } from "@/lib/admin-format";
import { resolveBookingSource } from "@/lib/admin-appointments";
import { getClinicHoursSummary, getSlotsForDate } from "@/lib/admin-slots";
import type { Appointment, AppointmentType, BookingSource } from "@/lib/admin-types";

type QuickAppointmentDrawerProps = {
  initialPatientId?: string;
  initialDate?: string;
  initialTime?: string;
  rescheduleAppointmentId?: string;
  onClose: () => void;
  onSaved: (appointment: Appointment, isReschedule: boolean) => void;
  onRequestNewPatient?: () => void;
  onError?: (message: string) => void;
};

export function QuickAppointmentDrawer({
  initialPatientId = "",
  initialDate,
  initialTime,
  rescheduleAppointmentId,
  onClose,
  onSaved,
  onRequestNewPatient,
  onError,
}: QuickAppointmentDrawerProps) {
  const { state, actions } = useClinicStore();

  const existingAppt = useMemo(() => {
    if (!rescheduleAppointmentId || !state) return null;
    return state.appointments.find((a) => a.id === rescheduleAppointmentId) ?? null;
  }, [rescheduleAppointmentId, state]);

  const isReschedule = Boolean(existingAppt);
  const todayISO = toISODate(new Date());

  const [patientId, setPatientId] = useState(
    existingAppt?.patientId ?? initialPatientId,
  );
  const [date, setDate] = useState(existingAppt?.date ?? initialDate ?? todayISO);
  const [time, setTime] = useState(
    existingAppt?.time.slice(0, 5) ?? (initialTime ? initialTime.slice(0, 5) : ""),
  );
  const [visitType, setVisitType] = useState<"New Consultation" | "Follow-up">(
    existingAppt?.type === "Follow-up" ? "Follow-up" : "New Consultation",
  );
  const [source, setSource] = useState<BookingSource>(
    existingAppt ? resolveBookingSource(existingAppt) : "Walk-in",
  );
  const [reason, setReason] = useState(existingAppt?.reason ?? "");
  const [fee, setFee] = useState(
    existingAppt ? String(existingAppt.fee) : "500",
  );
  const [notes, setNotes] = useState(existingAppt?.notes ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const submittingRef = useRef(false);

  const isDirty = isReschedule
    ? date !== existingAppt?.date ||
      (time && time !== existingAppt?.time.slice(0, 5)) ||
      notes !== (existingAppt?.notes ?? "")
    : Boolean(patientId !== initialPatientId || time || reason.trim() || notes.trim());

  const selectedPatient = useMemo(
    () => (state?.patients ?? []).find((p) => p.id === patientId) ?? null,
    [state?.patients, patientId],
  );
  const isSelectedArchived = selectedPatient?.status === "Archived";

  const patientOptions = useMemo(
    () =>
      (state?.patients ?? [])
        .filter((p) => p.status !== "Archived" || p.id === patientId)
        .map((p) => ({
          value: p.id,
          label: p.status === "Archived" ? `${p.name} (Archived)` : p.name,
          subtitle: `${p.id} · ${p.phone} · ${p.area}`,
        })),
    [state?.patients, patientId],
  );

  const slots = useMemo(
    () =>
      getSlotsForDate(
        date,
        state?.appointments ?? [],
        existingAppt?.id,
      ),
    [date, state?.appointments, existingAppt?.id],
  );

  const morningSlots = slots.filter((s) => s.session === "Morning");
  const eveningSlots = slots.filter((s) => s.session === "Evening");
  const hoursSummary = getClinicHoursSummary(date);

  const handleVisitTypeChange = (next: "New Consultation" | "Follow-up") => {
    setVisitType(next);
    if (!isReschedule) {
      setFee(next === "Follow-up" ? "300" : "500");
    }
  };

  const handleRequestClose = () => {
    if (isDirty) setConfirmDiscard(true);
    else onClose();
  };

  const handleSubmit = () => {
    if (submittingRef.current) return;
    const nextErrors: Record<string, string> = {};
    if (!patientId) {
      nextErrors.patientId = "Select a patient.";
    } else if (isSelectedArchived) {
      nextErrors.patientId =
        "Cannot book an archived patient. Restore their profile first.";
    }
    if (!date) {
      nextErrors.date = "Select an appointment date.";
    } else if (date < todayISO) {
      nextErrors.date = "Cannot schedule appointments in the past.";
    }
    if (!time) {
      nextErrors.time = "Choose an available clinic time slot.";
    } else {
      const chosenSlot = slots.find((s) => s.time === time);
      if (chosenSlot?.booked) {
        nextErrors.time = `Slot already booked for ${chosenSlot.bookedBy}.`;
      } else if (chosenSlot?.blocked) {
        nextErrors.time = chosenSlot.blockedReason || "Selected slot is blocked.";
      } else if (chosenSlot?.isPastToday) {
        nextErrors.time = "Selected time slot has already passed today.";
      } else if (!chosenSlot) {
        nextErrors.time = "Selected time is outside clinic working hours.";
      }
    }
    if (!reason.trim()) nextErrors.reason = "Enter the reason for visit.";
    const parsedFee = Number(fee);
    if (!Number.isFinite(parsedFee) || parsedFee < 0) {
      nextErrors.fee = "Enter a valid consultation fee.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      onError?.("Please fix the highlighted appointment fields.");
      return;
    }

    submittingRef.current = true;
    const derivedMode: "Online" | "Walk-in" =
      source === "Online" ? "Online" : "Walk-in";

    try {
      if (isReschedule && existingAppt) {
        actions.updateAppointment(existingAppt.id, {
          date,
          time,
          type: visitType as AppointmentType,
          mode: derivedMode,
          source,
          reason: reason.trim(),
          fee: Math.round(parsedFee),
          notes: notes.trim() || undefined,
          status:
            existingAppt.status === "No Show" || existingAppt.status === "Requested"
              ? "Confirmed"
              : existingAppt.status,
        });
        onSaved(
          {
            ...existingAppt,
            date,
            time,
            type: visitType as AppointmentType,
            mode: derivedMode,
            source,
            reason: reason.trim(),
            fee: Math.round(parsedFee),
            notes: notes.trim() || undefined,
          },
          true,
        );
        return;
      }

      const patient = state?.patients.find((p) => p.id === patientId);
      if (!patient || !state) {
        submittingRef.current = false;
        return;
      }

      const created = actions.createAppointment({
        patientId: patient.id,
        patientName: patient.name,
        doctorName: state.doctor.name,
        date,
        time,
        durationMins: 30,
        type: visitType as AppointmentType,
        mode: derivedMode,
        source,
        status: "Confirmed",
        reason: reason.trim(),
        notes: notes.trim() || undefined,
        fee: Math.round(parsedFee),
      });
      onSaved(created, false);
    } catch {
      submittingRef.current = false;
      onError?.("Could not save appointment. Please try again.");
    }
  };

  return (
    <>
      <SideDrawer
        open={true}
        onClose={handleRequestClose}
        title={isReschedule ? `Reschedule ${existingAppt?.id}` : "Book Appointment"}
        description={
          isReschedule
            ? `Move ${existingAppt?.patientName}'s consultation to an open clinic slot.`
            : "Schedule a consultation within clinic working hours without slot conflicts."
        }
        widthClass="max-w-[540px]"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={handleRequestClose}>
              Cancel
            </Button>
            <Button size="sm" icon={CalendarCheck} onClick={handleSubmit}>
              {isReschedule ? "Save New Slot" : "Confirm Booking"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {/* Patient search + quick register */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="qa-patient"
                className="text-[13px] font-medium text-[#162123]"
              >
                Patient <span className="text-[#b42318]">*</span>
              </label>
              {!isReschedule && onRequestNewPatient && (
                <button
                  type="button"
                  onClick={onRequestNewPatient}
                  className="inline-flex cursor-pointer items-center gap-1 text-[12px] font-semibold text-[#046c4b] hover:underline"
                >
                  <UserPlus className="size-3.5" aria-hidden="true" />
                  <span>Register new patient</span>
                </button>
              )}
            </div>
            <SearchableSelect
              id="qa-patient"
              value={patientId}
              disabled={isReschedule}
              onChange={(val) => {
                setPatientId(val);
                if (errors.patientId) setErrors((prev) => ({ ...prev, patientId: "" }));
              }}
              options={patientOptions}
              placeholder="Search patient by name or AC ID…"
              invalid={Boolean(errors.patientId)}
            />
            {errors.patientId && (
              <p role="alert" className="text-[12px] text-[#b42318]">
                {errors.patientId}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <FormField
              label="Appointment Date"
              htmlFor="qa-date"
              required
              error={errors.date}
            >
              <DatePicker
                id="qa-date"
                value={date}
                min={todayISO}
                onChange={(e) => {
                  setDate(e.target.value);
                  setTime("");
                  if (errors.date) setErrors((prev) => ({ ...prev, date: "" }));
                }}
                invalid={Boolean(errors.date)}
              />
            </FormField>

            <FormField
              label="Consultation Fee (₹)"
              htmlFor="qa-fee"
              required
              error={errors.fee}
            >
              <Input
                id="qa-fee"
                type="number"
                min={0}
                value={fee}
                onChange={(e) => {
                  setFee(e.target.value);
                  if (errors.fee) setErrors((prev) => ({ ...prev, fee: "" }));
                }}
                invalid={Boolean(errors.fee)}
              />
            </FormField>
          </div>

          {/* Visit type + Mode */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-[13px] font-medium text-[#162123]">
                Visit Type
              </span>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[#dce3e1] bg-[#f6f8fa] p-1">
                {(["New Consultation", "Follow-up"] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleVisitTypeChange(opt)}
                    className={`h-8 cursor-pointer rounded-md text-[12px] font-medium transition-colors ${
                      visitType === opt
                        ? "bg-white text-[#046c4b] shadow-xs"
                        : "text-[#5c696d] hover:text-[#162123]"
                    }`}
                  >
                    {opt === "New Consultation" ? "New Visit" : "Follow-up"}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-[13px] font-medium text-[#162123]">
                Booking Source
              </span>
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#dce3e1] bg-[#f6f8fa] p-1">
                {(["Online", "Phone", "Walk-in"] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSource(opt)}
                    className={`h-8 cursor-pointer rounded-md text-[12px] font-medium transition-colors ${
                      source === opt
                        ? "bg-white text-[#046c4b] shadow-xs"
                        : "text-[#5c696d] hover:text-[#162123]"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Working hours time slots */}
          <div className="space-y-2.5 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#162123]">
                <Clock className="size-3.5 text-[#046c4b]" aria-hidden="true" />
                <span>Available Time Slots *</span>
              </span>
              <span className="text-[11px] text-[#647175]">{hoursSummary}</span>
            </div>

            {slots.length === 0 ? (
              <p className="py-3 text-center text-[12.5px] text-[#647175]">
                No consultation sessions scheduled on this date.
              </p>
            ) : (
              <div className="space-y-3">
                {[
                  { label: "Morning Session", list: morningSlots },
                  { label: "Evening Session", list: eveningSlots },
                ]
                  .filter((group) => group.list.length > 0)
                  .map((group) => (
                    <div key={group.label}>
                      <p className="mb-1.5 text-[11px] font-semibold text-[#6d7a7d]">
                        {group.label}
                      </p>
                      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                        {group.list.map((slot) => {
                          const selected = time === slot.time;
                          const disabled = slot.booked || slot.blocked || slot.isPastToday;
                          return (
                            <button
                              key={slot.time}
                              type="button"
                              disabled={disabled}
                              title={
                                slot.booked
                                  ? `Booked: ${slot.bookedBy}`
                                  : slot.blocked
                                    ? slot.blockedReason || "Blocked slot"
                                    : slot.isPastToday
                                      ? "Past time slot"
                                      : `Select ${slot.label}`
                              }
                              onClick={() => {
                                setTime(slot.time);
                                if (errors.time) {
                                  setErrors((prev) => ({ ...prev, time: "" }));
                                }
                              }}
                              className={`h-8 rounded-lg border px-1.5 text-[11.5px] font-medium tabular-nums transition-colors ${
                                selected
                                  ? "border-[#046c4b] bg-[#046c4b] text-white"
                                  : slot.booked
                                    ? "cursor-not-allowed border-[#f2dede] bg-[#fef7f6] text-[#b42318]/70 line-through"
                                    : slot.isPastToday
                                      ? "cursor-not-allowed border-[#e9edeb] bg-[#f3f5f4] text-[#98a3a6]"
                                      : "cursor-pointer border-[#dce3e1] bg-white text-[#2c383b] hover:border-[#046c4b]/50 hover:bg-[#edf6f2] hover:text-[#046c4b]"
                              }`}
                            >
                              {slot.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
              </div>
            )}

            {errors.time && (
              <p role="alert" className="text-[12px] text-[#b42318]">
                {errors.time}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#e9edeb] pt-2 text-[11px] text-[#647175]">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-[3px] border border-[#dce3e1] bg-white" />
                Available
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-[3px] bg-[#046c4b]" />
                Selected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-[3px] border border-[#f2dede] bg-[#fef7f6]" />
                Booked
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-[3px] border border-[#e5e9ec] bg-[#f3f5f4]" />
                Unavailable
              </span>
            </div>
          </div>

          <FormField
            label="Reason for Visit"
            htmlFor="qa-reason"
            required
            error={errors.reason}
          >
            <Input
              id="qa-reason"
              placeholder="e.g. Recurring migraine review, seasonal allergy"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (errors.reason) setErrors((prev) => ({ ...prev, reason: "" }));
              }}
              invalid={Boolean(errors.reason)}
            />
          </FormField>

          <FormField label="Additional Notes" htmlFor="qa-notes">
            <Textarea
              id="qa-notes"
              rows={2}
              placeholder="Optional instructions or triage notes…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormField>
        </div>
      </SideDrawer>

      <ConfirmDialog
        open={confirmDiscard}
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          onClose();
        }}
        title="Discard appointment draft?"
        description="Your selected booking details have not been saved yet."
        confirmLabel="Discard"
        cancelLabel="Continue editing"
      />
    </>
  );
}
