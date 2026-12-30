import { useSimple } from "../simple/Mode";
import { useState } from "react";
import { Download, Printer } from "lucide-react";
import type { ClinicStoreState as Store } from "@/lib/admin-types";
import { csv, summarize, within, type Period } from "@/lib/admin-reports";
import { computeDailyCollectionSummary } from "@/lib/admin-billing";
import { money } from "@/lib/admin-pharmacy";
import { Paper } from "../pharmacy/Controls";
import { Metrics, download } from "./Shared";

function balances(state: Store, to: string) {
  return computeDailyCollectionSummary({
    dateISO: to,
    invoices: state.billingInvoices ?? [],
    payments: state.billingPayments ?? [],
    refunds: state.billingRefunds ?? [],
    adjustments: state.billingAdjustments ?? [],
    cashMovements: state.cashMovements ?? [],
  }).closingOutstandingPaise;
}
const previous = (date: string) => {
  const d = new Date(date);
  d.setUTCFullYear(d.getUTCFullYear() - 1);
  if (d.getUTCMonth() !== new Date(date).getUTCMonth()) d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
};
function Trends({ state, range }: { state: Store; range: Period }) {
  const prior = { from: previous(range.from), to: previous(range.to) };
  const current = summarize(state, range),
    before = summarize(state, prior);
  const points = [];
  const step = Math.max(
    1,
    Math.ceil(
      ((Date.parse(range.to) - Date.parse(range.from)) / 86400000 + 1) / 8,
    ),
  );
  for (
    let cursor = Date.parse(range.from);
    cursor <= Date.parse(range.to);
    cursor += step * 86400000
  ) {
    const from = new Date(cursor).toISOString().slice(0, 10),
      to = new Date(
        Math.min(Date.parse(range.to), cursor + (step - 1) * 86400000),
      )
        .toISOString()
        .slice(0, 10);
    points.push({ from, to, ...summarize(state, { from, to }) });
  }
  const max = Math.max(
    1,
    ...points.flatMap((p) => [Math.abs(p.net), p.operating]),
  );
  return (
    <div className="ph-split mb-4">
      <section>
        <h2>Collections and operating expenses</h2>
        <p>Net collections in green · Expenses in blue</p>
        {points.map((p) => (
          <div key={p.from} className="my-3">
            <div className="flex flex-wrap justify-between text-xs">
              <span>
                {p.from}
                {p.from !== p.to && " – " + p.to}
              </span>
              <b>
                {money(p.net)} / {money(p.operating)}
              </b>
            </div>
            <div className="mt-1 h-2 rounded bg-[#eff5f3]">
              <div
                className={
                  "h-full rounded " +
                  (p.net < 0 ? "bg-red-500" : "bg-emerald-700")
                }
                style={{ width: (Math.abs(p.net) * 100) / max + "%" }}
              />
            </div>
            <div className="mt-1 h-2 rounded bg-[#eff5f3]">
              <div
                className="h-full rounded bg-sky-600"
                style={{ width: (p.operating * 100) / max + "%" }}
              />
            </div>
          </div>
        ))}
      </section>
      <section>
        <h2>Year over year</h2>
        <p>
          Prior period · {prior.from} – {prior.to}
        </p>
        <div className="ph-scroll">
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                <th>Selected</th>
                <th>Prior</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ["Visits", "visits"],
                  ["New patients", "fresh"],
                  ["Returning", "returning"],
                  ["Cancelled", "cancelled"],
                  ["Net collected", "net"],
                  ["Demo profit", "profit"],
                ] as const
              ).map(([name, key]) => (
                <tr key={key}>
                  <td>{name}</td>
                  {[current, before].map((s, i) => (
                    <td key={i}>
                      {key === "net" || key === "profit"
                        ? money(s[key])
                        : s[key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function Reports({
  state,
  range,
  analytics,
}: {
  state: Store;
  range: Period;
  analytics: boolean;
}) {
  const simple = useSimple();
  const [printing, print] = useState(false);
  const r = summarize(state, range),
    dues = balances(state, range.to);
  const title = "Clinic summary · " + range.from + " – " + range.to + " · IST";
  const groups: Record<string, Record<string, number>> = simple
    ? {
        "Patient activity": {
          "Completed visits": r.visits,
          "New patients": r.fresh,
          "Returning patients": r.returning,
          "Follow-ups due": r.followUps,
        },
        "Income & expenses": {
          "Net collections": r.net,
          "Outstanding at end": dues,
          "Net billed before tax": r.billed - r.tax - r.credits,
          "Operating expenses": r.operating,
          "Medicine costs": r.cost,
          "Estimated profit / loss": r.profit,
        },
      }
    : {
        "Patient activity": {
          "Completed visits": r.visits,
          "New patients": r.fresh,
          "Returning patients": r.returning,
          Appointments: r.appointments,
          Cancellations: r.cancelled,
          "Follow-ups due": r.followUps,
          "Of which completed": r.completed,
        },
        Collections: {
          "Gross receipts": r.gross,
          Refunds: r.refunds,
          "Net collections": r.net,
          "Outstanding at end": dues,
        },
        Expenses: {
          "Paid expenses": r.paid,
          "Pending expenses": r.pending,
          "Total register": r.paid + r.pending,
          "Other drawer expenses": r.petty,
          "Total paid including suppliers": r.paid + r.petty + r.suppliers,
          "Supplier payments less refunds": r.suppliers,
        },
        "Profit estimate": {
          "Issued invoices": r.billed,
          "Medicine sales (included)": r.medicines,
          Tax: r.tax,
          Credits: r.credits,
          "Operating expenses": r.operating,
          "Stock consumed and written off": r.cost,
          "Demo profit / loss": r.profit,
        },
      };
  const breakdown: Record<string, number> = {};
  for (const e of state.expenses)
    if (within(e.date, range))
      breakdown[e.category] =
        (breakdown[e.category] ?? 0) + Math.round(e.amount * 100);
  if (!simple && Object.keys(breakdown).length)
    groups["Register by category"] = breakdown;
  const notes = simple
    ? [
        "Demo profit uses invoices after discounts, credits and tax, less operating expenses (including unpaid expenses) and recorded medicine costs. Collections use payment dates.",
        ...(r.unknown
          ? ["Some medicine costs are missing. The estimate is incomplete."]
          : []),
      ]
    : [
        "New and returning patients are unique attendees, classified by completed visits before the start date. Linked completed appointments count once. Follow-ups exclude cancellations.",
        "Collections use receipt and refund dates. Outstanding includes earlier invoices and uses current invoice status. Expense status is current, grouped by expense date.",
        "Demo profit = issued invoices after discounts − tax − credits − operating expenses (paid, pending and other drawer expenses) − stock consumed at lot cost. Medicine sales are invoice lines before later credits.",
        "Stock includes dispensing less reversals, damage, wastage and expiry write-offs. Purchases, legacy Medicine Stock expenses and supplier payments are excluded from profit. Untracked costs are omitted.",
        ...(r.unknown
          ? [
              "Missing or zero lot cost on " +
                r.unknown +
                " movements. Estimate is incomplete.",
            ]
          : []),
      ];
  const rows = Object.entries(groups).flatMap(([name, items]) =>
    Object.entries(items).map(([label, n]) => ({
      name,
      label,
      value: name === "Patient activity" ? n : money(n),
      amount: name === "Patient activity" ? n : n / 100,
      unit: name === "Patient activity" ? "Count" : "INR",
    })),
  );
  function exportCsv() {
    download(
      new Blob(
        [
          csv([
            ["From (IST)", "To (IST)", "Section", "Metric", "Unit", "Total"],
            ...rows.map((x) => [
              range.from,
              range.to,
              x.name,
              x.label,
              x.unit,
              x.amount,
            ]),
            ...notes.map((n) => [
              range.from,
              range.to,
              "Assumption",
              n,
              "",
              "",
            ]),
          ]),
        ],
        { type: "text/csv;charset=utf-8" },
      ),
      "clinic-" + range.from + "-" + range.to + ".csv",
    );
  }
  const assumptions = (
    <div className="mt-3 text-xs">
      <h3>How to read this report</h3>
      {notes.map((n) => (
        <p className="mt-1" key={n}>
          {n}
        </p>
      ))}
    </div>
  );
  return (
    <>
      <header>
        <h2>{title}</h2>
        <div className="ph-actions">
          <button onClick={() => print(true)}>
            <Printer size={15} />
            Print / PDF
          </button>
          <button className="primary" onClick={exportCsv}>
            <Download size={15} />
            Export CSV
          </button>
        </div>
      </header>
      <Metrics
        values={{
          "Completed visits": r.visits,
          "Net collections": money(r.net),
          "Outstanding at end": money(dues),
          "Demo profit / loss": money(r.profit),
        }}
      />
      {analytics && <Trends state={state} range={range} />}
      <div className="grid gap-x-4 md:grid-cols-2">
        {Object.keys(groups).map((name) => (
          <section key={name}>
            <h2>{name}</h2>
            {rows
              .filter((x) => x.name === name)
              .map((x) => (
                <div
                  key={x.label}
                  className="flex justify-between gap-2 border-b border-[#ecf2ef] py-2.5 last:border-0"
                >
                  <span>{x.label}</span>
                  <b>{x.value}</b>
                </div>
              ))}
          </section>
        ))}
      </div>
      {assumptions}
      {printing && (
        <Paper title={title} close={() => print(false)}>
          <table>
            <thead>
              <tr>
                <th>Section</th>
                <th>Metric</th>
                <th>Total (INR or count)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.name + x.label}>
                  <td>{x.name}</td>
                  <td>{x.label}</td>
                  <td>{x.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {assumptions}
        </Paper>
      )}
    </>
  );
}
