import { ArrowLeft, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/PageHeader";
import { clinic } from "@/lib/clinic-data";

export const metadata: Metadata = { title: "My Profile — Aastha Clinic Admin" };

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={["Account", "My Profile"]}
        icon={UserRound}
        title="My Profile"
        description="View your clinician identity and administrator role details."
      />

      <section className="rounded-xl border border-[#e5e9ec] bg-white p-6 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-[#edf6f2] font-nav text-[18px] font-bold text-[#046c4b] ring-1 ring-[#cce4d9]">
            VS
          </span>
          <div>
            <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[#162123]">
              {clinic.doctor}
            </h2>
            <p className="mt-0.5 text-[13.5px] text-[#5c696d]">
              {clinic.degree} · Administrator · Rajkot, Gujarat
            </p>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-5 border-t border-[#eef1f3] pt-5 sm:grid-cols-2">
          <div>
            <dt className="text-[12px] text-[#6d7a7d]">Clinic Address</dt>
            <dd className="mt-1 text-[13.5px] leading-[1.55] text-[#162123]">
              {clinic.address}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-[#6d7a7d]">Consultation Hours</dt>
            <dd className="mt-1 space-y-0.5 text-[13.5px] leading-[1.55] text-[#162123]">
              <p>{clinic.weekdays}</p>
              <p>{clinic.sunday}</p>
            </dd>
          </div>
        </dl>

        <div className="mt-6 border-t border-[#eef1f3] pt-5">
          <Link
            href="/admin/dashboard"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-4 text-[13px] font-medium text-[#2c383b] transition-colors hover:border-[#046c4b]/40 hover:bg-[#edf6f2] hover:text-[#046c4b]"
          >
            <ArrowLeft className="size-3.5" strokeWidth={2} aria-hidden="true" />
            <span>Back to Dashboard</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
