"use client";

import { Loader2, type LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#046c4b] text-white border border-transparent hover:bg-[#035a3e] focus-visible:outline-[#046c4b]",
  secondary:
    "bg-[#edf6f2] text-[#046c4b] border border-[#cde3d9] hover:bg-[#e1f1ea] focus-visible:outline-[#046c4b]",
  outline:
    "bg-white text-[#2c383b] border border-[#d5dcdf] hover:bg-[#f6f8fa] hover:border-[#bcc7cb] focus-visible:outline-[#046c4b]",
  ghost:
    "bg-transparent text-[#4b585b] border border-transparent hover:bg-[#f3f6f5] hover:text-[#162123] focus-visible:outline-[#046c4b]",
  danger:
    "bg-[#b42318] text-white border border-transparent hover:bg-[#912018] focus-visible:outline-[#b42318]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[12.5px] gap-1.5 rounded-lg",
  md: "h-9 px-4 text-[13.5px] gap-2 rounded-lg",
  lg: "h-11 px-5 text-[14.5px] gap-2 rounded-xl",
};

const ICON_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "size-8 rounded-lg",
  md: "size-9 rounded-lg",
  lg: "size-10 rounded-xl",
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  children: ReactNode;
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  icon: Icon,
  iconRight: IconRight,
  disabled,
  className = "",
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="size-4 animate-spin shrink-0" strokeWidth={2} aria-hidden="true" />
      ) : Icon ? (
        <Icon className="size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
      ) : null}
      <span>{children}</span>
      {!loading && IconRight ? (
        <IconRight className="size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
      ) : null}
    </button>
  );
}

export type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  icon: LucideIcon;
  variant?: Exclude<ButtonVariant, "primary">;
  size?: ButtonSize;
};

export function IconButton({
  label,
  icon: Icon,
  variant = "ghost",
  size = "md",
  className = "",
  type = "button",
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-grid shrink-0 cursor-pointer place-items-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${VARIANT_CLASSES[variant]} ${ICON_SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      <Icon className="size-4" strokeWidth={1.85} aria-hidden="true" />
    </button>
  );
}
