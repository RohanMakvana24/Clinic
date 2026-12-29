import {
  CLINIC_TIMEZONE,
  rajkotTime,
  schedule,
  timeLabel,
  type Session,
} from "./clinic-schedule";
import type { Appointment, AppointmentStatus } from "./admin-types";
import { getSessionsForDate } from "./admin-slots";
import {
  getBlockedRangesForDate,
  getHolidayMatchesForDate,
  readAvailabilityConfig,
} from "./clinic-availability";

export type CalendarView = "day" | "week" | "month" | "agenda";

export const CALENDAR_VIEW_STORAGE_KEY = "aastha_calendar_preferred_view_v1";

export const CALENDAR_STATUS_LIST: ReadonlyArray<{
  status: AppointmentStatus;
  label: string;
  bg: string;
  border: string;
  text: string;
  dot: string;
  accentBar: string;
  chipBg: string;
}> = [
  {
    status: "Requested",
    label: "Requested",
    bg: "bg-[#fffbeb]",
    border: "border-[#fcd34d]",
    text: "text-[#92400e]",
    dot: "bg-[#f59e0b]",
    accentBar: "bg-[#f59e0b]",
    chipBg: "bg-[#fef3c7] text-[#92400e] border-[#fcd34d]",
  },
  {
    status: "Confirmed",
    label: "Confirmed",
    bg: "bg-[#eff6ff]",
    border: "border-[#93c5fd]",
    text: "text-[#1e40af]",
    dot: "bg-[#2563eb]",
    accentBar: "bg-[#2563eb]",
    chipBg: "bg-[#dbeafe] text-[#1e40af] border-[#93c5fd]",
  },
  {
    status: "Checked In",
    label: "Checked In",
    bg: "bg-[#ecfeff]",
    border: "border-[#67e8f9]",
    text: "text-[#155e75]",
    dot: "bg-[#06b6d4]",
    accentBar: "bg-[#06b6d4]",
    chipBg: "bg-[#cffafe] text-[#155e75] border-[#67e8f9]",
  },
  {
    status: "Waiting",
    label: "Waiting",
    bg: "bg-[#fff7ed]",
    border: "border-[#fdba74]",
    text: "text-[#9a3412]",
    dot: "bg-[#f97316]",
    accentBar: "bg-[#f97316]",
    chipBg: "bg-[#ffedd5] text-[#9a3412] border-[#fdba74]",
  },
  {
    status: "In Consultation",
    label: "In Consultation",
    bg: "bg-[#faf5ff]",
    border: "border-[#d8b4fe]",
    text: "text-[#6b21a8]",
    dot: "bg-[#9333ea]",
    accentBar: "bg-[#9333ea]",
    chipBg: "bg-[#f3e8ff] text-[#6b21a8] border-[#d8b4fe]",
  },
  {
    status: "Completed",
    label: "Completed",
    bg: "bg-[#ecfdf5]",
    border: "border-[#6ee7b7]",
    text: "text-[#065f46]",
    dot: "bg-[#059669]",
    accentBar: "bg-[#059669]",
    chipBg: "bg-[#d1fae5] text-[#065f46] border-[#6ee7b7]",
  },
  {
    status: "Cancelled",
    label: "Cancelled",
    bg: "bg-[#fef2f2]",
    border: "border-[#fca5a5]",
    text: "text-[#991b1b]",
    dot: "bg-[#dc2626]",
    accentBar: "bg-[#dc2626]",
    chipBg: "bg-[#fee2e2] text-[#991b1b] border-[#fca5a5]",
  },
  {
    status: "No Show",
    label: "No Show",
    bg: "bg-[#f3f4f6]",
    border: "border-[#d1d5db]",
    text: "text-[#374151]",
    dot: "bg-[#6b7280]",
    accentBar: "bg-[#6b7280]",
    chipBg: "bg-[#e5e7eb] text-[#374151] border-[#d1d5db]",
  },
];

export type StatusColorStyle = (typeof CALENDAR_STATUS_LIST)[number];

const STATUS_STYLE_MAP = new Map<AppointmentStatus, StatusColorStyle>(
  CALENDAR_STATUS_LIST.map((item) => [item.status, item]),
);

const SCHEDULED_FALLBACK = CALENDAR_STATUS_LIST[0];

export function getCalendarStatusStyle(status: AppointmentStatus): StatusColorStyle {
  if (status === "Scheduled") return SCHEDULED_FALLBACK;
  return STATUS_STYLE_MAP.get(status) ?? SCHEDULED_FALLBACK;
}

/**
 * Normalize legacy "Scheduled" status into "Requested" for status legend matching
 * while keeping actual record status intact.
 */
export function matchesStatusFilter(
  status: AppointmentStatus,
  filter: "ALL" | AppointmentStatus,
): boolean {
  if (filter === "ALL") return true;
  if (filter === "Requested") {
    return status === "Requested" || status === "Scheduled";
  }
  return status === filter;
}

export type ClinicHoliday = {
  dateISO: string; // YYYY-MM-DD
  name: string;
  closed: boolean;
};

export function getHolidayForDate(dateISO: string): ClinicHoliday | null {
  const override = schedule.exceptions[dateISO];
  if (override && override.length === 0) {
    return { dateISO, name: "Clinic Closed (Holiday)", closed: true };
  }
  const liveConfig = readAvailabilityConfig();
  const liveMatches = getHolidayMatchesForDate(dateISO, liveConfig);
  if (liveMatches.length > 0) {
    const full = liveMatches.find((h) => h.isFullDay) ?? liveMatches[0];
    return { dateISO, name: full.title, closed: full.isFullDay };
  }
  return null;
}

/** Current date & minute explicitly in Asia/Kolkata timezone. */
export function getKolkataNow(timestamp = Date.now()) {
  const rt = rajkotTime(timestamp);
  const dateISO = new Date(rt.date).toISOString().slice(0, 10);
  return {
    dateISO,
    minute: rt.minute,
    dayOfWeek: rt.day, // 0=Mon..6=Sun
  };
}

export function isoToUtcDate(dateISO: string): Date {
  const [y, m, d] = dateISO.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function addDaysCalendar(dateISO: string, daysOffset: number): string {
  const dt = isoToUtcDate(dateISO);
  dt.setUTCDate(dt.getUTCDate() + daysOffset);
  return dt.toISOString().slice(0, 10);
}

export function addMonthsCalendar(dateISO: string, monthOffset: number): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  const target = new Date(Date.UTC(y, (m || 1) - 1 + monthOffset, 1));
  const maxDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(d || 1, maxDay));
  return target.toISOString().slice(0, 10);
}

/** Returns 7 ISO dates (Mon..Sun) containing the anchor date. */
export function getWeekDates(anchorISO: string): string[] {
  const dt = isoToUtcDate(anchorISO);
  const monOffset = (dt.getUTCDay() + 6) % 7;
  const monday = addDaysCalendar(anchorISO, -monOffset);
  return Array.from({ length: 7 }, (_, i) => addDaysCalendar(monday, i));
}

/** Returns 42 ISO dates (6 Mon..Sun rows) covering the anchor month cleanly. */
export function getMonthGridDates(anchorISO: string): {
  dates: string[];
  year: number;
  monthIndex: number; // 0..11
} {
  const [year, month] = anchorISO.split("-").map(Number);
  const monthIndex = (month || 1) - 1;
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  const startOffset = (firstOfMonth.getUTCDay() + 6) % 7;
  const firstISO = firstOfMonth.toISOString().slice(0, 10);
  const gridStart = addDaysCalendar(firstISO, -startOffset);
  const dates = Array.from({ length: 42 }, (_, i) =>
    addDaysCalendar(gridStart, i),
  );
  return { dates, year, monthIndex };
}

export function formatCalendarHeaderRange(
  view: CalendarView,
  anchorISO: string,
): string {
  const fmtFull = new Intl.DateTimeFormat("en-IN", {
    timeZone: CLINIC_TIMEZONE,
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const fmtShort = new Intl.DateTimeFormat("en-IN", {
    timeZone: CLINIC_TIMEZONE,
    day: "numeric",
    month: "short",
  });
  const fmtMonth = new Intl.DateTimeFormat("en-IN", {
    timeZone: CLINIC_TIMEZONE,
    month: "long",
    year: "numeric",
  });
  const fmtDayShort = new Intl.DateTimeFormat("en-IN", {
    timeZone: CLINIC_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  if (view === "day") {
    return fmtDayShort.format(isoToUtcDate(anchorISO));
  }
  if (view === "week") {
    const week = getWeekDates(anchorISO);
    const start = isoToUtcDate(week[0]);
    const end = isoToUtcDate(week[6]);
    if (start.getUTCMonth() === end.getUTCMonth()) {
      return `${start.getUTCDate()} – ${fmtFull.format(end)}`;
    }
    return `${fmtShort.format(start)} – ${fmtFull.format(end)}`;
  }
  if (view === "agenda") {
    const end = addDaysCalendar(anchorISO, 29);
    return `${fmtShort.format(isoToUtcDate(anchorISO))} – ${fmtFull.format(isoToUtcDate(end))}`;
  }
  return fmtMonth.format(isoToUtcDate(anchorISO));
}

export function formatDayNameShort(dateISO: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: CLINIC_TIMEZONE,
    weekday: "short",
  }).format(isoToUtcDate(dateISO));
}

export function formatAgendaDateHeading(
  dateISO: string,
  todayISO: string,
): { title: string; subtitle: string } {
  const dt = isoToUtcDate(dateISO);
  const full = new Intl.DateTimeFormat("en-IN", {
    timeZone: CLINIC_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(dt);
  if (dateISO === todayISO) return { title: "Today", subtitle: full };
  if (dateISO === addDaysCalendar(todayISO, 1)) {
    return { title: "Tomorrow", subtitle: full };
  }
  if (dateISO === addDaysCalendar(todayISO, -1)) {
    return { title: "Yesterday", subtitle: full };
  }
  const shortDay = new Intl.DateTimeFormat("en-IN", {
    timeZone: CLINIC_TIMEZONE,
    weekday: "long",
  }).format(dt);
  return { title: shortDay, subtitle: full.replace(`${shortDay}, `, "") };
}

export const CALENDAR_START_MIN = 540; // 09:00 AM
export const CALENDAR_END_MIN = 1290; // 09:30 PM
export const CALENDAR_SLOT_STEP = 30; // 30-minute slots

export function generateTimelineMinutes(): number[] {
  const list: number[] = [];
  for (let m = CALENDAR_START_MIN; m < CALENDAR_END_MIN; m += CALENDAR_SLOT_STEP) {
    list.push(m);
  }
  return list;
}

export function minutesToTime24(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function time24ToMinutes(time24: string): number {
  const [h, m] = time24.slice(0, 5).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function isMinuteWithinSessions(
  minute: number,
  sessions: readonly Session[],
): Session | null {
  return sessions.find((s) => s.start <= minute && minute < s.end) ?? null;
}

export function getSlotAvailabilityKind(
  dateISO: string,
  minute: number,
  kolkataNow: { dateISO: string; minute: number },
): "morning" | "evening" | "lunch_break" | "closed" | "holiday_closed" {
  const holiday = getHolidayForDate(dateISO);
  if (holiday?.closed) return "holiday_closed";
  const sessions = getSessionsForDate(dateISO);
  if (sessions.length === 0) return "closed";
  const session = isMinuteWithinSessions(minute, sessions);
  if (session) {
    return session.name === "Morning" ? "morning" : "evening";
  }
  // Between morning end (810) and evening start (1020) when both sessions exist
  if (sessions.length > 1 && minute >= sessions[0].end && minute < sessions[1].start) {
    return "lunch_break";
  }
  // Preserve kolkataNow reference for consistent callers
  void kolkataNow;
  return "closed";
}

export function formatSlotRangeLabel(minute: number, durationMins = 30): string {
  return `${timeLabel(minute)} – ${timeLabel(minute + durationMins)}`;
}

export type RescheduleCheckResult =
  | { ok: true }
  | { ok: false; reason: string };

/**
 * Validates whether an appointment can be dropped/rescheduled to a target date + time.
 */
export function validateRescheduleTarget(
  appointment: Appointment,
  targetDateISO: string,
  targetTime24: string,
  allAppointments: Appointment[],
  kolkataNow: { dateISO: string; minute: number } = getKolkataNow(),
): RescheduleCheckResult {
  if (
    appointment.status === "Completed" ||
    appointment.status === "Cancelled" ||
    appointment.status === "In Consultation"
  ) {
    return {
      ok: false,
      reason: `Cannot reschedule an appointment that is ${appointment.status}.`,
    };
  }

  const holiday = getHolidayForDate(targetDateISO);
  if (holiday?.closed) {
    return {
      ok: false,
      reason: `Clinic is closed on ${targetDateISO} (${holiday.name}).`,
    };
  }

  if (targetDateISO < kolkataNow.dateISO) {
    return {
      ok: false,
      reason: "Cannot reschedule an appointment to a past date.",
    };
  }

  const targetMin = time24ToMinutes(targetTime24);
  if (targetDateISO === kolkataNow.dateISO && targetMin <= kolkataNow.minute - 15) {
    return {
      ok: false,
      reason: `Time slot ${timeLabel(targetMin)} has already passed today (IST).`,
    };
  }

  const sessions = getSessionsForDate(targetDateISO);
  const matchingSession = isMinuteWithinSessions(targetMin, sessions);
  if (!matchingSession) {
    return {
      ok: false,
      reason: `${timeLabel(targetMin)} is outside clinic consultation hours on this day.`,
    };
  }

  const normalizedTarget = targetTime24.slice(0, 5);
  const duration = Math.max(30, appointment.durationMins || 30);
  const targetEnd = targetMin + duration;

  const conflict = allAppointments.find((other) => {
    if (other.id === appointment.id) return false;
    if (other.date !== targetDateISO) return false;
    if (other.status === "Cancelled" || other.status === "No Show") return false;
    const otherStart = time24ToMinutes(other.time);
    const otherEnd = otherStart + Math.max(30, other.durationMins || 30);
    return targetMin < otherEnd && otherStart < targetEnd;
  });

  if (conflict) {
    return {
      ok: false,
      reason: `Slot ${normalizedTarget} conflicts with ${conflict.patientName} (${conflict.id}).`,
    };
  }

  const blockConflict = getBlockedRangesForDate(
    targetDateISO,
    readAvailabilityConfig(),
  ).find((b) => targetMin < b.end && b.start < targetEnd);

  if (blockConflict) {
    return {
      ok: false,
      reason: `Slot ${normalizedTarget} is blocked (${blockConflict.title}).`,
    };
  }

  if (
    appointment.date === targetDateISO &&
    appointment.time.slice(0, 5) === normalizedTarget
  ) {
    return { ok: false, reason: "Appointment is already scheduled at this slot." };
  }

  return { ok: true };
}
