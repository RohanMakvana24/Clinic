"use client";

import {
  ArrowLeft,
  CalendarCheck,
  CalendarPlus,
  Clock,
  Stethoscope,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  DatePicker,
  FormField,
  Input,
  PageHeader,
  PatientAvatar,
  SearchableSelect,
  Skeleton,
  Textarea,
} from "@/components/admin/ui";
import { formatDate, formatINR, formatTime, toISODate } from "@/lib/admin-format";
import { getClinicHoursSummary, getSlotsForDate } from "@/lib/admin-slots";
import type { AppointmentType, BookingSource } from "@/lib/admin-types";

export function NewAppointmentPageClient() {
  const router = useRouter();
  const { state, actions } = useClinicStore();
  const { openPatientRegister, notify } = useAdminActions();

  const todayISO = toISODate(new Date());

  const [patientId, setPatientId] = useState("");
  const [date, setDate] = useState(todayISO);
  const [time, setTime] = useState("");
  const [visitType, setVisitType] = useState<"New Consultation" | "Follow-up">(
    "New Consultation",
  );
  const [source, setSource] = useState<BookingSource>("Walk-in");
  const [fee, setFee] = useState("500");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submittingRef = useRef(false);

  const selectedPatient = useMemo(
    () => state?.patients.find((p) => p.id === patientId) ?? null,
    [state, patientId],
  );

  const patientOptions = useMemo(
    () =>
      (state?.patients ?? [])
        .filter((p) => p.status !== "Archived")
        .map((p) => ({
          value: p.id,
          label: p.name,
          subtitle: `${p.id} · ${p.phone} · ${p.area}`,
        })),
    [state],
  );

  const slots = useMemo(
    () => getSlotsForDate(date, state?.appointments ?? []),
    [date, state],
  );
  const morningSlots = slots.filter((s) => s.session === "Morning");
  const eveningSlots = slots.filter((s) => s.session === "Evening");
  const hoursSummary = getClinicHoursSummary(date);

  const handleVisitTypeChange = (next: "New Consultation" | "Follow-up") => {
    setVisitType(next);
    setFee(next === "Follow-up" ? "300" : "500");
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!state || submittingRef.current) return;

    const nextErrors: Record<string, string> = {};
    if (!patientId) {
      nextErrors.patientId = "Select an active patient.";
    } else if (!selectedPatient || selectedPatient.status === "Archived") {
      nextErrors.patientId = "Archived patients cannot be booked.";
    }
    if (!date) {
      nextErrors.date = "Select an appointment date.";
    } else if (date < todayISO) {
      nextErrors.date = "Cannot schedule appointments in the past.";
    }
    if (!time) {
      nextErrors.time = "Choose an available clinic time slot.";
    } else {
      const chosen = slots.find((s) => s.time === time);
      if (!chosen) {
        nextErrors.time = "Selected time is outside clinic working hours.";
      } else if (chosen.booked) {
        nextErrors.time = `Slot already booked for ${chosen.bookedBy}.`;
      } else if (chosen.isPastToday) {
        nextErrors.time = "Selected time slot has already passed today.";
      }
    }
    if (!reason.trim()) nextErrors.reason = "Enter the reason for visit.";
    const parsedFee = Number(fee);
    if (!Number.isFinite(parsedFee) || parsedFee < 0) {
      nextErrors.fee = "Enter a valid consultation fee.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    submittingRef.current = true;
    const created = actions.createAppointment({
      patientId: selectedPatient!.id,
      patientName: selectedPatient!.name,
      doctorName: state.doctor.name,
      date,
      time,
      durationMins: 30,
      type: visitType as AppointmentType,
      mode: source === "Online" ? "Online" : "Walk-in",
      source,
      status: "Confirmed",
      reason: reason.trim(),
      notes: notes.trim() || undefined,
      fee: Math.round(parsedFee),
    });

    notify(
      `Booked ${created.id} for ${created.patientName} on ${formatDate(created.date)} at ${formatTime(created.time)}`,
    );
    router.push("/admin/appointments");
  };

  if (!state) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-[460px] rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={["Dashboard", "Appointments", "New Appointment"]}
        icon={CalendarPlus}
        title="Schedule New Appointment"
        description="Book a consultation within clinic working hours with automatic slot conflict protection."
        actions={
          <Link
            href="/admin/appointments"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3.5 text-[13px] font-medium text-[#2c383b] transition-colors hover:bg-[#f6f8fa]"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Back to Appointments</span>
          </Link>
        }
      />

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
      >
        <div className="space-y-5 rounded-[14px] border border-[#e5e9ec] bg-white p-5 sm:p-6">
          {/* Patient Selection */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="new-apt-patient"
                className="text-[13px] font-medium text-[#162123]"
              >
                Patient <span className="text-[#b42318]">*</span>
              </label>
              <button
                type="button"
                onClick={() => openPatientRegister()}
                className="inline-flex cursor-pointer items-center gap-1 text-[12px] font-semibold text-[#046c4b] hover:underline"
              >
                <UserPlus className="size-3.5" aria-hidden="true" />
                <span>Register new patient</span>
              </button>
            </div>
            <SearchableSelect
              id="new-apt-patient"
              value={patientId}
              onChange={(val) => {
                setPatientId(val);
                if (errors.patientId) {
                  setErrors((prev) => ({ ...prev, patientId: "" }));
                }
              }}
              options={patientOptions}
              placeholder="Search active patient by name, mobile, or AC ID…"
              invalid={Boolean(errors.patientId)}
            />
            {errors.patientId && (
              <p role="alert" className="text-[12px] text-[#b42318]">
                {errors.patientId}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Appointment Date"
              htmlFor="new-apt-date"
              required
              error={errors.date}
            >
              <DatePicker
                id="new-apt-date"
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
              htmlFor="new-apt-fee"
              required
              error={errors.fee}
            >
              <Input
                id="new-apt-fee"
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                    className={`h-8 cursor-pointer rounded-md text-[12.5px] font-medium transition-colors ${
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
                    className={`h-8 cursor-pointer rounded-md text-[12.5px] font-medium transition-colors ${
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

          {/* Slot Picker */}
          <div className="space-y-3 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#162123]">
                <Clock className="size-4 text-[#046c4b]" aria-hidden="true" />
                <span>Available Time Slots *</span>
              </span>
              <span className="text-[11.5px] text-[#647175]">{hoursSummary}</span>
            </div>

            {slots.length === 0 ? (
              <p className="py-4 text-center text-[13px] text-[#647175]">
                No consultation sessions scheduled on this date.
              </p>
            ) : (
              <div className="space-y-3.5">
                {[
                  { label: "Morning Session", list: morningSlots },
                  { label: "Evening Session", list: eveningSlots },
                ]
                  .filter((group) => group.list.length > 0)
                  .map((group) => (
                    <div key={group.label}>
                      <p className="mb-1.5 text-[11.5px] font-semibold text-[#6d7a7d]">
                        {group.label}
                      </p>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                        {group.list.map((slot) => {
                          const selected = time === slot.time;
                          const disabled = slot.booked || slot.isPastToday;
                          return (
                            <button
                              key={slot.time}
                              type="button"
                              disabled={disabled}
                              title={
                                slot.booked
                                  ? `Booked: ${slot.bookedBy}`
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
                              className={`h-9 rounded-lg border px-1.5 text-[12px] font-medium tabular-nums transition-colors ${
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

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#e9edeb] pt-2.5 text-[11.5px] text-[#647175]">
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
            htmlFor="new-apt-reason"
            required
            error={errors.reason}
          >
            <Input
              id="new-apt-reason"
              placeholder="e.g. Recurring migraine review, seasonal allergy"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (errors.reason) {
                  setErrors((prev) => ({ ...prev, reason: "" }));
                }
              }}
              invalid={Boolean(errors.reason)}
            />
          </FormField>

          <FormField label="Additional Notes" htmlFor="new-apt-notes">
            <Textarea
              id="new-apt-notes"
              rows={3}
              placeholder="Optional triage instructions or patient preferences…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormField>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#eef1f3] pt-4">
            <Link
              href="/admin/appointments"
              className="inline-flex h-9 items-center rounded-lg border border-[#d5dcdf] bg-white px-4 text-[13px] font-medium text-[#2c383b] transition-colors hover:bg-[#f6f8fa]"
            >
              Cancel
            </Link>
            <Button type="submit" icon={CalendarCheck}>
              Confirm Booking
            </Button>
          </div>
        </div>

        {/* Summary Panel */}
        <aside className="h-fit space-y-4 rounded-[14px] border border-[#e5e9ec] bg-white p-5 lg:sticky lg:top-6">
          <div className="flex items-center gap-2 border-b border-[#eef1f3] pb-3">
            <Stethoscope className="size-4 text-[#046c4b]" aria-hidden="true" />
            <h2 className="text-[14px] font-semibold text-[#162123]">
              Booking Summary
            </h2>
          </div>

          {selectedPatient ? (
            <div className="flex items-center gap-3 rounded-xl bg-[#fafbfb] p-3">
              <PatientAvatar
                name={selectedPatient.name}
                src={selectedPatient.photoDataUrl}
                size="md"
              />
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-semibold text-[#162123]">
                  {selectedPatient.name}
                </p>
                <p className="font-mono text-[11.5px] text-[#647175]">
                  {selectedPatient.id} · {selectedPatient.age}y {selectedPatient.gender}
                </p>
              </div>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-[#dce3e1] bg-[#fafbfb] p-3 text-[12.5px] text-[#6d7a7d]">
              No patient selected yet.
            </p>
          )}

          <dl className="space-y-2.5 text-[12.5px]">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#6d7a7d]">Doctor</dt>
              <dd className="font-medium text-[#162123]">{state.doctor.name}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#6d7a7d]">Date</dt>
              <dd className="font-medium text-[#162123] tabular-nums">
                {date ? formatDate(date) : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#6d7a7d]">Time Slot</dt>
              <dd className="font-medium text-[#162123] tabular-nums">
                {time ? formatTime(time) : "Not selected"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#6d7a7d]">Visit Type</dt>
              <dd className="font-medium text-[#162123]">
                {visitType === "New Consultation" ? "New Visit" : "Follow-up"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#6d7a7d]">Source</dt>
              <dd className="font-medium text-[#162123]">{source}</dd>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-[#eef1f3] pt-2.5">
              <dt className="font-semibold text-[#162123]">Consultation Fee</dt>
              <dd className="font-mono text-[15px] font-bold text-[#046c4b] tabular-nums">
                {formatINR(Number.isFinite(Number(fee)) ? Number(fee) : 0)}
              </dd>
            </div>
          </dl>
        </aside>
      </form>
    </div>
  );
}
