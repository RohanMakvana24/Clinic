"use client";

import type { LucideIcon } from "lucide-react";

export type TabItem = {
  id: string;
  label: string;
  count?: number;
  icon?: LucideIcon;
};

type TabsProps = {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  variant?: "underline" | "segmented";
  className?: string;
};

export function Tabs({
  items,
  activeId,
  onChange,
  variant = "underline",
  className = "",
}: TabsProps) {
  if (variant === "segmented") {
    return (
      <div
        role="tablist"
        className={`inline-flex max-w-full items-center gap-1 overflow-x-auto overflow-y-hidden rounded-lg border border-[#e5e9ec] bg-[#f3f6f5] p-1 ${className}`}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(item.id)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#046c4b] ${
                active
                  ? "bg-white text-[#162123] shadow-[0_1px_2px_rgb(0_0_0/0.06)]"
                  : "text-[#5c696d] hover:text-[#162123]"
              }`}
            >
              {Icon && <Icon className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />}
              <span>{item.label}</span>
              {typeof item.count === "number" && (
                <span
                  className={`text-[11px] tabular-nums ${
                    active ? "text-[#046c4b]" : "text-[#7a878a]"
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      className={`flex items-center gap-5 overflow-x-auto overflow-y-hidden border-b border-[#e5e9ec] ${className}`}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap border-b-2 pb-3 pt-1 text-[13.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#046c4b] ${
              active
                ? "border-[#046c4b] text-[#046c4b]"
                : "border-transparent text-[#5c696d] hover:text-[#162123]"
            }`}
          >
            {Icon && <Icon className="size-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />}
            <span>{item.label}</span>
            {typeof item.count === "number" && (
              <span
                className={`text-[11.5px] tabular-nums ${
                  active ? "text-[#046c4b]" : "text-[#7a878a]"
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
