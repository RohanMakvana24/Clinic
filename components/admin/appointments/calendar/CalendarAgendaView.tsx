"use client";

import { CalendarDays, CalendarOff, CheckCircle2, Hash, Play, Plus, UserCheck } from "lucide-react";
import { useMemo } from "react";
import { Button, EmptyState, PatientAvatar, StatusBadge } from "@/components/admin/ui";
import {
  getValidAppointmentActions,
  type AppointmentActionKey,
  type EnrichedAppointmentRow,
} from "@/lib/admin-appointments";
import {
  addDaysCalendar,
  formatAgendaDateHeading,
  getCalendarStatusStyle,
  getHolidayForDate,
} from "@/lib/admin-calendar";
import { formatINR, formatTime } from "@/lib/admin-format";

type CalendarAgendaViewProps = {
  anchorISO: string;
  appointments: EnrichedAppointmentRow[];
  kolkataNow: { dateISO: string; minute: number };
  onSelectAppointment: (row: EnrichedAppointmentRow) => void;
  onAction: (action: AppointmentActionKey, row: EnrichedAppointmentRow) => void;
  onBookNew: () => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
};

export function CalendarAgendaView({
  anchorISO,
  appointments,
  kolkataNow,
  onSelectAppointment,
  onAction,
  onBookNew,
  onResetFilters,
  hasActiveFilters,
}: CalendarAgendaViewProps) {
  const endISO = addDaysCalendar(anchorISO, 29);

  const grouped = useMemo(() => {
    const map = new Map<string, EnrichedAppointmentRow[]>();
    for (const appt of appointments) {
      if (appt.date < anchorISO || appt.date > endISO) continue;
      const list = map.get(appt.date) ?? [];
      list.push(appt);
      map.set(appt.date, list);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dateISO, rows]) => ({
        dateISO,
        rows: [...rows].sort((a, b) => a.time.localeCompare(b.time)),
      }));
  }, [appointments, anchorISO, endISO]);

  if (grouped.length === 0) {
    return (
      <EmptyState
        icon={CalendarDays}
        title="No upcoming appointments in this 30-day window"
        description={
          hasActiveFilters
            ? "Adjust your status, visit type, source, or search filters to view more appointments."
            : "Schedule a new consultation or step backward/forward using the calendar navigation."
        }
        action={
          hasActiveFilters ? (
            <Button variant="outline" size="sm" onClick={onResetFilters}>
              Reset Filters
            </Button>
          ) : (
            <Button size="sm" icon={Plus} onClick={onBookNew}>
              New Appointment
            </Button>
          )
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      {grouped.map(({ dateISO, rows }) => {
        const heading = formatAgendaDateHeading(dateISO, kolkataNow.dateISO);
        const holiday = getHolidayForDate(dateISO);
        const isToday = dateISO === kolkataNow.dateISO;

        return (
          <section
            key={dateISO}
            className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white"
          >
            <header
              className={`flex flex-wrap items-center justify-between gap-2 border-b border-[#eef1f3] px-4 py-3 ${
                isToday ? "bg-[#edf6f2]" : "bg-[#fafbfb]"
              }`}
            >
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h3
                  className={`text-[14.5px] font-semibold ${
                    isToday ? "text-[#046c4b]" : "text-[#162123]"
                  }`}
                >
                  {heading.title}
                </h3>
                <span className="text-[12.5px] text-[#647175]">
                  {heading.subtitle}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {holiday && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                      holiday.closed
                        ? "border-[#fca5a5] bg-[#fef2f2] text-[#991b1b]"
                        : "border-[#fcd34d] bg-[#fffbeb] text-[#92400e]"
                    }`}
                  >
                    <CalendarOff className="size-3" aria-hidden="true" />
                    <span>{holiday.name}</span>
                  </span>
                )}
                <span className="rounded-md bg-white px-2 py-0.5 text-[11.5px] font-semibold text-[#046c4b] ring-1 ring-[#d5e8df] tabular-nums">
                  {rows.length} appt{rows.length === 1 ? "" : "s"}
                </span>
              </div>
            </header>

            <ul className="divide-y divide-[#eef1f3]">
              {rows.map((appt) => {
                const style = getCalendarStatusStyle(appt.status);
                const valid = getValidAppointmentActions(
                  appt.status,
                  Boolean(appt.token),
                );
                return (
                  <li
                    key={appt.id}
                    onClick={() => onSelectAppointment(appt)}
                    className="flex cursor-pointer flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[#f7faf9] md:flex-row md:items-center md:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3 sm:items-center">
                      {/* Time column */}
                      <div className="flex w-[84px] shrink-0 flex-col">
                        <span className="font-mono text-[13px] font-bold text-[#162123] tabular-nums">
                          {formatTime(appt.time)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#6d7a7d]">
                          <span
                            aria-hidden="true"
                            className={`size-2 rounded-full ${style.dot}`}
                          />
                          <span>{appt.sessionResolved}</span>
                        </span>
                      </div>

                      <PatientAvatar
                        name={appt.patientName}
                        src={appt.patient?.photoDataUrl}
                        size="md"
                      />

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="truncate text-[14px] font-semibold text-[#162123]">
                            {appt.patientName}
                          </span>
                          <span className="font-mono text-[11.5px] text-[#046c4b]">
                            {appt.id}
                          </span>
                          {appt.tokenNumber !== null && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-[#edf6f2] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#046c4b]">
                              <Hash className="size-2.5" aria-hidden="true" />
                              {String(appt.tokenNumber).padStart(2, "0")}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[12.5px] text-[#5c696d]">
                          {appt.patientPhone} ·{" "}
                          {appt.type === "New Consultation"
                            ? "New Visit"
                            : appt.type}{" "}
                          · {appt.sourceResolved} · {formatINR(appt.fee)}
                        </p>
                      </div>
                    </div>

                    <div
                      className="flex flex-wrap items-center gap-2 md:justify-end"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <StatusBadge status={appt.status} />

                      {valid.includes("confirm") && (
                        <Button
                          size="sm"
                          variant="outline"
                          icon={CheckCircle2}
                          onClick={() => onAction("confirm", appt)}
                        >
                          Confirm
                        </Button>
                      )}
                      {valid.includes("check_in") && (
                        <Button
                          size="sm"
                          variant="outline"
                          icon={UserCheck}
                          onClick={() => onAction("check_in", appt)}
                        >
                          Check In
                        </Button>
                      )}
                      {valid.includes("start_consultation") && (
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={Play}
                          onClick={() => onAction("start_consultation", appt)}
                        >
                          Start
                        </Button>
                      )}
                      {valid.includes("complete") && (
                        <Button
                          size="sm"
                          icon={CheckCircle2}
                          onClick={() => onAction("complete", appt)}
                        >
                          Complete
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
