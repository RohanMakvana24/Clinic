"use client";

import { Ban, CalendarOff, Coffee, GripVertical } from "lucide-react";
import { useMemo, useState } from "react";
import type { EnrichedAppointmentRow } from "@/lib/admin-appointments";
import {
  formatDayNameShort,
  generateTimelineMinutes,
  getCalendarStatusStyle,
  getHolidayForDate,
  getSlotAvailabilityKind,
  getWeekDates,
  isoToUtcDate,
  minutesToTime24,
  validateRescheduleTarget,
} from "@/lib/admin-calendar";
import {
  getBlockedRangesForDate,
  readAvailabilityConfig,
} from "@/lib/clinic-availability";
import { formatTime } from "@/lib/admin-format";
import { timeLabel } from "@/lib/clinic-schedule";

type CalendarWeekViewProps = {
  anchorISO: string;
  appointments: EnrichedAppointmentRow[];
  allAppointments: EnrichedAppointmentRow[];
  kolkataNow: { dateISO: string; minute: number };
  onSelectAppointment: (row: EnrichedAppointmentRow) => void;
  onBookSlot: (dateISO: string, time24: string) => void;
  onRequestDropReschedule: (
    row: EnrichedAppointmentRow,
    targetDateISO: string,
    targetTime24: string,
  ) => void;
  onDayHeaderClick: (dateISO: string) => void;
};

export function CalendarWeekView({
  anchorISO,
  appointments,
  allAppointments,
  kolkataNow,
  onSelectAppointment,
  onBookSlot,
  onRequestDropReschedule,
  onDayHeaderClick,
}: CalendarWeekViewProps) {
  const weekDates = useMemo(() => getWeekDates(anchorISO), [anchorISO]);
  const timelineMinutes = useMemo(() => generateTimelineMinutes(), []);
  const morningMinutes = timelineMinutes.filter((m) => m < 810);
  const eveningMinutes = timelineMinutes.filter((m) => m >= 1020);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [hoverSlotKey, setHoverSlotKey] = useState<string | null>(null);

  const draggingAppt = useMemo(
    () =>
      draggingId
        ? allAppointments.find((a) => a.id === draggingId) ?? null
        : null,
    [draggingId, allAppointments],
  );

  const apptMap = useMemo(() => {
    const map = new Map<string, EnrichedAppointmentRow[]>();
    for (const appt of appointments) {
      const key = `${appt.date}__${appt.time.slice(0, 5)}`;
      const list = map.get(key) ?? [];
      list.push(appt);
      map.set(key, list);
    }
    return map;
  }, [appointments]);

  const countByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const appt of appointments) {
      if (appt.status === "Cancelled" || appt.status === "No Show") continue;
      map.set(appt.date, (map.get(appt.date) ?? 0) + 1);
    }
    return map;
  }, [appointments]);

  const canDrag = (row: EnrichedAppointmentRow) =>
    row.status !== "Completed" &&
    row.status !== "Cancelled" &&
    row.status !== "In Consultation";

  const renderGridRow = (minute: number) => {
    const time24 = minutesToTime24(minute);
    const isNowRow =
      kolkataNow.minute >= minute && kolkataNow.minute < minute + 30;
    const nowOffsetPct = isNowRow
      ? Math.max(0, Math.min(100, ((kolkataNow.minute - minute) / 30) * 100))
      : 0;

    return (
      <div
        key={time24}
        className="grid min-w-[920px] grid-cols-[72px_repeat(7,minmax(0,1fr))] border-b border-[#eef1f3]"
      >
        <div className="sticky left-0 z-10 flex items-start justify-end border-r border-[#eef1f3] bg-[#fafbfb] px-2 py-2">
          <span className="font-mono text-[11px] font-medium text-[#5c696d] tabular-nums">
            {timeLabel(minute)}
          </span>
        </div>

        {weekDates.map((dateISO) => {
          const cellKey = `${dateISO}__${time24}`;
          const cellAppts = apptMap.get(cellKey) ?? [];
          const activeCellAppts = cellAppts.filter(
            (a) => a.status !== "Cancelled" && a.status !== "No Show",
          );
          const kind = getSlotAvailabilityKind(dateISO, minute, kolkataNow);
          const isWorking = kind === "morning" || kind === "evening";
          const blocksForDay = getBlockedRangesForDate(
            dateISO,
            readAvailabilityConfig(),
          );
          const matchingBlock = blocksForDay.find(
            (b) => minute < b.end && b.start < minute + 30,
          );
          const isToday = dateISO === kolkataNow.dateISO;
          const isPast =
            dateISO < kolkataNow.dateISO ||
            (isToday && minute <= kolkataNow.minute - 15);
          const canBook =
            isWorking &&
            !matchingBlock &&
            activeCellAppts.length === 0 &&
            !isPast;

          const isHover = hoverSlotKey === cellKey;
          const dropValidation =
            draggingAppt && isHover
              ? validateRescheduleTarget(
                  draggingAppt,
                  dateISO,
                  time24,
                  allAppointments,
                  kolkataNow,
                )
              : null;

          return (
            <div
              key={cellKey}
              onDragOver={(e) => {
                if (!draggingAppt) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (hoverSlotKey !== cellKey) setHoverSlotKey(cellKey);
              }}
              onDragLeave={() => {
                if (hoverSlotKey === cellKey) setHoverSlotKey(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const droppedId =
                  e.dataTransfer.getData("text/plain") || draggingId;
                setHoverSlotKey(null);
                setDraggingId(null);
                if (!droppedId) return;
                const row = allAppointments.find((a) => a.id === droppedId);
                if (!row) return;
                onRequestDropReschedule(row, dateISO, time24);
              }}
              onClick={() => {
                if (cellAppts.length === 0 && canBook) {
                  onBookSlot(dateISO, time24);
                }
              }}
              className={`group relative min-h-[54px] border-r border-[#eef1f3] p-1 transition-colors last:border-r-0 ${
                !isWorking
                  ? "bg-[#f4f6f7]"
                  : isToday
                    ? "bg-[#f5fbf8]/70"
                    : "bg-white"
              } ${
                isHover && dropValidation
                  ? dropValidation.ok
                    ? "!bg-[#d1fae5]/70 ring-2 ring-inset ring-[#046c4b]"
                    : "!bg-[#fee2e2]/70 ring-2 ring-inset ring-[#dc2626]"
                  : canBook && cellAppts.length === 0
                    ? "cursor-pointer hover:bg-[#edf6f2]/80"
                    : ""
              }`}
            >
              {isToday && isNowRow && (
                <div
                  aria-hidden="true"
                  style={{ top: `${nowOffsetPct}%` }}
                  className="pointer-events-none absolute left-0 right-0 z-10 h-[2px] bg-[#dc2626]"
                >
                  <span className="absolute -left-1 -top-[3px] size-2 rounded-full bg-[#dc2626]" />
                </div>
              )}

              {cellAppts.length > 0 ? (
                <div className="space-y-1">
                  {cellAppts.map((appt) => {
                    const style = getCalendarStatusStyle(appt.status);
                    const draggable = canDrag(appt);
                    return (
                      <button
                        key={appt.id}
                        type="button"
                        draggable={draggable}
                        onDragStart={(e) => {
                          if (!draggable) return;
                          e.dataTransfer.setData("text/plain", appt.id);
                          e.dataTransfer.effectAllowed = "move";
                          setDraggingId(appt.id);
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setHoverSlotKey(null);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectAppointment(appt);
                        }}
                        title={`${appt.patientName} · ${formatTime(appt.time)} · ${appt.status}${draggable ? " (Drag to reschedule)" : ""}`}
                        className={`relative flex w-full flex-col overflow-hidden rounded-md border px-1.5 py-1 pl-2 text-left text-[11px] leading-[1.25] transition-shadow hover:shadow-xs ${
                          draggable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
                        } ${style.bg} ${style.border} ${
                          draggingId === appt.id ? "opacity-50" : ""
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`absolute bottom-0 left-0 top-0 w-[3px] ${style.accentBar}`}
                        />
                        <span className="flex items-center justify-between gap-1">
                          <span className="truncate font-semibold text-[#162123]">
                            {appt.patientName}
                          </span>
                          {draggable && (
                            <GripVertical
                              className="size-3 shrink-0 text-[#8a9799] opacity-60 group-hover:opacity-100"
                              aria-hidden="true"
                            />
                          )}
                        </span>
                        <span className={`truncate font-medium ${style.text}`}>
                          {formatTime(appt.time)} · {appt.status}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : matchingBlock ? (
                <div
                  title={`${matchingBlock.title} (${matchingBlock.category})`}
                  className="flex h-full min-h-[42px] items-center justify-center gap-1 rounded-md border border-[#d1d5db] bg-[#e5e7eb]/70 px-1 text-[10px] font-medium text-[#4b5563]"
                >
                  <Ban className="size-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{matchingBlock.title}</span>
                </div>
              ) : (
                isWorking &&
                canBook && (
                  <span className="pointer-events-none hidden h-full w-full items-center justify-center text-[10.5px] font-medium text-[#046c4b]/70 group-hover:flex">
                    + Book
                  </span>
                )
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eef1f3] bg-[#fafbfb] px-4 py-2 text-[11.5px] text-[#5c696d]">
        <span>
          Drag &amp; drop active appointment cards onto open slots to reschedule (or click any card to reschedule via keyboard).
        </span>
        <span className="lg:hidden font-medium text-[#046c4b]">
          Swipe horizontally to view all 7 days →
        </span>
      </div>

      <div className="overflow-x-auto">
        {/* Sticky Day Header */}
        <div className="grid min-w-[920px] grid-cols-[72px_repeat(7,minmax(0,1fr))] border-b border-[#e5e9ec] bg-[#fafbfb]">
          <div className="sticky left-0 z-10 flex items-center justify-center border-r border-[#e5e9ec] bg-[#fafbfb] px-1 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#7a878a]">
            IST
          </div>
          {weekDates.map((dateISO) => {
            const dt = isoToUtcDate(dateISO);
            const isToday = dateISO === kolkataNow.dateISO;
            const holiday = getHolidayForDate(dateISO);
            const activeCount = countByDate.get(dateISO) ?? 0;

            return (
              <button
                key={dateISO}
                type="button"
                onClick={() => onDayHeaderClick(dateISO)}
                className={`flex cursor-pointer flex-col items-center gap-0.5 border-r border-[#eef1f3] px-2 py-2.5 transition-colors last:border-r-0 hover:bg-[#edf6f2]/60 ${
                  isToday ? "bg-[#edf6f2]" : ""
                }`}
              >
                <span className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#647175]">
                  {formatDayNameShort(dateISO)}
                </span>
                <span
                  className={`grid size-7 place-items-center rounded-full text-[13.5px] font-bold tabular-nums ${
                    isToday ? "bg-[#046c4b] text-white" : "text-[#162123]"
                  }`}
                >
                  {dt.getUTCDate()}
                </span>
                <div className="flex flex-wrap items-center justify-center gap-1">
                  {activeCount > 0 && (
                    <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#046c4b] ring-1 ring-[#d5e8df] tabular-nums">
                      {activeCount} appt{activeCount === 1 ? "" : "s"}
                    </span>
                  )}
                  {holiday && (
                    <span
                      title={holiday.name}
                      className="inline-flex items-center rounded bg-[#fef2f2] px-1 py-0.5 text-[9.5px] font-medium text-[#b42318]"
                    >
                      <CalendarOff className="size-2.5" aria-hidden="true" />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Morning Session Rows */}
        {morningMinutes.map(renderGridRow)}

        {/* Lunch Break Separator */}
        <div className="flex min-w-[920px] items-center justify-center gap-2 border-y border-[#fde68a] bg-[#fffbeb] px-4 py-2 text-[11.5px] font-medium text-[#92400e]">
          <Coffee className="size-3.5 text-[#d97706]" aria-hidden="true" />
          <span>Lunch Break · 1:30 PM – 5:00 PM (Clinic closed)</span>
        </div>

        {/* Evening Session Rows */}
        {eveningMinutes.map(renderGridRow)}
      </div>
    </div>
  );
}
