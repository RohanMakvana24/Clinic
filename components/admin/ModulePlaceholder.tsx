import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { findAdminNavItem } from "@/lib/admin-navigation";
import { PageHeader } from "./PageHeader";

type ModulePlaceholderProps = {
  href: string;
};

export function ModulePlaceholder({ href }: ModulePlaceholderProps) {
  const item = findAdminNavItem(href);

  if (!item) return null;

  const Icon = item.icon;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={[item.groupLabel, item.label]}
        icon={Icon}
        title={item.label}
        description={item.description}
      />

      <section
        aria-label={`${item.label} module preview`}
        className="rounded-xl border border-[#e5e9ec] bg-white px-6 py-12 text-center sm:px-10 sm:py-16"
      >
        <div className="mx-auto grid size-12 place-items-center rounded-xl bg-[#f3f6f5] text-[#046c4b] ring-1 ring-[#e2e8e6]">
          <Icon className="size-[22px]" strokeWidth={1.75} aria-hidden="true" />
        </div>

        <h2 className="mt-4 text-[16px] font-semibold tracking-[-0.015em] text-[#162123]">
          {item.label} module is coming soon
        </h2>
        <p className="mx-auto mt-1.5 max-w-[440px] text-[13.5px] leading-[1.6] text-[#5c696d]">
          This workspace route is connected to the admin navigation shell and ready for implementation in an upcoming phase.
        </p>

        <div className="mt-6 flex items-center justify-center">
          <Link
            href="/admin/dashboard"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-4 text-[13px] font-medium text-[#2c383b] transition-colors hover:border-[#046c4b]/40 hover:bg-[#edf6f2] hover:text-[#046c4b] focus-visible:outline-2 focus-visible:outline-[#046c4b]"
          >
            <ArrowLeft className="size-3.5" strokeWidth={2} aria-hidden="true" />
            <span>Back to Dashboard</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
