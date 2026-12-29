import type { ClinicStoreState as Store, Expense } from "./admin-types";
export type Period = { from: string; to: string };
export function validDate(d: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().startsWith(d)
  );
}
export const within = (d: string, r: Period) =>
  d.slice(0, 10) >= r.from && d.slice(0, 10) <= r.to;
// India uses UTC+05:30 throughout the year. Date-only fields are already local.
export const localDay = (at: string) =>
  at.length === 10
    ? at
    : new Date(Date.parse(at) + 330 * 60_000).toISOString().slice(0, 10);
export function expenseChange(
  s: Store,
  id: string,
  input: Expense | null,
  today: string,
) {
  const old = s.expenses.find((e) => e.id === id);
  const now = new Date(),
    modifiedAt = now.toISOString(),
    modifiedBy = s.staff?.[0]?.name || s.doctor.name;
  if (input) {
    if (!input.title.trim() || !validDate(input.date) || input.date > today)
      throw Error("Enter a title and a valid date through today.");
    if (
      !(input.amount > 0) ||
      !Number.isSafeInteger(Math.round(input.amount * 100)) ||
      Number(input.amount.toFixed(2)) !== input.amount
    )
      throw Error("Enter a positive amount with up to two decimal places.");
    if (
      (input.category === "Medicine Stock") !==
      (old?.category === "Medicine Stock")
    )
      throw Error("Record inventory through Purchases.");
    if (old && old.modifiedAt !== input.modifiedAt)
      throw Error("Expense changed. Reopen it to continue.");
  }
  const history = old
    ? [{ ...old, history: undefined }, ...(old.history ?? [])]
    : [];
  const expenses = s.expenses.filter((e) => e.id !== id);
  if (input)
    expenses.unshift({
      ...input,
      title: input.title.trim(),
      id,
      history,
      modifiedAt,
      modifiedBy,
    });
  const cash = (e?: Expense | null) =>
    e?.status === "Paid" && e.method === "Cash";
  if (
    cash(old) === cash(input) &&
    old?.date === input?.date &&
    old?.amount === input?.amount
  )
    return { ...s, expenses };
  for (const e of [old, input])
    if (
      e &&
      cash(e) &&
      s.dailyClosings?.some((c) => c.date === e.date && c.status === "Closed")
    )
      throw Error(
        "Cash is closed for " +
          e.date +
          ". Reopen the day before changing cash.",
      );
  const cashMovements = (s.cashMovements ?? []).filter(
    (m) => m.linkedExpenseId !== id,
  );
  if (input && cash(input))
    cashMovements.unshift({
      id: "CM-" + id,
      date: input.date,
      time: now.toLocaleTimeString("en-GB", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
      }),
      type: "cash_expense",
      amountPaise: Math.round(input.amount * 100),
      description: "Expense " + id,
      linkedExpenseId: id,
      recordedBy: modifiedBy,
      createdAt: modifiedAt,
    });
  return { ...s, expenses, cashMovements };
}
// Pharmacy payments post their entry ID to the drawer. Expense register
// entries have a linked ID. Only the remaining petty cash is an extra cost.
export function pettyCash(s: Store, r?: Period) {
  const suppliers = new Set(s.pharmacy?.entries.map((e) => e.id));
  return (s.cashMovements ?? []).reduce(
    (n, m) =>
      m.type === "cash_expense" &&
      !m.linkedExpenseId &&
      !suppliers.has(m.id) &&
      (!r || within(m.date, r))
        ? n + m.amountPaise
        : n,
    0,
  );
}
export function supplierPaid(s: Store, r?: Period) {
  return (s.pharmacy?.entries ?? []).reduce(
    (n, e) =>
      r && !within(localDay(e.at), r)
        ? n
        : n +
          (e.kind === "Payment"
            ? e.amount
            : e.kind === "Refund"
              ? -e.amount
              : 0),
    0,
  );
}
export function summarize(s: Store, r: Period) {
  if (!validDate(r.from) || !validDate(r.to) || r.to < r.from)
    throw Error("Invalid date range");
  const inside = (d: string) => within(d, r);
  const visits = (s.consultationVisits ?? []).filter((v) =>
    ["Completed", "Amended"].includes(v.status),
  );
  const linked = new Set(visits.map((v) => v.appointmentId));
  const attended = [
    ...visits,
    ...s.appointments.filter(
      (a) => a.status === "Completed" && !linked.has(a.id),
    ),
  ];
  const prior = new Set(
    attended.filter((v) => v.date < r.from).map((v) => v.patientId),
  );
  const seen = attended.filter((v) => inside(v.date));
  const patients = [...new Set(seen.map((v) => v.patientId).filter(Boolean))];
  const returning = patients.filter((id) => prior.has(id)).length;
  const bookings = s.appointments.filter((a) => inside(a.date));
  const due = s.followUps.filter(
    (f) => inside(f.dueDate) && f.status !== "Cancelled",
  );
  const invoices = (s.billingInvoices ?? []).filter(
    (i) => !["Draft", "Cancelled"].includes(i.lifecycleStatus),
  );
  const issued = invoices.filter((i) => inside(i.date));
  const active = new Set(invoices.map((i) => i.id));
  const billed = issued.reduce((n, i) => n + i.invoiceTotalPaise, 0);
  const tax = issued.reduce((n, i) => n + i.taxPaise, 0);
  const credits = (s.billingAdjustments ?? [])
    .filter((a) => active.has(a.invoiceId) && inside(localDay(a.createdAt)))
    .reduce((n, a) => n + a.adjustmentAmountPaise, 0);
  const medicines = issued
    .flatMap((i) => i.items)
    .filter(
      (i) => i.sourceType === "medicine" || i.category === "Medicine Charges",
    )
    .reduce((n, i) => n + i.netAmountPaise, 0);
  const gross = (s.billingPayments ?? [])
    .filter((p) => p.status === "Successful" && inside(p.date))
    .reduce((n, p) => n + p.amountPaise, 0);
  const refunds = (s.billingRefunds ?? [])
    .filter((p) => p.status === "Completed" && inside(p.date))
    .reduce((n, p) => n + p.refundAmountPaise, 0);
  const expenses = s.expenses.filter((e) => inside(e.date));
  const sum = (list: Expense[]) =>
    list.reduce((n, e) => n + Math.round(e.amount * 100), 0);
  const paid = sum(expenses.filter((e) => e.status === "Paid"));
  const petty = pettyCash(s, r);
  const operating =
    petty + sum(expenses.filter((e) => e.category !== "Medicine Stock"));
  const suppliers = supplierPaid(s, r);
  const costs = new Map(s.pharmacy?.lots.map((l) => [l.id, l.cost]));
  let cost = 0,
    unknown = 0;
  for (const m of s.pharmacy?.moves ?? []) {
    if (
      ![
        "Dispensing",
        "Reversal",
        "Damage",
        "Wastage",
        "Expiry write-off",
      ].includes(m.kind) ||
      !inside(localDay(m.at))
    )
      continue;
    const unit = costs.get(m.lot);
    if (!unit) unknown++;
    else cost -= Math.round(unit * m.delta);
  }
  return {
    visits: seen.length,
    fresh: patients.length - returning,
    returning,
    appointments: bookings.length,
    cancelled: bookings.filter((a) => a.status === "Cancelled").length,
    followUps: due.length,
    completed: due.filter((f) => f.status === "Completed").length,
    billed,
    tax,
    credits,
    medicines,
    gross,
    refunds,
    net: gross - refunds,
    paid,
    pending: sum(expenses) - paid,
    petty,
    suppliers,
    operating,
    cost,
    unknown,
    profit: billed - tax - credits - operating - cost,
  };
}
export function csv(rows: (string | number)[][]) {
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((x) =>
            typeof x === "number"
              ? String(x)
              : '"' +
                (/^[\s]*[=+@-]|^[\t\r\n]/.test(x) ? "'" : "") +
                x.replaceAll('"', '""') +
                '"',
          )
          .join(","),
      )
      .join("\r\n")
  );
}
