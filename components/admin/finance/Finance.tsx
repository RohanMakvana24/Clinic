"use client";
import { useSimple } from "../simple/Mode";
import { useState } from "react";
import Link from "next/link";
import { Wallet, ChartColumn, FileChartColumn } from "lucide-react";
import { useClinicStore } from "../ClinicStoreProvider";
import { PageHeader } from "../PageHeader";
import { clinicDay } from "@/lib/admin-pharmacy";
import { validDate, type Period } from "@/lib/admin-reports";
import type { ClinicStoreState } from "@/lib/admin-types";
import { Expenses } from "./Expenses";
import { Reports } from "./Reports";
import "../pharmacy/pharmacy.css";
const views = {
  expenses: Wallet,
  reports: FileChartColumn,
  analytics: ChartColumn,
};
type View = keyof typeof views;
export function Finance({ view }: { view: View }) {
  const { state } = useClinicStore();
  return state ? (
    <Workspace view={view} state={state} />
  ) : (
    <p>Loading clinic records…</p>
  );
}
function Workspace({ view, state }: { view: View; state: ClinicStoreState }) {
  const simple = useSimple();
  const today = clinicDay();
  const month = today.slice(0, 8) + "01";
  const [range, set] = useState<Period>({ from: month, to: today });
  const lastWeek = new Date(today);
  lastWeek.setUTCDate(lastWeek.getUTCDate() - 6);
  return (
    <div className="ph">
      <PageHeader
        icon={views[view]}
        title={
          view === "expenses"
            ? "Expenses"
            : view === "analytics"
              ? "Clinic analytics"
              : "Clinic reports"
        }
        description="Aastha Clinic · Demo records · Dates inclusive, India time"
      />
      {!simple && <nav>
        {Object.keys(views).map((v) => (
          <Link
            key={v}
            aria-current={v === view ? "page" : undefined}
            href={"/admin/" + v}
          >
            {v[0].toUpperCase() + v.slice(1)}
          </Link>
        ))}
      </nav>}
      <section className="ph-actions">
        {(["from", "to"] as const).map((k) => (
          <label key={k} className="capitalize">
            {k}{" "}
            <input
              type="date"
              min="1901-01-01"
              value={range[k]}
              onChange={(e) => set({ ...range, [k]: e.target.value })}
            />
          </label>
        ))}
        {Object.entries({
          Today: today,
          "Last 7 days": clinicDay(lastWeek),
          "This month": month,
          "This year": today.slice(0, 4) + "-01-01",
        }).map(([label, from]) => (
          <button
            key={label}
            className={
              range.from === from && range.to === today ? "primary" : ""
            }
            onClick={() => set({ from, to: today })}
          >
            {label}
          </button>
        ))}
      </section>
      {!validDate(range.from) ||
      !validDate(range.to) ||
      range.from < "1901-01-01" ||
      range.from > range.to ? (
        <p role="alert">Choose a valid start and end date in order.</p>
      ) : view === "expenses" ? (
        <Expenses
          state={state}
          range={range}
          reveal={(date) => set({ from: date, to: date })}
        />
      ) : (
        <Reports state={state} range={range} analytics={view === "analytics"} />
      )}
    </div>
  );
}
