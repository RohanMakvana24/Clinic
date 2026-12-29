import {
  schedule,
  timeLabel,
  rajkotTime,
  type Session,
} from "./clinic-schedule";
import type { Appointment } from "./admin-types";
import {
  AVAILABILITY_STORAGE_KEY,
  writeDoctorAvailability,
  type DoctorAvailabilityId,
} from "./admin-demo-data";

export const AVAILABILITY_CONFIG_KEY = "aastha_clinic_availability_config_v1";
const AVAILABILITY_CONFIG_EVENT = "aastha-availability-config-change";
const AVAILABILITY_BROADCAST_CHANNEL = "aastha_availability_sync_v1";

export const SLOT_DURATION_OPTIONS = [5, 10, 15, 20, 30, 45, 60] as const;
export const BUFFER_TIME_OPTIONS = [0, 5, 10, 15, 20, 30] as const;
export const BLOCK_CATEGORIES = [
  "Personal work",
  "Emergency",
  "Meeting",
  "Lunch break",
  "Other",
] as const;

export type BlockCategory = (typeof BLOCK_CATEGORIES)[number];
export type RecurrenceKind = "none" | "daily" | "weekly";

export type EditableSession = {
  id: string;
  name: string;
  start: number; // minutes from midnight (0..1440)
  end: number;
};

export type DayScheduleConfig = {
  dayIndex: number; // 0=Mon .. 6=Sun
  dayName: string;
  enabled: boolean;
  sessions: EditableSession[];
};

export type SlotSettings = {
  slotDurationMins: number;
  bufferMins: number;
  maxAppointmentsPerDay: number;
  advanceBookingDays: number;
  minBookingNoticeMins: number;
  sameDayBookingEnabled: boolean;
  onlineBookingEnabled: boolean;
  walkInBookingEnabled: boolean;
};

export type HolidayRecord = {
  id: string;
  title: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  isFullDay: boolean;
  startTime?: string; // HH:mm (when partial day)
  endTime?: string; // HH:mm (when partial day)
  internalReason?: string;
  publicNotice?: string;
};

export type BlockedTimeSlot = {
  id: string;
  title: string;
  category: BlockCategory;
  date: string; // YYYY-MM-DD
  start: number; // minutes from midnight
  end: number;
  recurring: RecurrenceKind;
  reason?: string;
};

export type TemporaryAvailability = {
  status: DoctorAvailabilityId;
  onlineBookingPaused: boolean;
  unavailableUntil: string | null; // HH:mm today IST
  closedTodayDate: string | null; // YYYY-MM-DD
  emergencyLeave: boolean;
  note: string;
};

export type ClinicAvailabilityConfig = {
  version: number;
  weekly: DayScheduleConfig[];
  slotSettings: SlotSettings;
  holidays: HolidayRecord[];
  blockedSlots: BlockedTimeSlot[];
  temporary: TemporaryAvailability;
  updatedAt: string;
};

const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export function minutesToHHMM(mins: number): string {
  const clamped = Math.max(0, Math.min(1439, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.slice(0, 5).split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return Math.max(0, Math.min(1440, h * 60 + m));
}

export function getKolkataTodayInfo(timestamp = Date.now()) {
  const rt = rajkotTime(timestamp);
  return {
    dateISO: new Date(rt.date).toISOString().slice(0, 10),
    minute: rt.minute,
    dayIndex: rt.day, // 0=Mon..6=Sun
  };
}

export function getDayIndexForISO(dateISO: string): number {
  const [y, m, d] = dateISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return (dt.getUTCDay() + 6) % 7;
}

export function createDefaultAvailabilityConfig(
  referenceYear = 2026,
  includeNextYearHolidays = false,
): ClinicAvailabilityConfig {
  const weekly: DayScheduleConfig[] = schedule.weekly.map((sessions, idx) => ({
    dayIndex: idx,
    dayName: DAY_NAMES[idx],
    enabled: sessions.length > 0,
    sessions: sessions.map((s, sIdx) => ({
      id: `d${idx}-s${sIdx}-${s.name.toLowerCase()}`,
      name: s.name,
      start: s.start,
      end: s.end,
    })),
  }));

  const holidays: HolidayRecord[] = [
    {
      id: "HOL-001",
      title: "New Year's Day",
      startDate: `${referenceYear}-01-01`,
      endDate: `${referenceYear}-01-01`,
      isFullDay: true,
      internalReason: "Annual holiday — optional morning check",
      publicNotice: "Special holiday timings may apply. Please call ahead.",
    },
    {
      id: "HOL-002",
      title: "Uttarayan (Makar Sankranti)",
      startDate: `${referenceYear}-01-14`,
      endDate: `${referenceYear}-01-14`,
      isFullDay: true,
      internalReason: "Gujarat festival holiday",
      publicNotice: "Clinic closed for Uttarayan festival.",
    },
    {
      id: "HOL-003",
      title: "Republic Day",
      startDate: `${referenceYear}-01-26`,
      endDate: `${referenceYear}-01-26`,
      isFullDay: true,
      internalReason: "National holiday",
      publicNotice: "Clinic closed on Republic Day.",
    },
    {
      id: "HOL-004",
      title: "Independence Day",
      startDate: `${referenceYear}-08-15`,
      endDate: `${referenceYear}-08-15`,
      isFullDay: true,
      internalReason: "National holiday",
      publicNotice: "Clinic closed on Independence Day.",
    },
    {
      id: "HOL-005",
      title: "Gandhi Jayanti",
      startDate: `${referenceYear}-10-02`,
      endDate: `${referenceYear}-10-02`,
      isFullDay: true,
      internalReason: "National holiday",
      publicNotice: "Clinic closed on Gandhi Jayanti.",
    },
    {
      id: "HOL-006",
      title: "Christmas Day",
      startDate: `${referenceYear}-12-25`,
      endDate: `${referenceYear}-12-25`,
      isFullDay: true,
      internalReason: "Festival holiday",
      publicNotice: "Clinic closed for Christmas.",
    },
  ];

  if (includeNextYearHolidays) {
    const nextY = referenceYear + 1;
    holidays.push(
      {
        id: "HOL-007",
        title: "Uttarayan (Makar Sankranti)",
        startDate: `${nextY}-01-14`,
        endDate: `${nextY}-01-14`,
        isFullDay: true,
        internalReason: "Gujarat festival holiday",
        publicNotice: "Clinic closed for Uttarayan festival.",
      },
      {
        id: "HOL-008",
        title: "Republic Day",
        startDate: `${nextY}-01-26`,
        endDate: `${nextY}-01-26`,
        isFullDay: true,
        internalReason: "National holiday",
        publicNotice: "Clinic closed on Republic Day.",
      },
    );
  }

  return {
    version: 1,
    weekly,
    slotSettings: {
      slotDurationMins: 30,
      bufferMins: 0,
      maxAppointmentsPerDay: 30,
      advanceBookingDays: 14,
      minBookingNoticeMins: 30,
      sameDayBookingEnabled: true,
      onlineBookingEnabled: true,
      walkInBookingEnabled: true,
    },
    holidays,
    blockedSlots: [],
    temporary: {
      status: "available",
      onlineBookingPaused: false,
      unavailableUntil: null,
      closedTodayDate: null,
      emergencyLeave: false,
      note: "",
    },
    updatedAt: `${referenceYear}-01-01T00:00:00.000Z`,
  };
}

const STATIC_SERVER_AVAILABILITY_CONFIG: ClinicAvailabilityConfig =
  createDefaultAvailabilityConfig(2026, true);

let memoryConfig: ClinicAvailabilityConfig | null = null;
let cachedConfigRaw: string | null | undefined;
let configChannel: BroadcastChannel | null = null;
const configListeners = new Set<() => void>();

function getConfigChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!configChannel) {
    try {
      configChannel = new BroadcastChannel(AVAILABILITY_BROADCAST_CHANNEL);
      configChannel.onmessage = () => {
        cachedConfigRaw = undefined;
        configListeners.forEach((fn) => fn());
        window.dispatchEvent(new Event(AVAILABILITY_CONFIG_EVENT));
      };
    } catch {
      return null;
    }
  }
  return configChannel;
}

function createRuntimeDefaultConfig(): ClinicAvailabilityConfig {
  const today = getKolkataTodayInfo();
  const year = Number(today.dateISO.slice(0, 4)) || 2026;
  return createDefaultAvailabilityConfig(year, today.dateISO > `${year}-01-26`);
}

export function readAvailabilityConfig(): ClinicAvailabilityConfig {
  if (typeof window === "undefined") {
    return memoryConfig ?? STATIC_SERVER_AVAILABILITY_CONFIG;
  }
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(AVAILABILITY_CONFIG_KEY);
  } catch {
    if (!memoryConfig) memoryConfig = createRuntimeDefaultConfig();
    return memoryConfig;
  }

  if (raw === cachedConfigRaw && memoryConfig) {
    return memoryConfig;
  }

  if (raw) {
    try {
      const parsed = JSON.parse(raw) as ClinicAvailabilityConfig;
      if (
        parsed &&
        Array.isArray(parsed.weekly) &&
        parsed.weekly.length === 7 &&
        parsed.slotSettings &&
        Array.isArray(parsed.holidays) &&
        Array.isArray(parsed.blockedSlots) &&
        parsed.temporary
      ) {
        cachedConfigRaw = raw;
        memoryConfig = parsed;
        return parsed;
      }
    } catch {
      // Fall through to default
    }
  }

  // Always return a stable cached reference when localStorage is empty or invalid
  // to prevent infinite re-render loops in useSyncExternalStore.
  if (memoryConfig && cachedConfigRaw === null) {
    return memoryConfig;
  }
  const defaults = createRuntimeDefaultConfig();
  memoryConfig = defaults;
  cachedConfigRaw = null;
  return defaults;
}

export function writeAvailabilityConfig(next: ClinicAvailabilityConfig): void {
  const stamped: ClinicAvailabilityConfig = {
    ...next,
    updatedAt: new Date().toISOString(),
  };
  memoryConfig = stamped;
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(stamped);
    window.localStorage.setItem(AVAILABILITY_CONFIG_KEY, serialized);
    cachedConfigRaw = serialized;
    // Keep legacy topbar doctor availability key in lockstep
    writeDoctorAvailability(stamped.temporary.status);
    window.dispatchEvent(new Event("aastha-admin-availability-change"));
  } catch {
    cachedConfigRaw = undefined;
  }
  configListeners.forEach((fn) => fn());
  window.dispatchEvent(new Event(AVAILABILITY_CONFIG_EVENT));
  try {
    getConfigChannel()?.postMessage({ at: Date.now() });
  } catch {
    // Ignore channel errors
  }
}

export function updateTemporaryAvailability(
  patch: Partial<TemporaryAvailability>,
): ClinicAvailabilityConfig {
  const current = readAvailabilityConfig();
  const next: ClinicAvailabilityConfig = {
    ...current,
    temporary: {
      ...current.temporary,
      ...patch,
    },
  };
  writeAvailabilityConfig(next);
  return next;
}

export function subscribeAvailabilityConfig(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  getConfigChannel();
  configListeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === AVAILABILITY_CONFIG_KEY ||
      event.key === AVAILABILITY_STORAGE_KEY ||
      event.key === null
    ) {
      cachedConfigRaw = undefined;
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(AVAILABILITY_CONFIG_EVENT, callback);
  return () => {
    configListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(AVAILABILITY_CONFIG_EVENT, callback);
  };
}

export function getAvailabilityConfigServerSnapshot(): ClinicAvailabilityConfig {
  return STATIC_SERVER_AVAILABILITY_CONFIG;
}

// ───────────────────── Validation & Schedule Engine ─────────────────────

export function validateDaySessions(
  sessions: EditableSession[],
): string | null {
  for (const s of sessions) {
    if (s.start < 0 || s.end > 1440 || s.start >= s.end) {
      return `Session "${s.name || "Untitled"}" must end after it starts.`;
    }
  }
  const sorted = [...sessions].sort((a, b) => a.start - b.start);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].start < sorted[i - 1].end) {
      return `Sessions "${sorted[i - 1].name}" and "${sorted[i].name}" overlap.`;
    }
  }
  return null;
}

export function validateWeeklySchedule(weekly: DayScheduleConfig[]): string | null {
  for (const day of weekly) {
    if (!day.enabled) continue;
    if (day.sessions.length === 0) {
      return `${day.dayName} is marked as a working day but has no sessions.`;
    }
    const err = validateDaySessions(day.sessions);
    if (err) return `${day.dayName}: ${err}`;
  }
  return null;
}

export function getHolidayMatchesForDate(
  dateISO: string,
  config: ClinicAvailabilityConfig,
): HolidayRecord[] {
  return config.holidays.filter(
    (h) => dateISO >= h.startDate && dateISO <= h.endDate,
  );
}

export function getBlockedRangesForDate(
  dateISO: string,
  config: ClinicAvailabilityConfig,
): BlockedTimeSlot[] {
  const targetDayIdx = getDayIndexForISO(dateISO);
  return config.blockedSlots.filter((b) => {
    if (b.recurring === "daily") return dateISO >= b.date;
    if (b.recurring === "weekly") {
      return dateISO >= b.date && getDayIndexForISO(b.date) === targetDayIdx;
    }
    return b.date === dateISO;
  });
}

function subtractRangeFromSessions(
  sessions: Session[],
  cutStart: number,
  cutEnd: number,
): Session[] {
  const out: Session[] = [];
  for (const s of sessions) {
    if (cutEnd <= s.start || cutStart >= s.end) {
      out.push(s);
    } else {
      if (s.start < cutStart) {
        out.push({ ...s, end: cutStart });
      }
      if (cutEnd < s.end) {
        out.push({ ...s, start: cutEnd });
      }
    }
  }
  return out;
}

export function getEffectiveSessionsForDate(
  dateISO: string,
  config = readAvailabilityConfig(),
): Session[] {
  if (config.temporary.emergencyLeave) return [];
  if (config.temporary.closedTodayDate === dateISO) return [];

  const holidays = getHolidayMatchesForDate(dateISO, config);
  if (holidays.some((h) => h.isFullDay)) return [];

  const dayIdx = getDayIndexForISO(dateISO);
  const dayCfg = config.weekly[dayIdx];
  if (!dayCfg || !dayCfg.enabled) return [];

  let sessions: Session[] = dayCfg.sessions
    .map((s) => ({
      name: (s.name.toLowerCase().includes("evening")
        ? "Evening"
        : "Morning") as Session["name"],
      start: s.start,
      end: s.end,
    }))
    .sort((a, b) => a.start - b.start);

  for (const h of holidays) {
    if (!h.isFullDay && h.startTime && h.endTime) {
      sessions = subtractRangeFromSessions(
        sessions,
        hhmmToMinutes(h.startTime),
        hhmmToMinutes(h.endTime),
      );
    }
  }
  return sessions;
}

export function getOnlineBookingGate(
  config = readAvailabilityConfig(),
  kolkataNow = getKolkataTodayInfo(),
): { allowed: boolean; notice?: string } {
  if (config.temporary.emergencyLeave) {
    return {
      allowed: false,
      notice:
        config.temporary.note ||
        "Doctor is on emergency leave. Online booking is temporarily unavailable.",
    };
  }
  if (config.temporary.closedTodayDate === kolkataNow.dateISO) {
    return {
      allowed: false,
      notice:
        config.temporary.note ||
        "Clinic is closed for the remainder of today. Please pick an upcoming date or call the clinic.",
    };
  }
  if (!config.slotSettings.onlineBookingEnabled || config.temporary.onlineBookingPaused) {
    return {
      allowed: false,
      notice:
        config.temporary.note ||
        "Online appointment requests are temporarily paused. Please contact the clinic desk.",
    };
  }
  return { allowed: true };
}

export type PreviewSlotState =
  | "available"
  | "booked"
  | "pending"
  | "blocked"
  | "holiday"
  | "past";

export type DailyPreviewSlot = {
  time: string; // HH:mm
  label: string; // 9:00 AM
  sessionName: string;
  startMin: number;
  endMin: number;
  state: PreviewSlotState;
  detail?: string;
};

export type DailySchedulePreview = {
  dateISO: string;
  slots: DailyPreviewSlot[];
  counts: {
    total: number;
    available: number;
    booked: number;
    pending: number;
    blocked: number;
    holiday: number;
    past: number;
  };
  nextAvailableSlot: DailyPreviewSlot | null;
  hoursSummary: string;
  activeHolidays: HolidayRecord[];
};

export function generateDailySchedulePreview(
  dateISO: string,
  appointments: Appointment[],
  config = readAvailabilityConfig(),
  kolkataNow = getKolkataTodayInfo(),
): DailySchedulePreview {
  const activeHolidays = getHolidayMatchesForDate(dateISO, config);
  const fullDayHoliday = activeHolidays.find((h) => h.isFullDay);
  const blocks = getBlockedRangesForDate(dateISO, config);
  const dayIdx = getDayIndexForISO(dateISO);
  const dayCfg = config.weekly[dayIdx];
  const duration = Math.max(5, config.slotSettings.slotDurationMins || 30);
  const step = duration + Math.max(0, config.slotSettings.bufferMins || 0);

  const apptByTime = new Map<string, Appointment>();
  let activeCountToday = 0;
  for (const a of appointments) {
    if (a.date !== dateISO) continue;
    if (a.status === "Cancelled" || a.status === "No Show") continue;
    apptByTime.set(a.time.slice(0, 5), a);
    activeCountToday += 1;
  }

  const dailyCapReached =
    config.slotSettings.maxAppointmentsPerDay > 0 &&
    activeCountToday >= config.slotSettings.maxAppointmentsPerDay;

  const isToday = dateISO === kolkataNow.dateISO;
  const isPastDate = dateISO < kolkataNow.dateISO;
  const unavailableUntilMin =
    isToday && config.temporary.unavailableUntil
      ? hhmmToMinutes(config.temporary.unavailableUntil)
      : null;

  const slots: DailyPreviewSlot[] = [];

  if (dayCfg && dayCfg.enabled) {
    const orderedSessions = [...dayCfg.sessions].sort((a, b) => a.start - b.start);
    for (const session of orderedSessions) {
      for (let m = session.start; m + duration <= session.end; m += step) {
        const time = minutesToHHMM(m);
        const endM = m + duration;
        const appt = apptByTime.get(time);
        const matchingBlock = blocks.find((b) => m < b.end && b.start < endM);
        const partialHoliday = activeHolidays.find(
          (h) =>
            !h.isFullDay &&
            h.startTime &&
            h.endTime &&
            m < hhmmToMinutes(h.endTime) &&
            hhmmToMinutes(h.startTime) < endM,
        );

        let state: PreviewSlotState = "available";
        let detail: string | undefined;

        if (appt) {
          if (appt.status === "Requested" || appt.status === "Scheduled") {
            state = "pending";
            detail = `${appt.patientName} (${appt.id} — Pending)`;
          } else {
            state = "booked";
            detail = `${appt.patientName} (${appt.id})`;
          }
        } else if (fullDayHoliday || config.temporary.emergencyLeave) {
          state = "holiday";
          detail = fullDayHoliday?.title ?? "Emergency Leave";
        } else if (partialHoliday) {
          state = "holiday";
          detail = partialHoliday.title;
        } else if (
          matchingBlock ||
          config.temporary.closedTodayDate === dateISO ||
          (unavailableUntilMin !== null && m < unavailableUntilMin)
        ) {
          state = "blocked";
          detail =
            matchingBlock?.title ??
            (config.temporary.closedTodayDate === dateISO
              ? "Closed for today"
              : `Unavailable until ${timeLabel(unavailableUntilMin ?? 0)}`);
        } else if (
          isPastDate ||
          (isToday &&
            (!config.slotSettings.sameDayBookingEnabled ||
              m < kolkataNow.minute + Math.max(0, config.slotSettings.minBookingNoticeMins)))
        ) {
          state = "past";
          detail =
            isToday && !config.slotSettings.sameDayBookingEnabled
              ? "Same-day booking disabled"
              : "Past / within notice window";
        } else if (dailyCapReached) {
          state = "blocked";
          detail = "Daily appointment limit reached";
        }

        slots.push({
          time,
          label: timeLabel(m),
          sessionName: session.name,
          startMin: m,
          endMin: endM,
          state,
          detail,
        });
      }
    }
  }

  const counts = {
    total: slots.length,
    available: slots.filter((s) => s.state === "available").length,
    booked: slots.filter((s) => s.state === "booked").length,
    pending: slots.filter((s) => s.state === "pending").length,
    blocked: slots.filter((s) => s.state === "blocked").length,
    holiday: slots.filter((s) => s.state === "holiday").length,
    past: slots.filter((s) => s.state === "past").length,
  };

  const nextAvailableSlot = slots.find((s) => s.state === "available") ?? null;

  const hoursSummary = fullDayHoliday
    ? `Closed — ${fullDayHoliday.title}`
    : config.temporary.emergencyLeave
      ? "Closed — Emergency Leave"
      : config.temporary.closedTodayDate === dateISO
        ? "Closed for today"
        : dayCfg?.enabled && dayCfg.sessions.length > 0
          ? dayCfg.sessions
              .map((s) => `${s.name}: ${timeLabel(s.start)} – ${timeLabel(s.end)}`)
              .join(" · ")
          : "Clinic closed";

  return {
    dateISO,
    slots,
    counts,
    nextAvailableSlot,
    hoursSummary,
    activeHolidays,
  };
}

export type ScheduleConflict = {
  appointment: Appointment;
  reason: string;
};

/**
 * Finds all active upcoming appointments affected by proposed schedule,
 * holiday, or blocked-slot changes. Never cancels or deletes appointments.
 */
export function findScheduleConflicts(
  draftConfig: ClinicAvailabilityConfig,
  appointments: Appointment[],
  todayISO = getKolkataTodayInfo().dateISO,
): ScheduleConflict[] {
  const conflicts: ScheduleConflict[] = [];
  const countByDate = new Map<string, number>();

  for (const appt of appointments) {
    if (appt.date < todayISO) continue;
    if (
      appt.status === "Cancelled" ||
      appt.status === "No Show" ||
      appt.status === "Completed"
    ) {
      continue;
    }

    const startMin = hhmmToMinutes(appt.time);
    const endMin = startMin + Math.max(15, appt.durationMins || 30);

    const holidays = getHolidayMatchesForDate(appt.date, draftConfig);
    const fullHoliday = holidays.find((h) => h.isFullDay);
    if (fullHoliday) {
      conflicts.push({
        appointment: appt,
        reason: `Holiday: ${fullHoliday.title} (full day closed)`,
      });
      continue;
    }

    const partialHoliday = holidays.find(
      (h) =>
        !h.isFullDay &&
        h.startTime &&
        h.endTime &&
        startMin < hhmmToMinutes(h.endTime) &&
        hhmmToMinutes(h.startTime) < endMin,
    );
    if (partialHoliday) {
      conflicts.push({
        appointment: appt,
        reason: `Partial leave: ${partialHoliday.title} (${partialHoliday.startTime}–${partialHoliday.endTime})`,
      });
      continue;
    }

    const dayIdx = getDayIndexForISO(appt.date);
    const dayCfg = draftConfig.weekly[dayIdx];
    if (!dayCfg || !dayCfg.enabled) {
      conflicts.push({
        appointment: appt,
        reason: `${dayCfg?.dayName ?? "Selected day"} is marked closed`,
      });
      continue;
    }

    const fitsSession = dayCfg.sessions.some(
      (s) => startMin >= s.start && startMin < s.end,
    );
    if (!fitsSession) {
      conflicts.push({
        appointment: appt,
        reason: `${timeLabel(startMin)} is outside new working hours on ${dayCfg.dayName}`,
      });
      continue;
    }

    const block = getBlockedRangesForDate(appt.date, draftConfig).find(
      (b) => startMin < b.end && b.start < endMin,
    );
    if (block) {
      conflicts.push({
        appointment: appt,
        reason: `Blocked slot: ${block.title} (${block.category})`,
      });
      continue;
    }

    const nextCount = (countByDate.get(appt.date) ?? 0) + 1;
    countByDate.set(appt.date, nextCount);
    if (
      draftConfig.slotSettings.maxAppointmentsPerDay > 0 &&
      nextCount > draftConfig.slotSettings.maxAppointmentsPerDay
    ) {
      conflicts.push({
        appointment: appt,
        reason: `Exceeds daily limit of ${draftConfig.slotSettings.maxAppointmentsPerDay} appointments`,
      });
    }
  }

  return conflicts.sort((a, b) =>
    `${a.appointment.date} ${a.appointment.time}`.localeCompare(
      `${b.appointment.date} ${b.appointment.time}`,
    ),
  );
}
