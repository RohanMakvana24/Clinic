export const CLINIC_TIMEZONE = "Asia/Kolkata";
export const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export type Session = {
  name: "Morning" | "Evening";
  start: number;
  end: number;
};
export type Schedule = {
  scheduleVerified: boolean;
  weekly: readonly (readonly Session[])[];
  // ISO date in Rajkot. An empty list closes the day. Otherwise replace that day's hours.
  exceptions: Readonly<Record<string, readonly Session[]>>;
};
const morning: Session = { name: "Morning", start: 540, end: 810 };
const evening: Session = { name: "Evening", start: 1020, end: 1290 };
const weekday = [morning, evening];
export const schedule: Schedule = {
  scheduleVerified: false,
  weekly: [weekday, weekday, weekday, weekday, weekday, weekday, [morning]],
  exceptions: {},
};

const formatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: CLINIC_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
export function rajkotTime(timestamp: number) {
  const parts = formatter.formatToParts(timestamp);
  const read = (name: string) =>
    Number(parts.find((p) => p.type === name)!.value);
  // UTC is used only as a timezone-neutral calendar for date arithmetic.
  const date = Date.UTC(read("year"), read("month") - 1, read("day"));
  return {
    date,
    day: (new Date(date).getUTCDay() + 6) % 7,
    minute: read("hour") * 60 + read("minute"),
  };
}
export type LocalTime = ReturnType<typeof rajkotTime>;
export function timeLabel(minutes: number) {
  const hour = Math.floor(minutes / 60) % 24;
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}
export function sessionLabel(s: Session) {
  return timeLabel(s.start) + " – " + timeLabel(s.end);
}
export function daySchedule(now: LocalTime, offset: number, config = schedule) {
  const date = new Date(now.date + offset * 86400000)
    .toISOString()
    .slice(0, 10);
  const day = (now.day + offset) % 7;
  return { day, date, sessions: config.exceptions[date] ?? config.weekly[day] };
}
export function availability(now: LocalTime, config = schedule) {
  if (!config.scheduleVerified)
    return {
      title: "Indicative Clinic Timings",
      message: "Demo hours · Please confirm with the clinic before visiting.",
      active: null,
    };
  const today = daySchedule(now, 0, config).sessions;
  const active = today.find((s) => s.start <= now.minute && now.minute < s.end);
  if (active)
    return {
      title: "Clinic Open",
      message: `${active.name} consultation until ${timeLabel(active.end)}`,
      active,
    };
  const later = today.find((s) => s.start > now.minute);
  if (later && today.some((s) => s.end <= now.minute))
    return {
      title: "Between Consultations",
      message: "Next session at " + timeLabel(later.start),
      active: null,
    };
  // A full week after all date overrides always includes any recurring opening.
  for (let i = 0; i <= 7 + Object.keys(config.exceptions).length * 7; i++) {
    const next = daySchedule(now, i, config);
    const first = next.sessions.find((s) => i > 0 || s.start > now.minute);
    if (first) {
      const when =
        i === 0
          ? "today"
          : i === 1
            ? "tomorrow"
            : days[next.day] + " " + next.date.slice(5);
      return {
        title: "Clinic Closed",
        message: `Opens ${when} at ${timeLabel(first.start)}`,
        active: null,
      };
    }
  }
  return {
    title: "Clinic Closed",
    message: "Confirm the next session with the clinic.",
    active: null,
  };
}

export const turn = Math.PI * 2;
export function angles(minute: number, timestamp: number) {
  const seconds = (timestamp % 60000) / 1000;
  const minutes = minute + seconds / 60;
  return {
    hour: (turn * (minutes % 720)) / 720,
    minute: (turn * (minutes % 60)) / 60,
    second: (turn * seconds) / 60,
  };
}
export function arc(s: Session) {
  return {
    start: (turn * (s.start % 720)) / 720,
    length: (turn * (s.end - s.start)) / 720,
  };
}
