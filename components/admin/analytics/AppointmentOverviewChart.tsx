"use client";

import { useMemo, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import {
  computeAppointmentDonut,
  exportRowsToCSV,
} from "@/lib/admin-analytics";
import type { ClinicStoreState } from "@/lib/admin-types";
import { ChartCardShell } from "./ChartCardShell";

type AppointmentOverviewChartProps = {
  state: ClinicStoreState;
  daysWindow: number;
  rangeLabel: string;
  bounds?: { startISO: string; endISO: string };
  onExported?: (message: string) => void;
};

type CustomTooltipProps = {
  active?: boolean;
  payload?: Array<{
    payload?: { label: string; count: number; percent: number; color: string };
  }>;
};

function DonutTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload?.[0]?.payload) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl border border-[#dce3e1] bg-white px-3 py-2 text-[12.5px] shadow-[0_12px_28px_-12px_rgb(2_59_41/0.25)]">
      <div className="flex items-center gap-2">
        <span
          className="size-2.5 rounded-full"
          style={{ backgroundColor: item.color }}
          aria-hidden="true"
        />
        <span className="font-semibold text-[#162123]">{item.label}</span>
      </div>
      <p className="mt-1 text-[#526063] tabular-nums">
        {item.count} appointment{item.count === 1 ? "" : "s"} ({item.percent}%)
      </p>
    </div>
  );
}

export function AppointmentOverviewChart({
  state,
  daysWindow,
  rangeLabel,
  bounds,
  onExported,
}: AppointmentOverviewChartProps) {
  const [hiddenKeys, setHiddenKeys] = useState<Record<string, boolean>>({});
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const { slices, total } = useMemo(
    () => computeAppointmentDonut(state, daysWindow, new Date(), bounds),
    [state, daysWindow, bounds],
  );

  const visibleSlices = slices.filter((slice) => !hiddenKeys[slice.key]);
  const visibleTotal = visibleSlices.reduce((sum, slice) => sum + slice.count, 0);

  const toggleKey = (key: string) => {
    setHiddenKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleExport = () => {
    exportRowsToCSV(
      `aastha-appointments-breakdown-${daysWindow}d.csv`,
      ["Status Category", "Count", "Share (%)"],
      slices.map((s) => [s.label, s.count, s.percent]),
    );
    onExported?.("Exported appointment overview CSV");
  };

  const renderDonut = (heightClass: string, inner: number, outer: number) =>
    total === 0 ? (
      <div
        className={`flex ${heightClass} items-center justify-center rounded-xl border border-dashed border-[#dce3e1] bg-[#fafbfb] text-[13px] text-[#647175]`}
      >
        No appointments recorded in this range.
      </div>
    ) : (
      <div className="flex flex-col gap-4">
        <div className={`relative w-full ${heightClass}`}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={visibleSlices}
                dataKey="count"
                nameKey="label"
                cx="50%"
                cy="50%"
                innerRadius={inner}
                outerRadius={outer}
                paddingAngle={visibleSlices.length > 1 ? 2 : 0}
                strokeWidth={0}
                onMouseEnter={(_, idx) =>
                  setHoveredKey(visibleSlices[idx]?.key ?? null)
                }
                onMouseLeave={() => setHoveredKey(null)}
                isAnimationActive={true}
                animationDuration={500}
              >
                {visibleSlices.map((slice) => (
                  <Cell
                    key={slice.key}
                    fill={slice.color}
                    fillOpacity={
                      hoveredKey === null || hoveredKey === slice.key ? 1 : 0.35
                    }
                    className="outline-none transition-opacity duration-150"
                  />
                ))}
              </Pie>
              <Tooltip content={<DonutTooltip />} />
            </PieChart>
          </ResponsiveContainer>

          {/* Center total */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[28px] font-semibold leading-none tracking-[-0.03em] text-[#162123] tabular-nums">
              {visibleTotal}
            </span>
            <span className="mt-1 text-[11.5px] font-medium text-[#647175]">
              Total visits
            </span>
          </div>
        </div>

        {/* Interactive Legend */}
        <ul className="space-y-1.5">
          {slices.map((slice) => {
            const isHidden = Boolean(hiddenKeys[slice.key]);
            return (
              <li key={slice.key}>
                <button
                  type="button"
                  onClick={() => toggleKey(slice.key)}
                  onMouseEnter={() => setHoveredKey(slice.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[12.5px] transition-colors ${
                    isHidden
                      ? "opacity-45 hover:bg-[#f6f8fa]"
                      : hoveredKey === slice.key
                        ? "bg-[#f3f6f5]"
                        : "hover:bg-[#f7f9f8]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                      aria-hidden="true"
                    />
                    <span
                      className={`truncate font-medium ${
                        isHidden ? "line-through text-[#7a878a]" : "text-[#2c383b]"
                      }`}
                    >
                      {slice.label}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums text-[#526063]">
                    <span className="font-semibold text-[#162123]">
                      {slice.count}
                    </span>{" "}
                    <span className="text-[11.5px] text-[#7a878a]">
                      ({slice.percent}%)
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );

  return (
    <ChartCardShell
      title="Appointment Overview"
      subtitle={`Status distribution · ${rangeLabel}`}
      onExportCSV={handleExport}
      expandedContent={renderDonut("h-[280px]", 84, 118)}
    >
      {renderDonut("h-[195px]", 58, 82)}
    </ChartCardShell>
  );
}
