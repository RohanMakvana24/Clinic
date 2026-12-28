"use client";

import type { ReactNode } from "react";

type TooltipProps = {
  content: string;
  position?: "top" | "bottom" | "right";
  children: ReactNode;
};

const POSITION_CLASSES = {
  top: "bottom-[calc(100%+6px)] left-1/2 -translate-x-1/2",
  bottom: "top-[calc(100%+6px)] left-1/2 -translate-x-1/2",
  right: "left-[calc(100%+8px)] top-1/2 -translate-y-1/2",
};

export function Tooltip({
  content,
  position = "top",
  children,
}: TooltipProps) {
  return (
    <span className="group/tip relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute z-50 whitespace-nowrap rounded-md bg-[#162123] px-2.5 py-1 text-[11.5px] font-medium text-white opacity-0 shadow-[0_8px_18px_-6px_rgb(0_0_0/0.35)] transition-opacity duration-150 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100 ${POSITION_CLASSES[position]}`}
      >
        {content}
      </span>
    </span>
  );
}
