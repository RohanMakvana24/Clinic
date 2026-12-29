import test from "node:test";
import assert from "node:assert/strict";
import {
  expenseChange,
  summarize,
  csv,
  localDay,
} from "../lib/admin-reports.ts";
const date = "2026-12-01";
const range = { from: date, to: "2026-12-02" };
const store = {
  doctor: { name: "Demo" },
  appointments: [],
  expenses: [],
  followUps: [],
};
const input = {
  id: "EXP-1",
  title: "Rent",
  category: "Clinic Rent",
  status: "Paid",
  method: "Cash",
  amount: 24.15,
  date,
  receipt: { key: "a", name: "a.pdf" },
};
test("cash edits post once and retain old receipt and notes without nesting revisions", () => {
  const a = expenseChange(store, input.id, input, date);
  const b = expenseChange(
    a,
    input.id,
    { ...a.expenses[0], amount: 25.25, receipt: undefined, notes: "updated" },
    date,
  );
  assert.deepEqual(
    b.cashMovements.map((m) => m.amountPaise),
    [2525],
  );
  assert.equal(b.expenses[0].history[0].receipt.key, "a");
  const c = expenseChange(
    b,
    input.id,
    { ...b.expenses[0], method: "UPI" },
    date,
  );
  assert.equal(c.cashMovements.length, 0);
  assert.equal(c.expenses[0].history.length, 2);
  assert.equal(c.expenses[0].history[0].notes, "updated");
  assert.equal(c.expenses[0].history[0].history, undefined);
  assert.throws(() => expenseChange(c, input.id, input, date), /changed/);
});
test("closed days, invalid amounts, inventory duplicates and future dates", () => {
  const closed = { ...store, dailyClosings: [{ date, status: "Closed" }] };
  assert.throws(() => expenseChange(closed, input.id, input, date), /closed/);
  assert.throws(
    () => expenseChange({ ...closed, expenses: [input] }, input.id, null, date),
    /closed/,
  );
  for (const patch of [
    { amount: 0 },
    { amount: 1.111 },
    { date: "2026-11-31" },
    { date: "2026-12-02" },
    { category: "Medicine Stock" },
  ])
    assert.throws(() =>
      expenseChange(store, input.id, { ...input, ...patch }, date),
    );
  assert.equal(
    expenseChange(closed, input.id, { ...input, status: "Pending" }, date)
      .cashMovements.length,
    0,
  );
});
test("inclusive dates and distinct patients count linked appointments only once", () => {
  const visit = { date, patientId: "A", status: "Completed" };
  const summary = summarize(
    {
      ...store,
      consultationVisits: [
        { ...visit, appointmentId: "1" },
        { ...visit, date: "2026-11-30" },
        { ...visit, status: "Draft" },
      ],
      appointments: [
        { ...visit, id: "1" },
        { ...visit, id: "2", patientId: "B", date: range.to },
        { ...visit, id: "3", patientId: "B", date: range.to },
        { ...visit, status: "Cancelled" },
        { ...visit, date: "2026-12-03" },
      ],
      followUps: [
        { dueDate: date, status: "Completed" },
        { dueDate: range.to, status: "Cancelled" },
      ],
    },
    range,
  );
  assert.deepEqual(
    [
      summary.visits,
      summary.fresh,
      summary.returning,
      summary.cancelled,
      summary.followUps,
      summary.completed,
    ],
    [3, 1, 1, 1, 1, 1],
  );
  assert.throws(() => summarize(store, { from: range.to, to: range.from }));
});
test("IST boundaries, net collections and accrual profit exclude duplicate drawer and purchase entries", () => {
  const at = "2026-11-30T18:30:00.000Z";
  assert.equal(localDay(at), date);
  const invoice = {
    id: "i",
    date,
    items: [{ sourceType: "medicine", netAmountPaise: 2000 }],
    invoiceTotalPaise: 10000,
    taxPaise: 500,
    lifecycleStatus: "Issued",
  };
  const cash = { id: "drawer", type: "cash_expense", date, amountPaise: 100 };
  const r = summarize(
    {
      ...store,
      expenses: [
        input,
        { ...input, status: "Pending", amount: 5 },
        { ...input, category: "Medicine Stock", amount: 200 },
      ],
      cashMovements: [
        cash,
        { ...cash, linkedExpenseId: input.id },
        { ...cash, id: "p" },
      ],
      billingInvoices: [
        invoice,
        { ...invoice, lifecycleStatus: "Draft" },
        { ...invoice, lifecycleStatus: "Cancelled" },
      ],
      billingPayments: [
        { status: "Successful", date, amountPaise: 3000 },
        { status: "Failed", date, amountPaise: 8000 },
      ],
      billingRefunds: [{ status: "Completed", date, refundAmountPaise: 500 }],
      billingAdjustments: [
        { createdAt: at, invoiceId: "i", adjustmentAmountPaise: 600 },
      ],
      pharmacy: {
        entries: [
          { at, kind: "Payment", id: "p", amount: 100 },
          { id: "receipt", at, kind: "Receipt", amount: 20000 },
          { id: "refund", at, kind: "Refund", amount: 50 },
        ],
        lots: [{ id: "l", cost: 50 }],
        moves: [
          { lot: "l", at, kind: "Dispensing", delta: -4 },
          { lot: "l", at, kind: "Reversal", delta: 1 },
          { lot: "l", at: "2026-12-02T18:30:00Z", kind: "Damage", delta: -8 },
          { lot: "legacy", at, kind: "Wastage", delta: -1 },
        ],
      },
    },
    range,
  );
  assert.deepEqual(
    [r.net, r.medicines, r.cost, r.suppliers, r.operating, r.unknown],
    [2500, 2000, 150, 50, 3015, 1],
  );
  assert.equal(r.profit, 10000 - 500 - 600 - 3015 - 150);
});
test("CSV quotes text, defuses formulas and preserves negative numbers", () => {
  assert.equal(
    csv([['a,"b"\nc', "  =1", "@a", -5]]),
    '\uFEFF"a,""b""\nc","\'  =1","\'@a",-5',
  );
});
