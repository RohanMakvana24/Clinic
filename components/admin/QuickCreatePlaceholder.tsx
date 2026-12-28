import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { findAdminNavItem } from "@/lib/admin-navigation";
import { PageHeader } from "./PageHeader";

type QuickCreatePlaceholderProps = {
  parentHref: string;
  title: string;
  description: string;
};

export function QuickCreatePlaceholder({
  parentHref,
  title,
  description,
}: QuickCreatePlaceholderProps) {
  const parent = findAdminNavItem(parentHref);
  if (!parent) return null;
  const Icon = parent.icon;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={[parent.groupLabel, parent.label, title]}
        icon={Icon}
        title={title}
        description={description}
      />

      <section className="rounded-xl border border-[#e5e9ec] bg-white px-6 py-12 text-center sm:px-10 sm:py-16">
        <div className="mx-auto grid size-12 place-items-center rounded-xl bg-[#edf6f2] text-[#046c4b] ring-1 ring-[#d1e7dd]">
          <Icon className="size-[22px]" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-[16px] font-semibold tracking-[-0.015em] text-[#162123]">
          {title} form is coming soon
        </h2>
        <p className="mx-auto mt-1.5 max-w-[440px] text-[13.5px] leading-[1.6] text-[#5c696d]">
          This quick-create route is wired and ready. Full form fields and validation will be added with the {parent.label.toLowerCase()} module.
        </p>
        <div className="mt-6 flex items-center justify-center gap-2.5">
          <Link
            href={parent.href}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-4 text-[13px] font-medium text-[#2c383b] transition-colors hover:border-[#046c4b]/40 hover:bg-[#edf6f2] hover:text-[#046c4b]"
          >
            <ArrowLeft className="size-3.5" strokeWidth={2} aria-hidden="true" />
            <span>Back to {parent.label}</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
