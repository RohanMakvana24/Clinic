"use client";

import {
  Banknote,
  CreditCard,
  Globe,
  Smartphone,
} from "lucide-react";
import { useMemo } from "react";
import {
  computePaymentBreakdown,
  exportRowsToCSV,
} from "@/lib/admin-analytics";
import { formatINR } from "@/lib/admin-format";
import type { ClinicStoreState } from "@/lib/admin-types";
import { ChartCardShell } from "./ChartCardShell";

type PaymentBreakdownPanelProps = {
  state: ClinicStoreState;
  daysWindow: number;
  rangeLabel: string;
  bounds?: { startISO: string; endISO: string };
  onExported?: (message: string) => void;
};

const METHOD_ICONS = {
  cash: Banknote,
  upi: Smartphone,
  card: CreditCard,
  online: Globe,
};

export function PaymentBreakdownPanel({
  state,
  daysWindow,
  rangeLabel,
  bounds,
  onExported,
}: PaymentBreakdownPanelProps) {
  const analytics = useMemo(
    () => computePaymentBreakdown(state, daysWindow, new Date(), bounds),
    [state, daysWindow, bounds],
  );

  const handleExport = () => {
    exportRowsToCSV(
      `aastha-payment-breakdown-${daysWindow}d.csv`,
      ["Method", "Collected (INR)", "Transactions", "Share (%)"],
      analytics.items.map((item) => [
        item.label,
        item.amount,
        item.count,
        item.percent,
      ]),
    );
    onExported?.("Exported payment breakdown CSV");
  };

  const renderContent = () => (
    <div className="flex h-full flex-col justify-between gap-5">
      {/* Method rows */}
      <div className="space-y-4">
        {analytics.items.map((item) => {
          const Icon = METHOD_ICONS[item.id];
          return (
            <div key={item.id}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#f3f6f5]"
                    style={{ color: item.color }}
                  >
                    <Icon className="size-4" strokeWidth={1.85} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold leading-tight text-[#162123]">
                      {item.label}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[#6d7a7d] tabular-nums">
                      {item.count} txn{item.count === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 text-right tabular-nums">
                  <p className="text-[13.5px] font-semibold leading-tight text-[#162123]">
                    {formatINR(item.amount)}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[#647175]">
                    {item.percent}%
                  </p>
                </div>
              </div>

              {/* Subtle progress track */}
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#eef2f1]">
                <div
                  className="h-full rounded-full transition-all duration-500 ease-out"
                  style={{
                    width: `${item.amount > 0 ? Math.max(3, item.percent) : 0}%`,
                    backgroundColor: item.color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Separated Total Collection & Outstanding summary */}
      <div className="space-y-2.5 border-t border-[#eef1f3] pt-4">
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#edf6f2] px-3.5 py-2.5">
          <span className="text-[12.5px] font-medium text-[#1b4a3a]">
            Total Collection
          </span>
          <span className="text-[15px] font-semibold text-[#046c4b] tabular-nums">
            {formatINR(analytics.totalCollected)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#f2dede] bg-[#fef7f6] px-3.5 py-2.5">
          <span className="text-[12.5px] font-medium text-[#7a2e25]">
            Outstanding Balance
          </span>
          <span className="text-[15px] font-semibold text-[#b42318] tabular-nums">
            {formatINR(analytics.outstandingBalance)}
          </span>
        </div>

        {analytics.totalRefunded > 0 && (
          <p className="px-1 text-[11.5px] text-[#6d7a7d] tabular-nums">
            Refunded in range: {formatINR(analytics.totalRefunded)} (excluded from total collection)
          </p>
        )}
      </div>
    </div>
  );

  return (
    <ChartCardShell
      title="Payment Breakdown"
      subtitle={`Collected methods · ${rangeLabel}`}
      onExportCSV={handleExport}
    >
      {renderContent()}
    </ChartCardShell>
  );
}
