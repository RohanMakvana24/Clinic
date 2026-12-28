import type { LucideIcon } from "lucide-react";

type StatCardProps = {
  label: string;
  value: string | number;
  icon: LucideIcon;
  meta?: string;
  trend?: {
    label: string;
    tone?: "positive" | "negative" | "neutral";
  };
  className?: string;
};

export function StatCard({
  label,
  value,
  icon: Icon,
  meta,
  trend,
  className = "",
}: StatCardProps) {
  const trendColor =
    trend?.tone === "positive"
      ? "text-[#046c4b]"
      : trend?.tone === "negative"
        ? "text-[#b42318]"
        : "text-[#647175]";

  return (
    <div
      className={`rounded-xl border border-[#e5e9ec] bg-white p-5 transition-colors hover:border-[#cfd9d5] ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-[#5c696d]">{label}</p>
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#edf6f2] text-[#046c4b]">
          <Icon className="size-[18px]" strokeWidth={1.85} aria-hidden="true" />
        </span>
      </div>

      <p className="mt-3 text-[26px] font-semibold leading-none tracking-[-0.03em] text-[#162123] tabular-nums">
        {value}
      </p>

      {(meta || trend) && (
        <div className="mt-2.5 flex items-center gap-2 text-[12px]">
          {trend && (
            <span className={`font-medium tabular-nums ${trendColor}`}>
              {trend.label}
            </span>
          )}
          {trend && meta && (
            <span aria-hidden="true" className="text-[#c5cdcf]">
              ·
            </span>
          )}
          {meta && <span className="truncate text-[#6d7a7d]">{meta}</span>}
        </div>
      )}
    </div>
  );
}
