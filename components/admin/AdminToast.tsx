"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export type ToastVariant = "success" | "error" | "info";

type AdminToastProps = {
  message: string;
  variant?: ToastVariant;
  onDismiss: () => void;
};

const TOAST_STYLES: Record<
  ToastVariant,
  { border: string; iconColor: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    border: "border-[#d6e7df]",
    iconColor: "text-[#046c4b]",
    Icon: CheckCircle2,
  },
  error: {
    border: "border-[#fecdca]",
    iconColor: "text-[#b42318]",
    Icon: AlertCircle,
  },
  info: {
    border: "border-[#bfdbfe]",
    iconColor: "text-[#1d4ed8]",
    Icon: Info,
  },
};

export function AdminToast({
  message,
  variant = "success",
  onDismiss,
}: AdminToastProps) {
  const { border, iconColor, Icon } = TOAST_STYLES[variant];
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      aria-live={variant === "error" ? "assertive" : "polite"}
      className={`admin-toast fixed bottom-5 right-5 z-[90] flex max-w-[calc(100vw-2.5rem)] items-center gap-2.5 rounded-xl border bg-white px-4 py-3 text-[13.5px] font-medium text-[#162123] shadow-[0_14px_34px_-14px_rgb(2_59_41/0.28)] ${border}`}
    >
      <Icon
        className={`size-4 shrink-0 ${iconColor}`}
        strokeWidth={2}
        aria-hidden="true"
      />
      <span className="truncate">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-1 grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-[#6b787a] transition-colors hover:bg-[#f2f5f4] hover:text-[#162123]"
      >
        <X className="size-3.5" strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}
