"use client";

import { Ban, CalendarOff, Clock, Coffee, Hash, Plus } from "lucide-react";
import { useMemo } from "react";
import { PatientAvatar, StatusBadge } from "@/components/admin/ui";
import type { EnrichedAppointmentRow } from "@/lib/admin-appointments";
import {
  formatSlotRangeLabel,
  generateTimelineMinutes,
  getCalendarStatusStyle,
  getHolidayForDate,
  getSlotAvailabilityKind,
  minutesToTime24,
  time24ToMinutes,
} from "@/lib/admin-calendar";
import {
  getBlockedRangesForDate,
  readAvailabilityConfig,
} from "@/lib/clinic-availability";
import { formatINR, formatTime } from "@/lib/admin-format";
import { getClinicHoursSummary, getSessionsForDate } from "@/lib/admin-slots";
import { timeLabel } from "@/lib/clinic-schedule";

type CalendarDayViewProps = {
  dateISO: string;
  appointments: EnrichedAppointmentRow[];
  kolkataNow: { dateISO: string; minute: number };
  onSelectAppointment: (row: EnrichedAppointmentRow) => void;
  onBookSlot: (dateISO: string, time24: string) => void;
};

export function CalendarDayView({
  dateISO,
  appointments,
  kolkataNow,
  onSelectAppointment,
  onBookSlot,
}: CalendarDayViewProps) {
  const holiday = getHolidayForDate(dateISO);
  const sessions = getSessionsForDate(dateISO);
  const hoursSummary = getClinicHoursSummary(dateISO);
  const blockedRanges = getBlockedRangesForDate(dateISO, readAvailabilityConfig());
  const timelineMinutes = useMemo(() => generateTimelineMinutes(), []);
  const isToday = dateISO === kolkataNow.dateISO;

  const dayRows = useMemo(() => {
    const bySlot = new Map<string, EnrichedAppointmentRow[]>();
    for (const appt of appointments) {
      if (appt.date !== dateISO) continue;
      const key = appt.time.slice(0, 5);
      const list = bySlot.get(key) ?? [];
      list.push(appt);
      bySlot.set(key, list);
    }
    return bySlot;
  }, [appointments, dateISO]);

  // Group timeline rows cleanly into Morning / Lunch Break / Evening
  const morningMinutes = timelineMinutes.filter((m) => m < 810);
  const eveningMinutes = timelineMinutes.filter((m) => m >= 1020);

  const renderSlotRow = (minute: number) => {
    const time24 = minutesToTime24(minute);
    const kind = getSlotAvailabilityKind(dateISO, minute, kolkataNow);
    const slotAppts = dayRows.get(time24) ?? [];
    const activeAppts = slotAppts.filter(
      (a) => a.status !== "Cancelled" && a.status !== "No Show",
    );
    const isPastSlot = isToday && minute <= kolkataNow.minute - 15;
    const isPastDate = dateISO < kolkataNow.dateISO;
    const isWorking = kind === "morning" || kind === "evening";
    const matchingBlock = blockedRanges.find(
      (b) => minute < b.end && b.start < minute + 30,
    );
    const canBook =
      isWorking &&
      !matchingBlock &&
      activeAppts.length === 0 &&
      !isPastDate &&
      !isPastSlot;

    const showNowLine =
      isToday && kolkataNow.minute >= minute && kolkataNow.minute < minute + 30;
    const nowOffsetPct = showNowLine
      ? Math.max(0, Math.min(100, ((kolkataNow.minute - minute) / 30) * 100))
      : 0;

    return (
      <div
        key={time24}
        className={`relative grid grid-cols-[72px_minmax(0,1fr)] gap-3 border-b border-[#eef1f3] px-3 py-2 sm:grid-cols-[96px_minmax(0,1fr)] sm:px-4 ${
          !isWorking ? "bg-[#f8f9fa]" : "bg-white"
        }`}
      >
        {showNowLine && (
          <div
            aria-label={`Current time ${timeLabel(kolkataNow.minute)} IST`}
            style={{ top: `${nowOffsetPct}%` }}
            className="pointer-events-none absolute left-0 right-0 z-10 flex items-center"
          >
            <span className="ml-1 rounded bg-[#dc2626] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-white shadow-xs">
              {timeLabel(kolkataNow.minute)}
            </span>
            <span className="h-[2px] flex-1 bg-[#dc2626]" />
          </div>
        )}

        <div className="flex flex-col pt-1 text-right sm:pr-2">
          <span className="font-mono text-[12px] font-semibold text-[#3b474a] tabular-nums">
            {timeLabel(minute)}
          </span>
          <span className="text-[10.5px] text-[#8a9799] tabular-nums">
            {timeLabel(minute + 30)}
          </span>
        </div>

        <div className="min-w-0">
          {slotAppts.length > 0 ? (
            <div className="space-y-2">
              {slotAppts.map((appt) => {
                const style = getCalendarStatusStyle(appt.status);
                return (
                  <button
                    key={appt.id}
                    type="button"
                    onClick={() => onSelectAppointment(appt)}
                    className={`group relative flex w-full cursor-pointer flex-col gap-2 overflow-hidden rounded-xl border p-3 pl-4 text-left transition-all hover:shadow-sm sm:flex-row sm:items-center sm:justify-between ${style.bg} ${style.border}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-0 left-0 top-0 w-1 ${style.accentBar}`}
                    />
                    <div className="flex min-w-0 items-center gap-3">
                      <PatientAvatar
                        name={appt.patientName}
                        src={appt.patient?.photoDataUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="truncate text-[13.5px] font-semibold text-[#162123]">
                            {appt.patientName}
                          </span>
                          <span className="font-mono text-[11px] text-[#5c696d]">
                            {appt.id}
                          </span>
                          {appt.tokenNumber !== null && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-white/80 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[#046c4b] ring-1 ring-[#cce4d9]">
                              <Hash className="size-2.5" aria-hidden="true" />
                              {String(appt.tokenNumber).padStart(2, "0")}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[12px] text-[#475458]">
                          {formatTime(appt.time)} ·{" "}
                          {appt.type === "New Consultation"
                            ? "New Visit"
                            : appt.type}{" "}
                          · {appt.sourceResolved} · {formatINR(appt.fee)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <StatusBadge status={appt.status} />
                    </div>
                  </button>
                );
              })}

              {canBook && (
                <button
                  type="button"
                  onClick={() => onBookSlot(dateISO, time24)}
                  className="inline-flex cursor-pointer items-center gap-1 text-[11.5px] font-medium text-[#046c4b] hover:underline"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  <span>Book open slot at {timeLabel(minute)}</span>
                </button>
              )}
            </div>
          ) : canBook ? (
            <button
              type="button"
              onClick={() => onBookSlot(dateISO, time24)}
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-between rounded-xl border border-dashed border-[#dce3e1] bg-[#fafbfb] px-3.5 text-left text-[12.5px] text-[#5c696d] transition-colors hover:border-[#046c4b] hover:bg-[#edf6f2] hover:text-[#046c4b]"
            >
              <span>Available · {formatSlotRangeLabel(minute)}</span>
              <span className="inline-flex items-center gap-1 font-medium">
                <Plus className="size-3.5" aria-hidden="true" />
                <span>Book</span>
              </span>
            </button>
          ) : matchingBlock ? (
            <div className="flex min-h-[42px] items-center justify-between gap-2 rounded-xl border border-[#d1d5db] bg-[#f3f4f6] px-3.5 text-[12px] text-[#374151]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Ban className="size-3.5 text-[#6b7280]" aria-hidden="true" />
                <span>
                  Blocked · {matchingBlock.title} ({matchingBlock.category})
                </span>
              </span>
              {matchingBlock.reason && (
                <span className="truncate text-[11px] text-[#6b7280]">
                  {matchingBlock.reason}
                </span>
              )}
            </div>
          ) : (
            <div className="flex min-h-[40px] items-center rounded-xl border border-[#eceff0] bg-[#f4f6f7] px-3.5 text-[12px] text-[#8a9799]">
              {kind === "holiday_closed"
                ? `Closed — ${holiday?.name ?? "Holiday"}`
                : kind === "closed"
                  ? "Outside clinic working hours"
                  : isPastDate || isPastSlot
                    ? "Slot passed (unavailable)"
                    : "Unavailable"}
            </div>
          )}
        </div>
      </div>
    );
  };

  // Detect any appointments scheduled outside standard timeline grid (edge-case safety)
  const extraAppts = useMemo(() => {
    const known = new Set(timelineMinutes.map(minutesToTime24));
    return appointments.filter(
      (a) => a.date === dateISO && !known.has(a.time.slice(0, 5)),
    );
  }, [appointments, dateISO, timelineMinutes]);

  return (
    <div className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
      {/* Day Schedule Summary Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e9ec] bg-[#fafbfb] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#475458]">
          <Clock className="size-4 text-[#046c4b]" aria-hidden="true" />
          <span className="font-semibold text-[#162123]">Clinic Hours:</span>
          <span>{hoursSummary}</span>
        </div>
        {holiday && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[11.5px] font-medium ${
              holiday.closed
                ? "border-[#fca5a5] bg-[#fef2f2] text-[#991b1b]"
                : "border-[#fcd34d] bg-[#fffbeb] text-[#92400e]"
            }`}
          >
            <CalendarOff className="size-3.5" aria-hidden="true" />
            <span>
              {holiday.name}
              {holiday.closed ? " (Closed)" : ""}
            </span>
          </span>
        )}
      </div>

      {/* Morning Session */}
      <div className="border-b border-[#e5e9ec] bg-[#edf6f2]/60 px-4 py-2 text-[12px] font-semibold text-[#046c4b]">
        Morning Consultation Session · 9:00 AM – 1:30 PM
      </div>
      <div>{morningMinutes.map(renderSlotRow)}</div>

      {/* Highlighted Lunch Break */}
      <div className="flex items-center justify-center gap-2 border-y border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-[12.5px] font-medium text-[#92400e]">
        <Coffee className="size-4 text-[#d97706]" aria-hidden="true" />
        <span>
          Afternoon Lunch Break · 1:30 PM – 5:00 PM{" "}
          {sessions.length < 2
            ? "(No evening session on this day)"
            : "(Clinic closed between sessions)"}
        </span>
      </div>

      {/* Evening Session */}
      <div className="border-b border-[#e5e9ec] bg-[#edf6f2]/60 px-4 py-2 text-[12px] font-semibold text-[#046c4b]">
        Evening Consultation Session · 5:00 PM – 9:30 PM
        {sessions.length < 2 && (
          <span className="ml-2 font-normal text-[#647175]">
            (Closed on Sundays)
          </span>
        )}
      </div>
      <div>{eveningMinutes.map(renderSlotRow)}</div>

      {/* Fallback for off-grid times */}
      {extraAppts.length > 0 && (
        <div className="border-t border-[#e5e9ec] bg-[#fafbfb] p-4">
          <p className="mb-2 text-[12px] font-semibold text-[#475458]">
            Off-schedule / Custom Time Appointments
          </p>
          <div className="space-y-2">
            {extraAppts
              .sort((a, b) => time24ToMinutes(a.time) - time24ToMinutes(b.time))
              .map((appt) => (
                <button
                  key={appt.id}
                  type="button"
                  onClick={() => onSelectAppointment(appt)}
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[#e5e9ec] bg-white px-3 py-2 text-left text-[12.5px] hover:border-[#046c4b]"
                >
                  <span>
                    <strong className="font-mono">{formatTime(appt.time)}</strong> ·{" "}
                    {appt.patientName} ({appt.id})
                  </span>
                  <StatusBadge status={appt.status} />
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
