"use client";

import { CalendarOff, Plus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Modal, StatusBadge } from "@/components/admin/ui";
import type { EnrichedAppointmentRow } from "@/lib/admin-appointments";
import {
  getCalendarStatusStyle,
  getHolidayForDate,
  getMonthGridDates,
  isoToUtcDate,
} from "@/lib/admin-calendar";
import { formatDate, formatTime } from "@/lib/admin-format";

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type CalendarMonthViewProps = {
  anchorISO: string;
  appointments: EnrichedAppointmentRow[];
  kolkataNow: { dateISO: string; minute: number };
  onSelectAppointment: (row: EnrichedAppointmentRow) => void;
  onSelectDateDayView: (dateISO: string) => void;
  onBookSlot: (dateISO: string, time24: string) => void;
};

export function CalendarMonthView({
  anchorISO,
  appointments,
  kolkataNow,
  onSelectAppointment,
  onSelectDateDayView,
  onBookSlot,
}: CalendarMonthViewProps) {
  const { dates, monthIndex } = useMemo(
    () => getMonthGridDates(anchorISO),
    [anchorISO],
  );
  const [moreDateISO, setMoreDateISO] = useState<string | null>(null);

  const byDate = useMemo(() => {
    const map = new Map<string, EnrichedAppointmentRow[]>();
    for (const appt of appointments) {
      const list = map.get(appt.date) ?? [];
      list.push(appt);
      map.set(appt.date, list);
    }
    for (const [k, list] of map.entries()) {
      map.set(
        k,
        list.sort((a, b) => a.time.localeCompare(b.time)),
      );
    }
    return map;
  }, [appointments]);

  const moreRows = moreDateISO ? byDate.get(moreDateISO) ?? [] : [];

  return (
    <>
      <div className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
        {/* Weekday header */}
        <div className="grid grid-cols-7 border-b border-[#e5e9ec] bg-[#fafbfb]">
          {WEEKDAY_LABELS.map((day) => (
            <div
              key={day}
              className="border-r border-[#eef1f3] px-2 py-2.5 text-center text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#647175] last:border-r-0"
            >
              {day}
            </div>
          ))}
        </div>

        {/* 6x7 Month Grid */}
        <div className="grid grid-cols-7">
          {dates.map((dateISO, idx) => {
            const dt = isoToUtcDate(dateISO);
            const inCurrentMonth = dt.getUTCMonth() === monthIndex;
            const isToday = dateISO === kolkataNow.dateISO;
            const holiday = getHolidayForDate(dateISO);
            const rows = byDate.get(dateISO) ?? [];
            const visible = rows.slice(0, 3);
            const overflowCount = rows.length - visible.length;

            return (
              <div
                key={dateISO}
                onClick={() => onSelectDateDayView(dateISO)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectDateDayView(dateISO);
                  }
                }}
                aria-label={`${formatDate(dateISO)}, ${rows.length} appointments`}
                className={`group flex min-h-[108px] cursor-pointer flex-col border-b border-r border-[#eef1f3] p-1.5 text-left transition-colors sm:min-h-[124px] sm:p-2 ${
                  idx % 7 === 6 ? "border-r-0" : ""
                } ${
                  isToday
                    ? "bg-[#edf6f2]/65"
                    : inCurrentMonth
                      ? "bg-white hover:bg-[#f7faf9]"
                      : "bg-[#fafbfb] text-[#98a3a6] hover:bg-[#f2f5f4]"
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-semibold tabular-nums sm:size-7 sm:text-[13px] ${
                      isToday
                        ? "bg-[#046c4b] text-white"
                        : inCurrentMonth
                          ? "text-[#162123]"
                          : "text-[#98a3a6]"
                    }`}
                  >
                    {dt.getUTCDate()}
                  </span>

                  <div className="flex items-center gap-1">
                    {rows.length > 0 && (
                      <span className="rounded bg-[#edf6f2] px-1.5 py-0.5 text-[10px] font-bold text-[#046c4b] tabular-nums">
                        {rows.length}
                      </span>
                    )}
                    {inCurrentMonth && dateISO >= kolkataNow.dateISO && !holiday?.closed && (
                      <button
                        type="button"
                        aria-label={`Quick book on ${formatDate(dateISO)}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onBookSlot(dateISO, "09:00");
                        }}
                        className="hidden size-5 cursor-pointer place-items-center rounded bg-[#edf6f2] text-[#046c4b] hover:bg-[#046c4b] hover:text-white group-hover:grid"
                      >
                        <Plus className="size-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {holiday && (
                  <p
                    title={holiday.name}
                    className={`mt-1 flex items-center gap-1 truncate rounded px-1.5 py-0.5 text-[10px] font-medium ${
                      holiday.closed
                        ? "bg-[#fef2f2] text-[#991b1b]"
                        : "bg-[#fffbeb] text-[#92400e]"
                    }`}
                  >
                    <CalendarOff className="size-2.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{holiday.name}</span>
                  </p>
                )}

                <div className="mt-1.5 flex-1 space-y-1">
                  {visible.map((appt) => {
                    const style = getCalendarStatusStyle(appt.status);
                    return (
                      <button
                        key={appt.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectAppointment(appt);
                        }}
                        title={`${formatTime(appt.time)} · ${appt.patientName} (${appt.status})`}
                        className={`flex w-full cursor-pointer items-center gap-1 truncate rounded border px-1.5 py-0.5 text-left text-[10.5px] font-medium transition-opacity hover:opacity-85 ${style.chipBg}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`size-1.5 shrink-0 rounded-full ${style.dot}`}
                        />
                        <span className="hidden shrink-0 font-mono text-[9.5px] sm:inline">
                          {appt.time.slice(0, 5)}
                        </span>
                        <span className="truncate">{appt.patientName}</span>
                      </button>
                    );
                  })}

                  {overflowCount > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMoreDateISO(dateISO);
                      }}
                      className="w-full cursor-pointer rounded px-1.5 py-0.5 text-left text-[10.5px] font-semibold text-[#046c4b] hover:bg-[#edf6f2]"
                    >
                      +{overflowCount} more
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* "+ More" Overflow Appointments Modal */}
      <Modal
        open={Boolean(moreDateISO)}
        onClose={() => setMoreDateISO(null)}
        title={
          moreDateISO
            ? `Appointments on ${formatDate(moreDateISO)}`
            : "Appointments"
        }
        description={`${moreRows.length} scheduled appointment${moreRows.length === 1 ? "" : "s"}`}
        size="sm"
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                if (moreDateISO) onSelectDateDayView(moreDateISO);
                setMoreDateISO(null);
              }}
              className="cursor-pointer text-[12.5px] font-semibold text-[#046c4b] hover:underline"
            >
              Open Full Day View →
            </button>
            <button
              type="button"
              onClick={() => setMoreDateISO(null)}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f6f8fa]"
            >
              <X className="size-3.5" aria-hidden="true" />
              <span>Close</span>
            </button>
          </div>
        }
      >
        <div className="space-y-2">
          {moreRows.map((appt) => {
            const style = getCalendarStatusStyle(appt.status);
            return (
              <button
                key={appt.id}
                type="button"
                onClick={() => {
                  setMoreDateISO(null);
                  onSelectAppointment(appt);
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 text-left transition-shadow hover:shadow-xs ${style.bg} ${style.border}`}
              >
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-semibold text-[#162123]">
                    {appt.patientName}
                  </p>
                  <p className="text-[12px] text-[#526063] tabular-nums">
                    {formatTime(appt.time)} ·{" "}
                    {appt.type === "New Consultation" ? "New Visit" : appt.type}
                  </p>
                </div>
                <StatusBadge status={appt.status} />
              </button>
            );
          })}
        </div>
      </Modal>
    </>
  );
}
