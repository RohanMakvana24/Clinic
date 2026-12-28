"use client";

import {
  CalendarPlus,
  FilePlus2,
  Printer,
  ReceiptText,
  Stethoscope,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";

type Shortcut = {
  id: "patient" | "appointment" | "case" | "rx" | "bill" | "print";
  label: string;
  hint: string;
  href: string;
  icon: typeof UserPlus;
};

const SHORTCUTS: Shortcut[] = [
  {
    id: "patient",
    label: "Register Patient",
    hint: "New AC profile",
    href: "/admin/patients/new",
    icon: UserPlus,
  },
  {
    id: "appointment",
    label: "Book Appointment",
    hint: "Schedule slot",
    href: "/admin/appointments/new",
    icon: CalendarPlus,
  },
  {
    id: "case",
    label: "New Case",
    hint: "Open case paper",
    href: "/admin/case-papers/new",
    icon: Stethoscope,
  },
  {
    id: "rx",
    label: "New Prescription",
    hint: "Draft remedies",
    href: "/admin/prescriptions/new",
    icon: FilePlus2,
  },
  {
    id: "bill",
    label: "Generate Bill",
    hint: "Create invoice",
    href: "/admin/billing/new",
    icon: ReceiptText,
  },
  {
    id: "print",
    label: "Print Documents",
    hint: "Templates & pads",
    href: "/admin/print-templates",
    icon: Printer,
  },
];

export function QuickActionsStrip() {
  const { openPatientRegister, openBookAppointment, openQuickBilling } =
    useAdminActions();

  const cardClass =
    "group flex w-full cursor-pointer items-center gap-3 rounded-[14px] border border-[#e5e9ec] bg-white px-3.5 py-3 text-left transition-all duration-150 hover:border-[#b9d4c9] hover:bg-[#f9fcfa] focus-visible:outline-2 focus-visible:outline-[#046c4b]";

  return (
    <section aria-label="Quick actions">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#162123]">
          Quick Actions
        </h2>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {SHORTCUTS.map((item) => {
          const Icon = item.icon;
          const inner = (
            <>
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#f3f6f5] text-[#4b585b] transition-colors group-hover:bg-[#edf6f2] group-hover:text-[#046c4b]">
                <Icon className="size-[17px]" strokeWidth={1.85} aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-semibold leading-tight text-[#162123] group-hover:text-[#046c4b]">
                  {item.label}
                </span>
                <span className="mt-0.5 block truncate text-[11.5px] leading-tight text-[#6d7a7d]">
                  {item.hint}
                </span>
              </span>
            </>
          );

          const action =
            item.id === "patient"
              ? openPatientRegister
              : item.id === "appointment"
                ? () => openBookAppointment()
                : item.id === "bill"
                  ? () => openQuickBilling()
                  : null;

          if (action) {
            return (
              <button key={item.id} type="button" onClick={action} className={cardClass}>
                {inner}
              </button>
            );
          }

          return (
            <Link key={item.id} href={item.href} className={cardClass}>
              {inner}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
