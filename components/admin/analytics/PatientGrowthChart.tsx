"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Tabs } from "@/components/admin/ui";
import {
  computePatientGrowth,
  exportRowsToCSV,
  type PatientGrowthPeriod,
} from "@/lib/admin-analytics";
import type { ClinicStoreState } from "@/lib/admin-types";
import { ChartCardShell } from "./ChartCardShell";

type PatientGrowthChartProps = {
  state: ClinicStoreState;
  defaultPeriod?: PatientGrowthPeriod;
  onExported?: (message: string) => void;
};

type CustomTooltipProps = {
  active?: boolean;
  label?: string;
  payload?: Array<{ dataKey?: string; value?: number }>;
};

function GrowthTooltip({ active, label, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const newCount =
    payload.find((entry) => entry.dataKey === "newPatients")?.value ?? 0;
  const retCount =
    payload.find((entry) => entry.dataKey === "returningPatients")?.value ?? 0;

  return (
    <div className="rounded-xl border border-[#dce3e1] bg-white px-3.5 py-2.5 text-[12.5px] shadow-[0_12px_28px_-12px_rgb(2_59_41/0.25)]">
      <p className="font-semibold text-[#162123]">{label}</p>
      <div className="mt-1.5 space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#5c696d]">
            <span className="size-2 rounded-sm bg-[#046c4b]" aria-hidden="true" />
            <span>New Patients</span>
          </span>
          <span className="font-semibold text-[#162123]">{newCount}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#5c696d]">
            <span className="size-2 rounded-sm bg-[#60a5fa]" aria-hidden="true" />
            <span>Returning</span>
          </span>
          <span className="font-semibold text-[#162123]">{retCount}</span>
        </div>
      </div>
    </div>
  );
}

export function PatientGrowthChart({
  state,
  defaultPeriod = "6m",
  onExported,
}: PatientGrowthChartProps) {
  const [period, setPeriod] = useState<PatientGrowthPeriod>(defaultPeriod);
  const [showNew, setShowNew] = useState(true);
  const [showReturning, setShowReturning] = useState(true);

  const buckets = useMemo(
    () => computePatientGrowth(state, period),
    [state, period],
  );

  const totalNew = buckets.reduce((sum, b) => sum + b.newPatients, 0);
  const totalReturning = buckets.reduce(
    (sum, b) => sum + b.returningPatients,
    0,
  );
  const hasData = totalNew > 0 || totalReturning > 0;

  const handleExport = () => {
    exportRowsToCSV(
      `aastha-patient-growth-${period}.csv`,
      ["Period", "New Patients", "Returning Patients"],
      buckets.map((b) => [b.label, b.newPatients, b.returningPatients]),
    );
    onExported?.(`Exported patient growth (${period}) CSV`);
  };

  const renderBars = (heightClass: string) =>
    !hasData ? (
      <div
        className={`flex ${heightClass} items-center justify-center rounded-xl border border-dashed border-[#dce3e1] bg-[#fafbfb] text-[13px] text-[#647175]`}
      >
        No patient activity recorded in this period.
      </div>
    ) : (
      <div className={`w-full ${heightClass}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={buckets}
            margin={{ top: 8, right: 10, left: -12, bottom: 0 }}
            barGap={4}
          >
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
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#6d7a7d", fontSize: 11.5 }}
            />
            <Tooltip
              cursor={{ fill: "#f4f7f6" }}
              content={<GrowthTooltip />}
            />
            {showNew && (
              <Bar
                dataKey="newPatients"
                name="New Patients"
                fill="#046c4b"
                radius={[5, 5, 0, 0]}
                maxBarSize={26}
                isAnimationActive={true}
                animationDuration={450}
              />
            )}
            {showReturning && (
              <Bar
                dataKey="returningPatients"
                name="Returning Patients"
                fill="#60a5fa"
                radius={[5, 5, 0, 0]}
                maxBarSize={26}
                isAnimationActive={true}
                animationDuration={500}
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
    );

  return (
    <ChartCardShell
      title="Patient Growth"
      subtitle="Unique new vs returning patients per reporting period"
      onExportCSV={handleExport}
      filters={
        <>
          <Tabs
            variant="segmented"
            activeId={period}
            onChange={(id) => setPeriod(id as PatientGrowthPeriod)}
            items={[
              { id: "7d", label: "7 Days" },
              { id: "30d", label: "30 Days" },
              { id: "6m", label: "6 Months" },
              { id: "12m", label: "12 Months" },
            ]}
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNew((prev) => !prev)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-[11.5px] font-medium transition-opacity ${
                showNew ? "text-[#2c383b] opacity-100" : "text-[#7a878a] opacity-50 line-through"
              }`}
            >
              <span className="size-2.5 rounded-sm bg-[#046c4b]" aria-hidden="true" />
              <span>New ({totalNew})</span>
            </button>
            <button
              type="button"
              onClick={() => setShowReturning((prev) => !prev)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-[11.5px] font-medium transition-opacity ${
                showReturning ? "text-[#2c383b] opacity-100" : "text-[#7a878a] opacity-50 line-through"
              }`}
            >
              <span className="size-2.5 rounded-sm bg-[#60a5fa]" aria-hidden="true" />
              <span>Returning ({totalReturning})</span>
            </button>
          </div>
        </>
      }
      expandedContent={renderBars("h-[360px]")}
    >
      {renderBars("h-[268px]")}
    </ChartCardShell>
  );
}
