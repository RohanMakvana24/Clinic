"use client";

import { Calendar, Clock } from "lucide-react";
import type { InputHTMLAttributes } from "react";

type PickerProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  invalid?: boolean;
};

export function DatePicker({ invalid, className = "", ...props }: PickerProps) {
  return (
    <div className="relative">
      <Calendar
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#6d7a7d]"
        strokeWidth={1.85}
        aria-hidden="true"
      />
      <input
        type="date"
        aria-invalid={invalid || props["aria-invalid"] || undefined}
        className={`admin-input h-10 w-full rounded-lg border border-[#cfd8d5] bg-white pl-9 pr-3 text-[13.5px] text-[#162123] tabular-nums disabled:bg-[#f6f8fa] disabled:text-[#6d7a7d] ${className}`}
        {...props}
      />
    </div>
  );
}

export function TimePicker({ invalid, className = "", ...props }: PickerProps) {
  return (
    <div className="relative">
      <Clock
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#6d7a7d]"
        strokeWidth={1.85}
        aria-hidden="true"
      />
      <input
        type="time"
        aria-invalid={invalid || props["aria-invalid"] || undefined}
        className={`admin-input h-10 w-full rounded-lg border border-[#cfd8d5] bg-white pl-9 pr-3 text-[13.5px] text-[#162123] tabular-nums disabled:bg-[#f6f8fa] disabled:text-[#6d7a7d] ${className}`}
        {...props}
      />
    </div>
  );
}
