import type { Appointment } from "./admin-types";
import { toISODate } from "./admin-format";
import { schedule, timeLabel, type Session } from "./clinic-schedule";

export type AvailableSlot = {
  time: string; // 24h HH:mm
  label: string; // 9:00 AM
  session: Session["name"];
  booked: boolean;
  bookedBy?: string;
  isPastToday: boolean;
};

const SLOT_STEP_MINS = 30;

function minutesToHHMM(mins: number): string {
  const hh = Math.floor(mins / 60);
  const mm = mins % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/**
 * Returns the clinic working sessions for a specific ISO date (YYYY-MM-DD),
 * respecting lib/clinic-schedule.ts weekly hours and date exceptions.
 */
export function getSessionsForDate(dateISO: string): readonly Session[] {
  const override = schedule.exceptions[dateISO];
  if (override) return override;
  const parsed = new Date(`${dateISO}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return schedule.weekly[0];
  // Convert JS Sun=0..Sat=6 to Mon=0..Sun=6
  const dayIdx = (parsed.getDay() + 6) % 7;
  return schedule.weekly[dayIdx] ?? [];
}

/**
 * Generates bookable slots for a given ISO date and marks slots booked by
 * active appointments (excluding Cancelled/No Show and optional self-ID).
 */
export function getSlotsForDate(
  dateISO: string,
  appointments: Appointment[],
  excludeAppointmentId?: string,
  now = new Date(),
): AvailableSlot[] {
  const sessions = getSessionsForDate(dateISO);
  if (sessions.length === 0) return [];

  const bookedMap = new Map<string, string>();
  for (const appt of appointments) {
    if (appt.id === excludeAppointmentId) continue;
    if (appt.date !== dateISO) continue;
    if (appt.status === "Cancelled" || appt.status === "No Show") continue;
    bookedMap.set(appt.time.slice(0, 5), appt.patientName);
  }

  const todayISO = toISODate(now);
  const isToday = dateISO === todayISO;
  const nowMins = now.getHours() * 60 + now.getMinutes();

  const slots: AvailableSlot[] = [];
  for (const session of sessions) {
    for (let m = session.start; m < session.end; m += SLOT_STEP_MINS) {
      const time = minutesToHHMM(m);
      const bookedBy = bookedMap.get(time);
      slots.push({
        time,
        label: timeLabel(m),
        session: session.name,
        booked: Boolean(bookedBy),
        bookedBy,
        isPastToday: isToday && m <= nowMins - 15,
      });
    }
  }
  return slots;
}

export function getClinicHoursSummary(dateISO: string): string {
  const sessions = getSessionsForDate(dateISO);
  if (sessions.length === 0) return "Clinic closed on this date";
  return sessions
    .map((s) => `${s.name}: ${timeLabel(s.start)} – ${timeLabel(s.end)}`)
    .join(" · ");
}
