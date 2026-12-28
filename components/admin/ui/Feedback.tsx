import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { getInitials } from "@/lib/admin-format";

export function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-md bg-[#eaeeef] ${className}`}
    />
  );
}

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-[#e5e9ec] bg-white px-6 py-12 text-center ${className}`}
    >
      <span className="grid size-12 place-items-center rounded-xl bg-[#f3f6f5] text-[#046c4b] ring-1 ring-[#e2eae6]">
        <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-[15.5px] font-semibold tracking-[-0.015em] text-[#162123]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-[420px] text-[13.5px] leading-[1.55] text-[#5c696d]">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

const AVATAR_TONES = [
  "bg-[#edf6f2] text-[#046c4b] ring-[#d1e7dd]",
  "bg-[#eff6ff] text-[#1d4ed8] ring-[#dbeafe]",
  "bg-[#f0fdfa] text-[#0f766e] ring-[#ccfbf1]",
  "bg-[#f5f3ff] text-[#5b21b6] ring-[#e9d5ff]",
  "bg-[#fff8eb] text-[#b45309] ring-[#fde68a]",
];

type PatientAvatarProps = {
  name: string;
  src?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const AVATAR_SIZES = {
  sm: "size-7 text-[11px]",
  md: "size-9 text-[12px]",
  lg: "size-11 text-[14px]",
};

export function PatientAvatar({
  name,
  src,
  size = "md",
  className = "",
}: PatientAvatarProps) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  const tone = AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];

  if (src) {
    return (
      <span
        className={`inline-block shrink-0 overflow-hidden rounded-full bg-[#f3f6f5] ring-1 ring-[#dce3e1] ${AVATAR_SIZES[size]} ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={name || "Patient"}
          className="size-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-grid shrink-0 place-items-center rounded-full font-nav font-bold ring-1 ${AVATAR_SIZES[size]} ${tone} ${className}`}
    >
      {getInitials(name || "?")}
    </span>
  );
}
