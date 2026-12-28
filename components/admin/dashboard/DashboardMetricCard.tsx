import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { useId } from "react";

export type MetricAccent = "emerald" | "blue" | "amber" | "rose" | "teal" | "slate";

const ACCENT_STYLES: Record<
  MetricAccent,
  { iconBg: string; iconColor: string; stroke: string }
> = {
  emerald: { iconBg: "#edf6f2", iconColor: "#046c4b", stroke: "#046c4b" },
  teal: { iconBg: "#ecfdf5", iconColor: "#0f766e", stroke: "#0f766e" },
  blue: { iconBg: "#eff6ff", iconColor: "#1d4ed8", stroke: "#2563eb" },
  amber: { iconBg: "#fff8eb", iconColor: "#b45309", stroke: "#d97706" },
  rose: { iconBg: "#fef2f2", iconColor: "#b42318", stroke: "#dc2626" },
  slate: { iconBg: "#f2f5f6", iconColor: "#475458", stroke: "#526063" },
};

function MiniSparkline({ data, color }: { data: number[]; color: string }) {
  const gradId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  if (data.length < 2) return null;
  const max = Math.max(...data);
  const min = Math.min(...data);
  if (max === 0 && min === 0) return null;

  const width = 64;
  const height = 24;
  const pad = 2;
  const span = Math.max(1, max - min);

  const pts = data.map((value, idx) => {
    const x = pad + (idx / (data.length - 1)) * (width - pad * 2);
    const y = height - pad - ((value - min) / span) * (height - pad * 2);
    return [x, y] as const;
  });

  const lineD = pts
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  const areaD = `${lineD} L${pts[pts.length - 1][0].toFixed(1)} ${height} L${pts[0][0].toFixed(1)} ${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className="h-6 w-16 shrink-0 overflow-visible"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.2" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#${gradId})`} />
      <path
        d={lineD}
        fill="none"
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type DashboardMetricCardProps = {
  label: string;
  value: string | number;
  icon: LucideIcon;
  accent: MetricAccent;
  href?: string;
  onClick?: () => void;
  meta: string;
  delta?: {
    label: string;
    tone: "positive" | "negative" | "neutral";
  } | null;
  sparkline?: number[];
};

export function DashboardMetricCard({
  label,
  value,
  icon: Icon,
  accent,
  href = "/admin/dashboard",
  onClick,
  meta,
  delta,
  sparkline,
}: DashboardMetricCardProps) {
  const style = ACCENT_STYLES[accent];
  const deltaColor =
    delta?.tone === "positive"
      ? "text-[#046c4b]"
      : delta?.tone === "negative"
        ? "text-[#b42318]"
        : "text-[#647175]";

  const cardClass =
    "group flex w-full cursor-pointer flex-col justify-between rounded-[14px] border border-[#e5e9ec] bg-white p-4 text-left transition-all duration-150 hover:border-[#c8d8d1] hover:shadow-[0_6px_18px_-12px_rgb(2_59_41/0.18)] focus-visible:outline-2 focus-visible:outline-[#046c4b]";

  const inner = (
    <>
      <div className="flex w-full items-start justify-between gap-2">
        <span className="truncate text-[12.5px] font-medium text-[#5c696d] group-hover:text-[#2c383b]">
          {label}
        </span>
        <span
          style={{ backgroundColor: style.iconBg, color: style.iconColor }}
          className="grid size-8 shrink-0 place-items-center rounded-lg"
        >
          <Icon className="size-4" strokeWidth={1.9} aria-hidden="true" />
        </span>
      </div>

      <div className="mt-3 flex w-full items-end justify-between gap-2">
        <span className="text-[24px] font-semibold leading-none tracking-[-0.03em] text-[#162123] tabular-nums sm:text-[26px]">
          {value}
        </span>
        {sparkline && <MiniSparkline data={sparkline} color={style.stroke} />}
      </div>

      <div className="mt-2.5 flex w-full min-w-0 items-center justify-between gap-2 text-[11.5px]">
        {delta ? (
          <span className={`truncate font-medium tabular-nums ${deltaColor}`}>
            {delta.label}
          </span>
        ) : (
          <span className="truncate text-[#6d7a7d]">{meta}</span>
        )}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cardClass}>
        {inner}
      </button>
    );
  }

  return (
    <Link href={href} className={cardClass}>
      {inner}
    </Link>
  );
}
