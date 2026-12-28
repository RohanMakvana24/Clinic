"use client";

import { CalendarRange, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, DatePicker } from "@/components/admin/ui";
import {
  DATE_RANGE_OPTIONS,
  type DateRangeKey,
} from "@/lib/admin-dashboard-metrics";

type DashboardDateFilterProps = {
  range: DateRangeKey;
  customStart: string;
  customEnd: string;
  onChangeRange: (next: DateRangeKey) => void;
  onApplyCustom: (startISO: string, endISO: string) => void;
};

export function DashboardDateFilter({
  range,
  customStart,
  customEnd,
  onChangeRange,
  onApplyCustom,
}: DashboardDateFilterProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(customStart);
  const [draftEnd, setDraftEnd] = useState(customEnd);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!popoverOpen) return;
    const onMouseDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setPopoverOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPopoverOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [popoverOpen]);

  const activeLabel =
    range === "custom"
      ? `${customStart.slice(5)} – ${customEnd.slice(5)}`
      : DATE_RANGE_OPTIONS.find((opt) => opt.key === range)?.label ?? "Today";

  return (
    <div ref={ref} className="relative">
      <div
        role="tablist"
        aria-label="Dashboard date range"
        className="inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-lg border border-[#dfe5e3] bg-[#f4f7f6] p-0.5"
      >
        {DATE_RANGE_OPTIONS.filter((o) => o.key !== "custom").map((opt) => {
          const active = range === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setPopoverOpen(false);
                onChangeRange(opt.key);
              }}
              className={`h-8 cursor-pointer rounded-md px-2.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? "bg-white text-[#046c4b] shadow-[0_1px_2px_rgb(2_59_41/0.08)]"
                  : "text-[#5c696d] hover:text-[#162123]"
              }`}
            >
              <span className="hidden sm:inline">{opt.label}</span>
              <span className="sm:hidden">{opt.shortLabel}</span>
            </button>
          );
        })}

        <button
          type="button"
          role="tab"
          aria-selected={range === "custom"}
          aria-expanded={popoverOpen}
          onClick={() => {
            setDraftStart(customStart);
            setDraftEnd(customEnd);
            setPopoverOpen((prev) => !prev);
          }}
          className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
            range === "custom"
              ? "bg-white text-[#046c4b] shadow-[0_1px_2px_rgb(2_59_41/0.08)]"
              : "text-[#5c696d] hover:text-[#162123]"
          }`}
        >
          <CalendarRange className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{range === "custom" ? activeLabel : "Custom"}</span>
          <ChevronDown className="size-3 opacity-75" aria-hidden="true" />
        </button>
      </div>

      {popoverOpen && (
        <div
          role="dialog"
          aria-label="Custom date range"
          className="admin-popover absolute right-0 top-[calc(100%+8px)] z-40 w-[300px] max-w-[calc(100vw-2rem)] rounded-xl border border-[#dfe5e3] bg-white p-4 shadow-[0_18px_40px_-14px_rgb(2_59_41/0.25)]"
        >
          <p className="text-[13px] font-semibold text-[#162123]">
            Custom Date Range
          </p>
          <div className="mt-3 space-y-3">
            <div>
              <label
                htmlFor="dash-custom-start"
                className="mb-1 block text-[11.5px] font-medium text-[#5c696d]"
              >
                Start Date
              </label>
              <DatePicker
                id="dash-custom-start"
                value={draftStart}
                onChange={(e) => setDraftStart(e.target.value)}
              />
            </div>
            <div>
              <label
                htmlFor="dash-custom-end"
                className="mb-1 block text-[11.5px] font-medium text-[#5c696d]"
              >
                End Date
              </label>
              <DatePicker
                id="dash-custom-end"
                value={draftEnd}
                min={draftStart}
                onChange={(e) => setDraftEnd(e.target.value)}
              />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPopoverOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!draftStart || !draftEnd}
              onClick={() => {
                if (draftStart && draftEnd) {
                  onApplyCustom(draftStart, draftEnd);
                  setPopoverOpen(false);
                }
              }}
            >
              Apply Range
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
