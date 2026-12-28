import { addDaysISO, toISODate } from "./admin-format";
import type { ClinicStoreState, PaymentMethod } from "./admin-types";

export type RevenuePeriod = "daily" | "weekly" | "monthly" | "yearly";
export type PatientGrowthPeriod = "7d" | "30d" | "6m" | "12m";

export type RevenueBucket = {
  label: string;
  current: number;
  previous: number;
  refunded: number;
};

export type RevenueAnalytics = {
  buckets: RevenueBucket[];
  totalCollection: number;
  previousTotal: number;
  totalRefunded: number;
  growthPercent: number | null;
};

export type AppointmentDonutSlice = {
  key: string;
  label: string;
  count: number;
  percent: number;
  color: string;
};

export type PatientGrowthBucket = {
  label: string;
  newPatients: number;
  returningPatients: number;
};

export type PaymentBreakdownItem = {
  id: "cash" | "upi" | "card" | "online";
  label: string;
  amount: number;
  count: number;
  percent: number;
  color: string;
};

export type PaymentBreakdownAnalytics = {
  items: PaymentBreakdownItem[];
  totalCollected: number;
  totalRefunded: number;
  outstandingBalance: number;
};

const monthShortFmt = new Intl.DateTimeFormat("en-IN", { month: "short" });
const monthYearFmt = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "2-digit",
});
const dayShortFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
});

export function formatINRAxis(value: number): string {
  if (value === 0) return "₹0";
  const abs = Math.abs(value);
  if (abs >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `₹${(value / 1000).toFixed(abs % 1000 === 0 ? 0 : 1)}k`;
  return `₹${value}`;
}

function sumRange(
  state: ClinicStoreState,
  startISO: string,
  endISO: string,
): { collected: number; refunded: number } {
  let collected = 0;
  let refunded = 0;
  for (const p of state.payments) {
    const day = p.date.slice(0, 10);
    if (day < startISO || day > endISO) continue;
    if (p.status === "Success") collected += p.amount;
    else if (p.status === "Refunded") refunded += p.amount;
  }
  return { collected, refunded };
}

function monthBounds(base: Date, monthsOffset: number): {
  start: string;
  end: string;
  label: string;
  fullLabel: string;
} {
  const first = new Date(base.getFullYear(), base.getMonth() + monthsOffset, 1, 12);
  const last = new Date(base.getFullYear(), base.getMonth() + monthsOffset + 1, 0, 12);
  return {
    start: toISODate(first),
    end: toISODate(last),
    label: monthShortFmt.format(first),
    fullLabel: monthYearFmt.format(first),
  };
}

export function computeRevenueAnalytics(
  state: ClinicStoreState,
  period: RevenuePeriod,
  now = new Date(),
): RevenueAnalytics {
  const buckets: RevenueBucket[] = [];

  if (period === "daily") {
    for (let i = 13; i >= 0; i--) {
      const dateStr = addDaysISO(now, -i);
      const prevStr = addDaysISO(now, -(i + 14));
      const cur = sumRange(state, dateStr, dateStr);
      const prev = sumRange(state, prevStr, prevStr);
      buckets.push({
        label: dayShortFmt.format(new Date(`${dateStr}T12:00:00`)),
        current: cur.collected,
        previous: prev.collected,
        refunded: cur.refunded,
      });
    }
  } else if (period === "weekly") {
    for (let w = 7; w >= 0; w--) {
      const endISO = addDaysISO(now, -w * 7);
      const startISO = addDaysISO(now, -(w * 7 + 6));
      const prevEndISO = addDaysISO(now, -(w * 7 + 56));
      const prevStartISO = addDaysISO(now, -(w * 7 + 62));
      const cur = sumRange(state, startISO, endISO);
      const prev = sumRange(state, prevStartISO, prevEndISO);
      buckets.push({
        label: dayShortFmt.format(new Date(`${startISO}T12:00:00`)),
        current: cur.collected,
        previous: prev.collected,
        refunded: cur.refunded,
      });
    }
  } else if (period === "monthly") {
    for (let m = 5; m >= 0; m--) {
      const curBounds = monthBounds(now, -m);
      const prevBounds = monthBounds(now, -(m + 6));
      const cur = sumRange(state, curBounds.start, curBounds.end);
      const prev = sumRange(state, prevBounds.start, prevBounds.end);
      buckets.push({
        label: curBounds.label,
        current: cur.collected,
        previous: prev.collected,
        refunded: cur.refunded,
      });
    }
  } else {
    // Yearly: 12 monthly buckets vs prior 12 months
    for (let m = 11; m >= 0; m--) {
      const curBounds = monthBounds(now, -m);
      const prevBounds = monthBounds(now, -(m + 12));
      const cur = sumRange(state, curBounds.start, curBounds.end);
      const prev = sumRange(state, prevBounds.start, prevBounds.end);
      buckets.push({
        label: curBounds.fullLabel,
        current: cur.collected,
        previous: prev.collected,
        refunded: cur.refunded,
      });
    }
  }

  const totalCollection = buckets.reduce((sum, b) => sum + b.current, 0);
  const previousTotal = buckets.reduce((sum, b) => sum + b.previous, 0);
  const totalRefunded = buckets.reduce((sum, b) => sum + b.refunded, 0);
  const growthPercent =
    previousTotal > 0
      ? Number((((totalCollection - previousTotal) / previousTotal) * 100).toFixed(1))
      : null;

  return {
    buckets,
    totalCollection,
    previousTotal,
    totalRefunded,
    growthPercent,
  };
}

export function computeAppointmentDonut(
  state: ClinicStoreState,
  daysWindow: number,
  now = new Date(),
  bounds?: { startISO: string; endISO: string },
): { slices: AppointmentDonutSlice[]; total: number } {
  const endISO = bounds?.endISO ?? toISODate(now);
  const startISO = bounds?.startISO ?? addDaysISO(now, -(daysWindow - 1));
  const filtered = state.appointments.filter((a) => {
    const d = a.date.slice(0, 10);
    return d >= startISO && d <= endISO;
  });

  const counts = {
    completed: 0,
    confirmed: 0,
    waiting: 0,
    cancelled: 0,
    noShow: 0,
  };

  for (const appt of filtered) {
    if (appt.status === "Completed") counts.completed++;
    else if (appt.status === "Confirmed") counts.confirmed++;
    else if (appt.status === "Cancelled") counts.cancelled++;
    else if (appt.status === "No Show") counts.noShow++;
    else counts.waiting++; // Checked In, In Consultation, Scheduled
  }

  const total = filtered.length;
  const defs: Array<{ key: keyof typeof counts; label: string; color: string }> = [
    { key: "completed", label: "Completed", color: "#046c4b" },
    { key: "confirmed", label: "Confirmed", color: "#0ea5e9" },
    { key: "waiting", label: "Waiting / Scheduled", color: "#d97706" },
    { key: "cancelled", label: "Cancelled", color: "#dc2626" },
    { key: "noShow", label: "No Show", color: "#64748b" },
  ];

  const slices: AppointmentDonutSlice[] = defs
    .map((d) => ({
      key: d.key,
      label: d.label,
      count: counts[d.key],
      percent: total > 0 ? Math.round((counts[d.key] / total) * 100) : 0,
      color: d.color,
    }))
    .filter((s) => s.count > 0);

  return { slices, total };
}

export function computePatientGrowth(
  state: ClinicStoreState,
  period: PatientGrowthPeriod,
  now = new Date(),
): PatientGrowthBucket[] {
  const patientCreatedMap = new Map<string, string>();
  for (const p of state.patients) {
    patientCreatedMap.set(p.id, p.createdAt.slice(0, 10));
  }

  const ranges: Array<{ label: string; start: string; end: string }> = [];

  if (period === "7d") {
    for (let i = 6; i >= 0; i--) {
      const d = addDaysISO(now, -i);
      ranges.push({
        label: dayShortFmt.format(new Date(`${d}T12:00:00`)),
        start: d,
        end: d,
      });
    }
  } else if (period === "30d") {
    // 6 clean 5-day intervals covering last 30 days
    for (let b = 5; b >= 0; b--) {
      const end = addDaysISO(now, -b * 5);
      const start = addDaysISO(now, -(b * 5 + 4));
      ranges.push({
        label: dayShortFmt.format(new Date(`${start}T12:00:00`)),
        start,
        end,
      });
    }
  } else if (period === "6m") {
    for (let m = 5; m >= 0; m--) {
      const bounds = monthBounds(now, -m);
      ranges.push({ label: bounds.label, start: bounds.start, end: bounds.end });
    }
  } else {
    for (let m = 11; m >= 0; m--) {
      const bounds = monthBounds(now, -m);
      ranges.push({ label: bounds.fullLabel, start: bounds.start, end: bounds.end });
    }
  }

  return ranges.map((r) => {
    const newSet = new Set<string>();
    const returningSet = new Set<string>();

    // Check actual registrations inside the period
    for (const p of state.patients) {
      const created = p.createdAt.slice(0, 10);
      if (created >= r.start && created <= r.end) {
        newSet.add(p.id);
      }
    }

    // Classify visits inside the period without duplicating any patient ID
    for (const appt of state.appointments) {
      if (appt.status === "Cancelled") continue;
      const d = appt.date.slice(0, 10);
      if (d < r.start || d > r.end) continue;
      const created = patientCreatedMap.get(appt.patientId) ?? d;
      if (created >= r.start && created <= r.end) {
        newSet.add(appt.patientId);
      } else if (!newSet.has(appt.patientId)) {
        returningSet.add(appt.patientId);
      }
    }

    return {
      label: r.label,
      newPatients: newSet.size,
      returningPatients: returningSet.size,
    };
  });
}

function mapMethod(method: PaymentMethod): "cash" | "upi" | "card" | "online" {
  if (method === "Cash") return "cash";
  if (method === "UPI") return "upi";
  if (method === "Card") return "card";
  return "online"; // Bank Transfer mapped to Online
}

export function computePaymentBreakdown(
  state: ClinicStoreState,
  daysWindow: number,
  now = new Date(),
  bounds?: { startISO: string; endISO: string },
): PaymentBreakdownAnalytics {
  const endISO = bounds?.endISO ?? toISODate(now);
  const startISO = bounds?.startISO ?? addDaysISO(now, -(daysWindow - 1));

  const totals = {
    cash: { amount: 0, count: 0 },
    upi: { amount: 0, count: 0 },
    card: { amount: 0, count: 0 },
    online: { amount: 0, count: 0 },
  };
  let totalRefunded = 0;

  for (const p of state.payments) {
    const d = p.date.slice(0, 10);
    if (d < startISO || d > endISO) continue;
    if (p.status === "Refunded") {
      totalRefunded += p.amount;
      continue;
    }
    if (p.status !== "Success") continue;
    const bucket = mapMethod(p.method);
    totals[bucket].amount += p.amount;
    totals[bucket].count += 1;
  }

  const totalCollected =
    totals.cash.amount +
    totals.upi.amount +
    totals.card.amount +
    totals.online.amount;

  // Outstanding balance across all unpaid/partial invoices
  const outstandingBalance = state.invoices.reduce(
    (sum, inv) => sum + inv.balanceDue,
    0,
  );

  const defs: Array<{
    id: keyof typeof totals;
    label: string;
    color: string;
  }> = [
    { id: "upi", label: "UPI", color: "#046c4b" },
    { id: "cash", label: "Cash", color: "#0f766e" },
    { id: "card", label: "Card", color: "#2563eb" },
    { id: "online", label: "Online", color: "#64748b" },
  ];

  const items: PaymentBreakdownItem[] = defs.map((d) => ({
    id: d.id,
    label: d.label,
    amount: totals[d.id].amount,
    count: totals[d.id].count,
    percent:
      totalCollected > 0
        ? Math.round((totals[d.id].amount / totalCollected) * 100)
        : 0,
    color: d.color,
  }));

  return {
    items,
    totalCollected,
    totalRefunded,
    outstandingBalance,
  };
}

export function exportRowsToCSV(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>,
): void {
  const escapeCell = (val: string | number) => {
    const str = String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.map(escapeCell).join(","),
    ...rows.map((row) => row.map(escapeCell).join(",")),
  ].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
