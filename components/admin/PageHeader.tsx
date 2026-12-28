import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type PageHeaderProps = {
  breadcrumb?: string[];
  icon: LucideIcon;
  title: string;
  description: string;
  actions?: ReactNode;
};

export function PageHeader({
  breadcrumb,
  icon: Icon,
  title,
  description,
  actions,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 border-b border-[#e5e9ec] pb-6 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 items-start gap-3.5">
        <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-[#edf6f2] text-[#046c4b] ring-1 ring-[#d5e8df]">
          <Icon className="size-[19px]" strokeWidth={1.85} aria-hidden="true" />
        </span>

        <div className="min-w-0">
          {breadcrumb && breadcrumb.length > 0 && (
            <p className="mb-1 flex flex-wrap items-center gap-1.5 text-[12px] text-[#647175]">
              {breadcrumb.map((part, idx) => (
                <span key={`${part}-${idx}`} className="inline-flex items-center gap-1.5">
                  {idx > 0 && (
                    <span aria-hidden="true" className="text-[#b0b9bc]">
                      /
                    </span>
                  )}
                  <span className={idx === breadcrumb.length - 1 ? "font-medium text-[#3b474a]" : ""}>
                    {part}
                  </span>
                </span>
              ))}
            </p>
          )}
          <h1 className="text-[22px] font-semibold leading-[1.2] tracking-[-0.025em] text-[#162123] sm:text-[24px]">
            {title}
          </h1>
          <p className="mt-1 max-w-[620px] text-[14px] leading-[1.55] text-[#5c696d]">
            {description}
          </p>
        </div>
      </div>

      {actions && (
        <div className="flex shrink-0 items-center gap-2.5 sm:pt-1">
          {actions}
        </div>
      )}
    </div>
  );
}
