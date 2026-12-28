import { getStatusTone } from "@/lib/admin-format";

type StatusBadgeProps = {
  status: string;
  showDot?: boolean;
  className?: string;
};

export function StatusBadge({
  status,
  showDot = true,
  className = "",
}: StatusBadgeProps) {
  const tone = getStatusTone(status);

  return (
    <span
      style={{
        backgroundColor: tone.bg,
        color: tone.text,
        borderColor: tone.border,
      }}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium leading-[1.35] ${className}`}
    >
      {showDot && (
        <span
          aria-hidden="true"
          className="size-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: tone.dot }}
        />
      )}
      <span>{status}</span>
    </span>
  );
}
