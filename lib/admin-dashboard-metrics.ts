import { addDaysISO, toISODate } from "./admin-format";
import type { ClinicStoreState } from "./admin-types";

export type DateRangeKey =
  | "today"
  | "yesterday"
  | "7d"
  | "this_month"
  | "last_month"
  | "custom";

export const DATE_RANGE_OPTIONS: ReadonlyArray<{
  key: DateRangeKey;
  label: string;
  shortLabel: string;
}> = [
  { key: "today", label: "Today", shortLabel: "Today" },
  { key: "yesterday", label: "Yesterday", shortLabel: "Yesterday" },
  { key: "7d", label: "Last 7 Days", shortLabel: "7 Days" },
  { key: "this_month", label: "This Month", shortLabel: "This Month" },
  { key: "last_month", label: "Last Month", shortLabel: "Last Month" },
  { key: "custom", label: "Custom Range", shortLabel: "Custom" },
];

export type ResolvedDateRange = {
  startISO: string;
  endISO: string;
  prevStartISO: string;
  prevEndISO: string;
  days: number;
  label: string;
  shortLabel: string;
  unitLabel: string;
};

function diffDaysInclusive(startISO: string, endISO: string): number {
  const s = new Date(`${startISO}T12:00:00`).getTime();
  const e = new Date(`${endISO}T12:00:00`).getTime();
  return Math.max(1, Math.round((e - s) / 86400000) + 1);
}

export function resolveDateRange(
  range: DateRangeKey,
  customStart?: string,
  customEnd?: string,
  now = new Date(),
): ResolvedDateRange {
  const todayISO = toISODate(now);

  if (range === "yesterday") {
    const y = addDaysISO(now, -1);
    const prev = addDaysISO(now, -2);
    return {
      startISO: y,
      endISO: y,
      prevStartISO: prev,
      prevEndISO: prev,
      days: 1,
      label: "Yesterday",
      shortLabel: "Yesterday",
      unitLabel: "day before",
    };
  }

  if (range === "7d") {
    return {
      startISO: addDaysISO(now, -6),
      endISO: todayISO,
      prevStartISO: addDaysISO(now, -13),
      prevEndISO: addDaysISO(now, -7),
      days: 7,
      label: "Last 7 Days",
      shortLabel: "7-Day",
      unitLabel: "prev 7d",
    };
  }

  if (range === "this_month") {
    const first = new Date(now.getFullYear(), now.getMonth(), 1, 12);
    const startISO = toISODate(first);
    const days = diffDaysInclusive(startISO, todayISO);
    const prevMonthFirst = new Date(now.getFullYear(), now.getMonth() - 1, 1, 12);
    const prevMonthEnd = new Date(
      now.getFullYear(),
      now.getMonth() - 1,
      Math.min(
        now.getDate(),
        new Date(now.getFullYear(), now.getMonth(), 0).getDate(),
      ),
      12,
    );
    return {
      startISO,
      endISO: todayISO,
      prevStartISO: toISODate(prevMonthFirst),
      prevEndISO: toISODate(prevMonthEnd),
      days,
      label: "This Month",
      shortLabel: "Month",
      unitLabel: "last month",
    };
  }

  if (range === "last_month") {
    const first = new Date(now.getFullYear(), now.getMonth() - 1, 1, 12);
    const last = new Date(now.getFullYear(), now.getMonth(), 0, 12);
    const prevFirst = new Date(now.getFullYear(), now.getMonth() - 2, 1, 12);
    const prevLast = new Date(now.getFullYear(), now.getMonth() - 1, 0, 12);
    const startISO = toISODate(first);
    const endISO = toISODate(last);
    return {
      startISO,
      endISO,
      prevStartISO: toISODate(prevFirst),
      prevEndISO: toISODate(prevLast),
      days: diffDaysInclusive(startISO, endISO),
      label: "Last Month",
      shortLabel: "Last Mo.",
      unitLabel: "month prior",
    };
  }

  if (range === "custom" && customStart && customEnd) {
    const startISO = customStart <= customEnd ? customStart : customEnd;
    const endISO = customStart <= customEnd ? customEnd : customStart;
    const days = diffDaysInclusive(startISO, endISO);
    const startDate = new Date(`${startISO}T12:00:00`);
    const prevEndDate = new Date(startDate.getTime() - 86400000);
    const prevStartDate = new Date(prevEndDate.getTime() - (days - 1) * 86400000);
    return {
      startISO,
      endISO,
      prevStartISO: toISODate(prevStartDate),
      prevEndISO: toISODate(prevEndDate),
      days,
      label: `${startISO} to ${endISO}`,
      shortLabel: `${days}d`,
      unitLabel: `prev ${days}d`,
    };
  }

  // default: today
  const yesterdayISO = addDaysISO(now, -1);
  return {
    startISO: todayISO,
    endISO: todayISO,
    prevStartISO: yesterdayISO,
    prevEndISO: yesterdayISO,
    days: 1,
    label: "Today",
    shortLabel: "Today's",
    unitLabel: "yesterday",
  };
}

export function getISTGreeting(date = new Date()): string {
  const hourStr = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    hour12: false,
  }).format(date);
  const hour = Number(hourStr);
  if (Number.isFinite(hour)) {
    if (hour < 12) return "Good morning, Dr. Vijay";
    if (hour < 17) return "Good afternoon, Dr. Vijay";
    return "Good evening, Dr. Vijay";
  }
  return "Good morning, Dr. Vijay";
}

export function getISTFormattedDate(date = new Date()): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function inWindow(dateISO: string, startISO: string, endISO: string): boolean {
  const day = dateISO.slice(0, 10);
  return day >= startISO && day <= endISO;
}

function formatCountDelta(current: number, previous: number, unitLabel: string): {
  label: string;
  tone: "positive" | "negative" | "neutral";
} {
  const diff = current - previous;
  if (diff === 0) return { label: `Same as ${unitLabel}`, tone: "neutral" };
  return {
    label: `${diff > 0 ? "+" : ""}${diff} vs ${unitLabel}`,
    tone: diff > 0 ? "positive" : "negative",
  };
}

function buildDailySeries(
  dates: string[],
  endISO: string,
  daysCount: number,
  values?: number[],
): number[] {
  const endDate = new Date(`${endISO}T12:00:00`);
  const buckets = new Map<string, number>();
  for (let i = daysCount - 1; i >= 0; i--) {
    buckets.set(addDaysISO(endDate, -i), 0);
  }
  dates.forEach((iso, idx) => {
    const key = iso.slice(0, 10);
    if (buckets.has(key)) {
      buckets.set(key, (buckets.get(key) ?? 0) + (values ? values[idx] : 1));
    }
  });
  return Array.from(buckets.values());
}

export type DashboardMetrics = {
  rangeLabel: string;
  resolved: ResolvedDateRange;
  appointments: {
    value: number;
    delta: { label: string; tone: "positive" | "negative" | "neutral" };
    sparkline: number[];
  };
  waitingPatients: {
    value: number;
    inConsultation: number;
  };
  completedConsultations: {
    value: number;
    delta: { label: string; tone: "positive" | "negative" | "neutral" };
    sparkline: number[];
  };
  collection: {
    value: number;
    count: number;
    delta: { label: string; tone: "positive" | "negative" | "neutral" } | null;
    sparkline: number[];
  };
  totalPatients: {
    value: number;
    active: number;
  };
  newPatients: {
    value: number;
    delta: { label: string; tone: "positive" | "negative" | "neutral" };
    sparkline: number[];
  };
  pendingPayments: {
    amount: number;
    invoiceCount: number;
  };
  followUpsToday: {
    dueToday: number;
    overdue: number;
  };
};

export function computeDashboardMetrics(
  state: ClinicStoreState,
  range: DateRangeKey,
  options?: { customStart?: string; customEnd?: string; now?: Date },
): DashboardMetrics {
  const resolved = resolveDateRange(
    range,
    options?.customStart,
    options?.customEnd,
    options?.now,
  );
  const { startISO, endISO, prevStartISO, prevEndISO, unitLabel, shortLabel, days } =
    resolved;

  // Appointments in current & previous window (excluding Cancelled)
  const validAppts = state.appointments.filter((a) => a.status !== "Cancelled");
  const curAppts = validAppts.filter((a) => inWindow(a.date, startISO, endISO));
  const prevAppts = validAppts.filter((a) => inWindow(a.date, prevStartISO, prevEndISO));

  // Completed consultations
  const completedAppts = state.appointments.filter((a) => a.status === "Completed");
  const curCompleted = completedAppts.filter((a) => inWindow(a.date, startISO, endISO));
  const prevCompleted = completedAppts.filter((a) => inWindow(a.date, prevStartISO, prevEndISO));

  // Payments / collection (only Success payments; exclude unpaid/refunded)
  const successPayments = state.payments.filter((p) => p.status === "Success");
  const curPayments = successPayments.filter((p) => inWindow(p.date, startISO, endISO));
  const prevPayments = successPayments.filter((p) => inWindow(p.date, prevStartISO, prevEndISO));
  const curCollected = curPayments.reduce((sum, p) => sum + p.amount, 0);
  const prevCollected = prevPayments.reduce((sum, p) => sum + p.amount, 0);

  // New patients
  const curNewPatients = state.patients.filter((p) => inWindow(p.createdAt, startISO, endISO));
  const prevNewPatients = state.patients.filter((p) => inWindow(p.createdAt, prevStartISO, prevEndISO));

  // Queue counts (always live operational — independent of historical filters)
  const waitingCount = state.queueTokens.filter((q) => q.status === "Waiting").length;
  const inConsultationCount = state.queueTokens.filter(
    (q) => q.status === "In Consultation",
  ).length;

  // Pending invoices (always current receivable)
  const unpaidInvoices = state.invoices.filter((inv) => inv.balanceDue > 0);
  const pendingAmount = unpaidInvoices.reduce((sum, inv) => sum + inv.balanceDue, 0);

  // Follow-ups (always operational today/overdue)
  const dueTodayCount = state.followUps.filter((f) => f.status === "Due Today").length;
  const overdueCount = state.followUps.filter((f) => f.status === "Overdue").length;

  const sparkDays = days > 10 ? Math.min(14, days) : 7;

  return {
    rangeLabel: shortLabel,
    resolved,
    appointments: {
      value: curAppts.length,
      delta: formatCountDelta(curAppts.length, prevAppts.length, unitLabel),
      sparkline: buildDailySeries(
        validAppts.map((a) => a.date),
        endISO,
        sparkDays,
      ),
    },
    waitingPatients: {
      value: waitingCount,
      inConsultation: inConsultationCount,
    },
    completedConsultations: {
      value: curCompleted.length,
      delta: formatCountDelta(curCompleted.length, prevCompleted.length, unitLabel),
      sparkline: buildDailySeries(
        completedAppts.map((a) => a.date),
        endISO,
        sparkDays,
      ),
    },
    collection: {
      value: curCollected,
      count: curPayments.length,
      delta:
        prevCollected === 0 && curCollected === 0
          ? null
          : {
              label:
                curCollected === prevCollected
                  ? `Same as ${unitLabel}`
                  : `${curCollected > prevCollected ? "+" : "-"}₹${Math.abs(curCollected - prevCollected).toLocaleString("en-IN")} vs ${unitLabel}`,
              tone:
                curCollected > prevCollected
                  ? "positive"
                  : curCollected < prevCollected
                    ? "negative"
                    : "neutral",
            },
      sparkline: buildDailySeries(
        successPayments.map((p) => p.date),
        endISO,
        sparkDays,
        successPayments.map((p) => p.amount),
      ),
    },
    totalPatients: {
      value: state.patients.length,
      active: state.patients.filter((p) => p.status === "Active").length,
    },
    newPatients: {
      value: curNewPatients.length,
      delta: formatCountDelta(curNewPatients.length, prevNewPatients.length, unitLabel),
      sparkline: buildDailySeries(
        state.patients.map((p) => p.createdAt),
        endISO,
        sparkDays,
      ),
    },
    pendingPayments: {
      amount: pendingAmount,
      invoiceCount: unpaidInvoices.length,
    },
    followUpsToday: {
      dueToday: dueTodayCount,
      overdue: overdueCount,
    },
  };
}
