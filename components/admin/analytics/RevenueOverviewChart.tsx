"use client";

import { TrendingDown, TrendingUp } from "lucide-react";
import { useId, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Tabs } from "@/components/admin/ui";
import {
  computeRevenueAnalytics,
  exportRowsToCSV,
  formatINRAxis,
  type RevenuePeriod,
} from "@/lib/admin-analytics";
import { formatINR } from "@/lib/admin-format";
import type { ClinicStoreState } from "@/lib/admin-types";
import { ChartCardShell } from "./ChartCardShell";

type RevenueOverviewChartProps = {
  state: ClinicStoreState;
  defaultPeriod?: RevenuePeriod;
  onExported?: (message: string) => void;
};

type CustomTooltipProps = {
  active?: boolean;
  label?: string;
  payload?: Array<{
    dataKey?: string;
    value?: number;
    payload?: { refunded?: number };
  }>;
};

function RevenueTooltip({ active, label, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const currentVal =
    payload.find((entry) => entry.dataKey === "current")?.value ?? 0;
  const previousVal =
    payload.find((entry) => entry.dataKey === "previous")?.value ?? 0;
  const refundedVal = payload[0]?.payload?.refunded ?? 0;

  return (
    <div className="rounded-xl border border-[#dce3e1] bg-white px-3.5 py-2.5 text-[12.5px] shadow-[0_12px_28px_-12px_rgb(2_59_41/0.25)]">
      <p className="font-semibold text-[#162123]">{label}</p>
      <div className="mt-1.5 space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#5c696d]">
            <span className="size-2 rounded-full bg-[#046c4b]" aria-hidden="true" />
            <span>Collected</span>
          </span>
          <span className="font-semibold text-[#162123]">
            {formatINR(currentVal)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#5c696d]">
            <span className="h-0.5 w-2.5 border-t border-dashed border-[#64748b]" aria-hidden="true" />
            <span>Previous</span>
          </span>
          <span className="font-medium text-[#475458]">
            {formatINR(previousVal)}
          </span>
        </div>
        {refundedVal > 0 && (
          <div className="flex items-center justify-between gap-4 border-t border-[#f0f3f4] pt-1 text-[#b42318]">
            <span>Refunded</span>
            <span className="font-medium">-{formatINR(refundedVal)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export function RevenueOverviewChart({
  state,
  defaultPeriod = "monthly",
  onExported,
}: RevenueOverviewChartProps) {
  const [period, setPeriod] = useState<RevenuePeriod>(defaultPeriod);
  const [showPrevious, setShowPrevious] = useState(true);
  const gradId = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const analytics = useMemo(
    () => computeRevenueAnalytics(state, period),
    [state, period],
  );

  const hasData =
    analytics.totalCollection > 0 || analytics.previousTotal > 0;

  const handleExport = () => {
    exportRowsToCSV(
      `aastha-revenue-${period}.csv`,
      ["Period", "Current Collection (INR)", "Previous Period (INR)", "Refunded (INR)"],
      analytics.buckets.map((b) => [b.label, b.current, b.previous, b.refunded]),
    );
    onExported?.(`Exported revenue (${period}) CSV`);
  };

  const renderChart = (heightClass: string) =>
    !hasData ? (
      <div
        className={`flex ${heightClass} items-center justify-center rounded-xl border border-dashed border-[#dce3e1] bg-[#fafbfb] text-[13px] text-[#647175]`}
      >
        No payment records in this period yet.
      </div>
    ) : (
      <div className={`w-full ${heightClass}`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={analytics.buckets}
            margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#046c4b" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#046c4b" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="#edf1f2"
              strokeDasharray="3 3"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#6d7a7d", fontSize: 11.5 }}
              dy={6}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              width={52}
              tickFormatter={formatINRAxis}
              tick={{ fill: "#6d7a7d", fontSize: 11.5 }}
            />
            <Tooltip content={<RevenueTooltip />} />
            {showPrevious && (
              <Area
                type="monotone"
                dataKey="previous"
                stroke="#64748b"
                strokeWidth={1.6}
                strokeDasharray="4 4"
                fill="transparent"
                dot={false}
                activeDot={{ r: 3.5, fill: "#64748b", stroke: "#ffffff", strokeWidth: 2 }}
                isAnimationActive={true}
                animationDuration={500}
              />
            )}
            <Area
              type="monotone"
              dataKey="current"
              stroke="#046c4b"
              strokeWidth={2.2}
              fill={`url(#${gradId})`}
              dot={false}
              activeDot={{ r: 4.5, fill: "#046c4b", stroke: "#ffffff", strokeWidth: 2 }}
              isAnimationActive={true}
              animationDuration={550}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    );

  return (
    <ChartCardShell
      title="Revenue Overview"
      subtitle="Net collections from recorded payments (excluding unpaid invoices)"
      onExportCSV={handleExport}
      headerMeta={
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-[26px] font-semibold leading-none tracking-[-0.03em] text-[#162123] tabular-nums">
            {formatINR(analytics.totalCollection)}
          </span>

          {analytics.growthPercent !== null ? (
            <span
              className={`inline-flex items-center gap-1 text-[12.5px] font-semibold tabular-nums ${
                analytics.growthPercent >= 0
                  ? "text-[#046c4b]"
                  : "text-[#b42318]"
              }`}
            >
              {analytics.growthPercent >= 0 ? (
                <TrendingUp className="size-3.5" aria-hidden="true" />
              ) : (
                <TrendingDown className="size-3.5" aria-hidden="true" />
              )}
              <span>
                {analytics.growthPercent > 0 ? "+" : ""}
                {analytics.growthPercent}% vs prev.
              </span>
            </span>
          ) : (
            <span className="text-[12px] text-[#6d7a7d]">
              No prior period baseline
            </span>
          )}

          {analytics.totalRefunded > 0 && (
            <span className="text-[12px] text-[#b42318] tabular-nums">
              · {formatINR(analytics.totalRefunded)} refunded
            </span>
          )}
        </div>
      }
      filters={
        <>
          <Tabs
            variant="segmented"
            activeId={period}
            onChange={(id) => setPeriod(id as RevenuePeriod)}
            items={[
              { id: "daily", label: "Daily" },
              { id: "weekly", label: "Weekly" },
              { id: "monthly", label: "Monthly" },
              { id: "yearly", label: "Yearly" },
            ]}
          />

          <button
            type="button"
            onClick={() => setShowPrevious((prev) => !prev)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
              showPrevious
                ? "border-[#cfd8d5] bg-[#f7f9f8] text-[#2c383b]"
                : "border-transparent bg-transparent text-[#7a878a] hover:bg-[#f6f8fa]"
            }`}
          >
            <span
              className="h-0.5 w-3 border-t border-dashed border-[#64748b]"
              aria-hidden="true"
            />
            <span>Previous period</span>
          </button>
        </>
      }
      expandedContent={renderChart("h-[360px]")}
    >
      {renderChart("h-[268px]")}
    </ChartCardShell>
  );
}
