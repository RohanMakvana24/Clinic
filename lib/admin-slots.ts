import type { Appointment } from "./admin-types";
import {
  getBlockedRangesForDate,
  getEffectiveSessionsForDate,
  getHolidayMatchesForDate,
  getKolkataTodayInfo,
  hhmmToMinutes,
  minutesToHHMM,
  readAvailabilityConfig,
} from "./clinic-availability";
import { timeLabel, type Session } from "./clinic-schedule";

export type AvailableSlot = {
  time: string; // 24h HH:mm
  label: string; // 9:00 AM
  session: Session["name"];
  booked: boolean;
  bookedBy?: string;
  blocked?: boolean;
  blockedReason?: string;
  isPastToday: boolean;
};

/**
 * Returns the clinic working sessions for a specific ISO date (YYYY-MM-DD),
 * respecting the centralized availability configuration (weekly hours,
 * full/partial holidays, emergency leave, and closed-today override).
 */
export function getSessionsForDate(dateISO: string): readonly Session[] {
  return getEffectiveSessionsForDate(dateISO, readAvailabilityConfig());
}

/**
 * Generates bookable slots for a given ISO date respecting configured slot
 * duration, buffer time, holidays, blocked time slots, daily limit, minimum
 * booking notice, and active appointment conflicts.
 */
export function getSlotsForDate(
  dateISO: string,
  appointments: Appointment[],
  excludeAppointmentId?: string,
  now = new Date(),
): AvailableSlot[] {
  const config = readAvailabilityConfig();
  const sessions = getEffectiveSessionsForDate(dateISO, config);
  if (sessions.length === 0) return [];

  const duration = Math.max(5, config.slotSettings.slotDurationMins || 30);
  const step = duration + Math.max(0, config.slotSettings.bufferMins || 0);
  const blocks = getBlockedRangesForDate(dateISO, config);

  const bookedMap = new Map<string, string>();
  let activeCount = 0;
  for (const appt of appointments) {
    if (appt.id === excludeAppointmentId) continue;
    if (appt.date !== dateISO) continue;
    if (appt.status === "Cancelled" || appt.status === "No Show") continue;
    bookedMap.set(appt.time.slice(0, 5), appt.patientName);
    activeCount += 1;
  }

  const dailyLimitHit =
    config.slotSettings.maxAppointmentsPerDay > 0 &&
    activeCount >= config.slotSettings.maxAppointmentsPerDay;

  const kolkata = getKolkataTodayInfo(now.getTime());
  const isToday = dateISO === kolkata.dateISO;
  const isPastDate = dateISO < kolkata.dateISO;
  const unavailableUntilMin =
    isToday && config.temporary.unavailableUntil
      ? hhmmToMinutes(config.temporary.unavailableUntil)
      : null;

  const slots: AvailableSlot[] = [];
  for (const session of sessions) {
    for (let m = session.start; m + duration <= session.end; m += step) {
      const time = minutesToHHMM(m);
      const bookedBy = bookedMap.get(time);
      const block = blocks.find((b) => m < b.end && b.start < m + duration);
      const isTempBlocked =
        unavailableUntilMin !== null && m < unavailableUntilMin;
      const isPastToday =
        isPastDate ||
        (isToday &&
          (!config.slotSettings.sameDayBookingEnabled ||
            m <= kolkata.minute - 15));

      slots.push({
        time,
        label: timeLabel(m),
        session: session.name,
        booked: Boolean(bookedBy),
        bookedBy,
        blocked: Boolean(block) || isTempBlocked || (!bookedBy && dailyLimitHit),
        blockedReason: block?.title ?? (isTempBlocked ? "Temporarily unavailable" : dailyLimitHit ? "Daily appointment cap reached" : undefined),
        isPastToday,
      });
    }
  }
  return slots;
}

export function getClinicHoursSummary(dateISO: string): string {
  const config = readAvailabilityConfig();
  if (config.temporary.emergencyLeave) return "Closed — Emergency leave";
  if (config.temporary.closedTodayDate === dateISO) return "Closed for today";
  const holidays = getHolidayMatchesForDate(dateISO, config);
  const fullHoliday = holidays.find((h) => h.isFullDay);
  if (fullHoliday) return `Closed — ${fullHoliday.title}`;

  const sessions = getEffectiveSessionsForDate(dateISO, config);
  if (sessions.length === 0) return "Clinic closed on this date";
  return sessions
    .map((s) => `${s.name}: ${timeLabel(s.start)} – ${timeLabel(s.end)}`)
    .join(" · ");
}
