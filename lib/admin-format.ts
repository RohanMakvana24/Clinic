const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const shortDateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
});

export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return showDecimals
    ? inrDecimalFormatter.format(safe)
    : inrFormatter.format(safe);
}

export function formatId(
  prefix:
    | "AC"
    | "APT"
    | "CASE"
    | "RX"
    | "INV"
    | "PAY"
    | "MED"
    | "SUP"
    | "EXP"
    | "FU"
    | "STF"
    | "NOTIF"
    | "LOG"
    | "Q"
    | "VIT"
    | "DOC"
    | "NOTE",
  sequence: number,
  digits = 5,
): string {
  return `${prefix}-${String(Math.max(1, Math.floor(sequence))).padStart(digits, "0")}`;
}

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysISO(base: Date, offsetDays: number): string {
  const next = new Date(base);
  next.setHours(12, 0, 0, 0);
  next.setDate(next.getDate() + offsetDays);
  return toISODate(next);
}

export function parseISODate(value: string): Date | null {
  if (!value) return null;
  const datePart = value.length === 10 ? `${value}T12:00:00` : value;
  const parsed = new Date(datePart);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDate(value: string): string {
  const parsed = parseISODate(value);
  return parsed ? dateFormatter.format(parsed) : value;
}

export function formatShortDate(value: string): string {
  const parsed = parseISODate(value);
  return parsed ? shortDateFormatter.format(parsed) : value;
}

export function formatRelativeDate(value: string, referenceDate = new Date()): string {
  const parsed = parseISODate(value);
  if (!parsed) return value;
  const todayStr = toISODate(referenceDate);
  const tomorrowStr = addDaysISO(referenceDate, 1);
  const yesterdayStr = addDaysISO(referenceDate, -1);
  const valueDateStr = value.slice(0, 10);

  if (valueDateStr === todayStr) return "Today";
  if (valueDateStr === tomorrowStr) return "Tomorrow";
  if (valueDateStr === yesterdayStr) return "Yesterday";
  return dateFormatter.format(parsed);
}

export function formatRelativeTime(isoTimestamp: string, now = Date.now()): string {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return isoTimestamp;
  const diffSeconds = Math.floor((now - parsed.getTime()) / 1000);
  if (diffSeconds < 60) return "Just now";
  const diffMins = Math.floor(diffSeconds / 60);
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return dateFormatter.format(parsed);
}

export function formatTime(time24: string): string {
  const [hStr, mStr] = time24.split(":");
  const hours = Number(hStr);
  const mins = Number(mStr);
  if (Number.isNaN(hours) || Number.isNaN(mins)) return time24;
  const period = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${displayHour}:${String(mins).padStart(2, "0")} ${period}`;
}

export function getInitials(name: string): string {
  const parts = name
    .replace(/^(Dr\.|Mr\.|Mrs\.|Ms\.)\s+/i, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "AC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export type StatusTone = {
  bg: string;
  text: string;
  border: string;
  dot: string;
};

const TONES: Record<"emerald" | "blue" | "amber" | "red" | "slate", StatusTone> = {
  emerald: {
    bg: "#edf6f2",
    text: "#046c4b",
    border: "#cce4d9",
    dot: "#046c4b",
  },
  blue: {
    bg: "#eff6ff",
    text: "#1d4ed8",
    border: "#bfdbfe",
    dot: "#2563eb",
  },
  amber: {
    bg: "#fff8eb",
    text: "#b45309",
    border: "#fde68a",
    dot: "#d97706",
  },
  red: {
    bg: "#fef2f2",
    text: "#b42318",
    border: "#fecdca",
    dot: "#dc2626",
  },
  slate: {
    bg: "#f3f5f6",
    text: "#475458",
    border: "#dde3e6",
    dot: "#6c797c",
  },
};

export function getStatusTone(status: string): StatusTone {
  const key = status.trim().toLowerCase();
  if (
    [
      "active",
      "paid",
      "completed",
      "confirmed",
      "success",
      "in stock",
      "dispensed",
      "available",
      "reviewed",
      "finalized",
      "successful",
      "balanced",
    ].includes(key)
  ) {
    return TONES.emerald;
  }
  if (
    [
      "checked in",
      "scheduled",
      "upcoming",
      "under treatment",
      "open",
      "called",
      "received",
      "amended",
      "revised",
      "appointment booked",
      "rescheduled",
      "issued",
      "adjusted",
      "closed",
    ].includes(key)
  ) {
    return TONES.blue;
  }
  if (
    [
      "partial",
      "partially paid",
      "partially refunded",
      "unpaid",
      "pending",
      "requested",
      "waiting",
      "due today",
      "tomorrow",
      "in consultation",
      "in progress",
      "low stock",
      "on leave",
      "on break",
      "draft",
      "reopened",
      "cash excess",
    ].includes(key)
  ) {
    return TONES.amber;
  }
  if (
    [
      "overdue",
      "cancelled",
      "no show",
      "out of stock",
      "refunded",
      "unavailable",
      "skipped",
      "missed",
      "failed",
      "cash short",
    ].includes(key)
  ) {
    return TONES.red;
  }
  return TONES.slate;
}

export function maskIndianPhone(seed: number): string {
  const prefix = ["98", "99", "97", "96", "94"][seed % 5];
  const lastThree = String(100 + ((seed * 73) % 899)).padStart(3, "0");
  return `+91 ${prefix}••• ••${lastThree}`;
}
