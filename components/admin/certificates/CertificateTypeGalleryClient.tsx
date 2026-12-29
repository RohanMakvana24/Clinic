"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, FilePlus2, Search, Star } from "lucide-react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { Button, Input, PageHeader, Tabs } from "@/components/admin/ui";
import {
  DOCUMENT_CATEGORY_META,
  DOCUMENT_TYPE_CATALOG,
} from "@/lib/admin-documents";
import type { DocumentCategory } from "@/lib/admin-documents-types";
import { clinicActions } from "@/lib/admin-store";

export function CertificateTypeGalleryClient({
  preselectedPatientId,
  preselectedCaseId,
  preselectedRxId,
}: {
  preselectedPatientId?: string;
  preselectedCaseId?: string;
  preselectedRxId?: string;
}) {
  const { state } = useClinicStore();
  const [category, setCategory] = useState<"all" | DocumentCategory>("all");
  const [search, setSearch] = useState("");

  const favs = state?.documentMeta?.favouriteDocTypes ?? [];
  const recents = state?.documentMeta?.recentDocTypes ?? [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DOCUMENT_TYPE_CATALOG.filter((def) => {
      if (category !== "all" && def.category !== category) return false;
      if (q) {
        const hay = `${def.title} ${def.description} ${def.prefix}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [category, search]);

  const buildHref = (type: string) => {
    const params = new URLSearchParams({ type });
    if (preselectedPatientId) params.set("patientId", preselectedPatientId);
    if (preselectedCaseId) params.set("caseId", preselectedCaseId);
    if (preselectedRxId) params.set("rxId", preselectedRxId);
    return `/admin/certificates/new?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={FilePlus2}
        title="Choose Document Type"
        description="Select a medical certificate, referral letter, investigation request, clinical summary, or custom document."
        actions={
          <Link href="/admin/certificates">
            <Button variant="secondary" size="sm" icon={ArrowLeft}>
              Back to Directory
            </Button>
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#6d7a7d]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search certificates, referrals, labs..."
            className="pl-9"
          />
        </div>
        <Tabs
          activeId={category}
          onChange={(v) => setCategory(v as "all" | DocumentCategory)}
          items={[
            { id: "all", label: "All Types", count: DOCUMENT_TYPE_CATALOG.length },
            ...DOCUMENT_CATEGORY_META.map((c) => ({
              id: c.id,
              label: c.label,
              count: DOCUMENT_TYPE_CATALOG.filter((d) => d.category === c.id).length,
            })),
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((def) => {
          const isFav = favs.includes(def.type);
          const isRecent = recents.includes(def.type);
          return (
            <div
              key={def.type}
              className="flex flex-col justify-between rounded-xl border border-[#e5e9ec] bg-white p-4 transition hover:border-[#046c4b]/50 hover:shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded bg-[#eef7f3] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#046c4b]">
                    {def.prefix}
                  </span>
                  <button
                    type="button"
                    onClick={() => clinicActions.toggleFavouriteDocType(def.type)}
                    aria-label={isFav ? "Remove from favourites" : "Add to favourites"}
                    className="rounded p-1 text-[#6d7a7d] hover:bg-slate-100 hover:text-amber-500"
                  >
                    <Star className={`size-4 ${isFav ? "fill-amber-400 text-amber-500" : ""}`} />
                  </button>
                </div>
                <h3 className="mt-2 font-semibold text-[#112420]">{def.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5a696c]">{def.description}</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px] font-medium">
                  {def.isCertificate && (
                    <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-800 ring-1 ring-amber-200">
                      Demo Watermark
                    </span>
                  )}
                  {def.requiresFitnessDecision && (
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                      Manual Fitness Selection
                    </span>
                  )}
                  {def.requiresLeaveDates && (
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                      Inclusive Days Calc
                    </span>
                  )}
                  {isRecent && (
                    <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700">
                      Recent
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-[#eef2f3]">
                <Link href={buildHref(def.type)}>
                  <Button size="sm" className="w-full" icon={FilePlus2}>
                    Create Document
                  </Button>
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
