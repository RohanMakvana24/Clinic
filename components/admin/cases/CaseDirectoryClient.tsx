"use client";

import {
  Archive,
  CalendarClock,
  Download,
  Eye,
  FileEdit,
  FilePlus2,
  FileText,
  LayoutTemplate,
  Printer,
  RefreshCcw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Stethoscope,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  ConfirmDialog,
  DatePicker,
  EmptyState,
  PageHeader,
  PatientAvatar,
  Select,
  Skeleton,
  StatCard,
  StatusBadge,
} from "@/components/admin/ui";
import type {
  CaseCategory,
  ClinicalCaseStatus,
  ConsultationMode,
} from "@/lib/admin-case-types";
import {
  buildCasesCsv,
  CASE_CATEGORIES,
  computeCaseDirectoryMetrics,
} from "@/lib/admin-cases";
import { formatDate } from "@/lib/admin-format";
import { getKolkataDateISO } from "@/lib/admin-queue";
import { clinicActions } from "@/lib/admin-store";

type QuickTab =
  | "all"
  | "today"
  | "new"
  | "followups"
  | "drafts"
  | "followups-due"
  | "archived";

type SortKey = "latest" | "oldest" | "patient" | "visits";
const PAGE_SIZE = 10;

export function CaseDirectoryClient() {
  const { state, ready } = useClinicStore();
  const searchRef = useRef<HTMLInputElement>(null);

  const [todayISO, setTodayISO] = useState("");
  useEffect(() => {
    const id = window.setTimeout(() => setTodayISO(getKolkataDateISO(Date.now())), 0);
    return () => window.clearTimeout(id);
  }, []);

  const [activeTab, setActiveTab] = useState<QuickTab>("all");
  const [query, setQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [modeFilter, setModeFilter] = useState<"All" | ConsultationMode>("All");
  const [categoryFilter, setCategoryFilter] = useState<"All" | CaseCategory>("All");
  const [statusFilter, setStatusFilter] = useState<"All" | ClinicalCaseStatus>("All");
  const [doctorFilter, setDoctorFilter] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("latest");
  const [page, setPage] = useState(1);
  const [archiveTargetId, setArchiveTargetId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const cases = useMemo(() => state?.clinicalCases ?? [], [state]);
  const visits = useMemo(() => state?.consultationVisits ?? [], [state]);

  const metrics = useMemo(
    () => (todayISO ? computeCaseDirectoryMetrics(cases, visits, todayISO) : null),
    [cases, visits, todayISO],
  );

  const doctorOptions = useMemo(() => {
    const names = new Set<string>();
    for (const c of cases) names.add(c.assignedDoctor);
    if (state?.doctor.name) names.add(state.doctor.name);
    return Array.from(names);
  }, [cases, state]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cases
      .filter((c) => {
        const isArchived = Boolean(c.archivedAt);
        if (activeTab === "archived") return isArchived;
        if (isArchived) return false;
        if (activeTab === "today") {
          const hasToday = visits.some((v) => v.caseId === c.id && v.date === todayISO);
          if (!hasToday) return false;
        } else if (activeTab === "new") {
          if (todayISO && c.firstConsultationDate !== todayISO) return false;
        } else if (activeTab === "followups") {
          if (c.visitIds.length <= 1) return false;
        } else if (activeTab === "drafts") {
          if (c.status !== "Draft" && c.status !== "In Progress") return false;
        } else if (activeTab === "followups-due") {
          if (!c.nextFollowUpDate || (todayISO && c.nextFollowUpDate > todayISO)) return false;
        }

        if (modeFilter !== "All" && c.defaultMode !== modeFilter) return false;
        if (categoryFilter !== "All" && c.category !== categoryFilter) return false;
        if (statusFilter !== "All" && c.status !== statusFilter) return false;
        if (doctorFilter !== "All" && c.assignedDoctor !== doctorFilter) return false;
        if (dateFrom && c.latestConsultationDate < dateFrom) return false;
        if (dateTo && c.latestConsultationDate > dateTo) return false;

        if (!q) return true;
        return (
          c.id.toLowerCase().includes(q) ||
          c.caseNumber.toLowerCase().includes(q) ||
          c.patientName.toLowerCase().includes(q) ||
          c.patientId.toLowerCase().includes(q) ||
          (c.primaryComplaint?.toLowerCase().includes(q) ?? false) ||
          (c.primaryDiagnosis?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        if (sortBy === "oldest") return a.latestConsultationDate.localeCompare(b.latestConsultationDate);
        if (sortBy === "patient") return a.patientName.localeCompare(b.patientName);
        if (sortBy === "visits") return b.visitIds.length - a.visitIds.length;
        return b.latestConsultationDate.localeCompare(a.latestConsultationDate) || b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [
    cases,
    visits,
    todayISO,
    activeTab,
    query,
    modeFilter,
    categoryFilter,
    statusFilter,
    doctorFilter,
    dateFrom,
    dateTo,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleExportCsv = () => {
    const csv = buildCasesCsv(filtered, visits);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aastha-case-papers-${todayISO || "export"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setToastMsg("Exported case directory CSV (internal doctor notes excluded).");
  };

  if (!ready || !state || !metrics) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-20 rounded-[14px]" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[104px] rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-[420px] rounded-[14px]" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        icon={FileText}
        title="Case Papers"
        description="Manage patient consultations, clinical records and treatment history."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={Search}
              onClick={() => searchRef.current?.focus()}
            >
              Search
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={Download}
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
            >
              Export
            </Button>
            <Link
              href="/admin/cases/templates"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#dce3e1] bg-white px-3 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f6f8fa]"
            >
              <LayoutTemplate className="size-3.5" aria-hidden="true" />
              <span>Templates</span>
            </Link>
            <Link
              href="/admin/cases/new"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#046c4b] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#03553b]"
            >
              <FilePlus2 className="size-3.5" aria-hidden="true" />
              <span>New Case</span>
            </Link>
          </div>
        }
      />

      {toastMsg && (
        <div
          role="status"
          className="flex items-center justify-between rounded-xl border border-[#cce4d9] bg-[#edf6f2] px-4 py-2.5 text-[13px] font-medium text-[#046c4b]"
        >
          <span>{toastMsg}</span>
          <button type="button" onClick={() => setToastMsg(null)} aria-label="Dismiss notification">
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Clickable Summary Cards (unique cases vs visits) */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <button
          type="button"
          onClick={() => { setActiveTab("all"); setPage(1); }}
          className={`cursor-pointer rounded-xl text-left ${activeTab === "all" ? "ring-2 ring-[#046c4b]/30" : ""}`}
        >
          <StatCard label="Total Cases" value={metrics.totalCases} meta={`${metrics.totalVisits} total visits`} icon={FileText} />
        </button>
        <button
          type="button"
          onClick={() => { setActiveTab("today"); setPage(1); }}
          className={`cursor-pointer rounded-xl text-left ${activeTab === "today" ? "ring-2 ring-[#046c4b]/30" : ""}`}
        >
          <StatCard label="Today's Consultations" value={metrics.todaysConsultations} meta="Individual visits" icon={Stethoscope} />
        </button>
        <button
          type="button"
          onClick={() => { setActiveTab("new"); setPage(1); }}
          className={`cursor-pointer rounded-xl text-left ${activeTab === "new" ? "ring-2 ring-[#046c4b]/30" : ""}`}
        >
          <StatCard label="New Cases" value={metrics.newCases} meta="Initial visits today" icon={FilePlus2} />
        </button>
        <button
          type="button"
          onClick={() => { setActiveTab("followups"); setPage(1); }}
          className={`cursor-pointer rounded-xl text-left ${activeTab === "followups" ? "ring-2 ring-[#046c4b]/30" : ""}`}
        >
          <StatCard label="Follow-up Visits" value={metrics.followUpVisits} meta="Linked repeat visits" icon={RefreshCcw} />
        </button>
        <button
          type="button"
          onClick={() => { setActiveTab("drafts"); setPage(1); }}
          className={`cursor-pointer rounded-xl text-left ${activeTab === "drafts" ? "ring-2 ring-[#046c4b]/30" : ""}`}
        >
          <StatCard label="Draft Cases" value={metrics.draftCases} meta="Awaiting completion" icon={FileEdit} />
        </button>
        <button
          type="button"
          onClick={() => { setActiveTab("followups-due"); setPage(1); }}
          className={`cursor-pointer rounded-xl text-left ${activeTab === "followups-due" ? "ring-2 ring-[#046c4b]/30" : ""}`}
        >
          <StatCard label="Follow-ups Due" value={metrics.followUpsDue} meta="Due or overdue" icon={CalendarClock} />
        </button>
      </div>

      {/* Filters & Search */}
      <div className="space-y-3 rounded-[14px] border border-[#e5e9ec] bg-white p-4">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#eef1f3] pb-3">
          {(
            [
              ["all", "All Cases"],
              ["today", "Today's Cases"],
              ["new", "New Cases"],
              ["followups", "Follow-ups"],
              ["drafts", "Drafts"],
              ["followups-due", "Follow-ups Due"],
              ["archived", "Archived"],
            ] as Array<[QuickTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => { setActiveTab(id); setPage(1); }}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                activeTab === id
                  ? "bg-[#edf6f2] text-[#046c4b]"
                  : "text-[#5c696d] hover:bg-[#f4f7f6]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-[420px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7a878a]" />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(1); }}
              placeholder="Search case #, patient name, ID, complaint, assessment..."
              className="h-9 w-full rounded-lg border border-[#d5dcdf] bg-white pl-9 pr-8 text-[13px] text-[#162123] placeholder:text-[#869296] focus:border-[#046c4b] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7a878a] hover:text-[#162123]"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              options={[
                { value: "latest", label: "Newest First" },
                { value: "oldest", label: "Oldest First" },
                { value: "patient", label: "Patient Name" },
                { value: "visits", label: "Most Visits" },
              ]}
              className="h-9 w-[148px]"
            />
            <Button
              variant="outline"
              size="sm"
              icon={SlidersHorizontal}
              onClick={() => setFiltersOpen((p) => !p)}
            >
              Filters
            </Button>
          </div>
        </div>

        {filtersOpen && (
          <div className="grid grid-cols-1 gap-3 border-t border-[#eef1f3] pt-3 sm:grid-cols-2 lg:grid-cols-6">
            <Select
              value={modeFilter}
              onChange={(e) => { setModeFilter(e.target.value as "All" | ConsultationMode); setPage(1); }}
              options={[
                { value: "All", label: "All Modes" },
                { value: "Quick OPD Case", label: "Quick OPD" },
                { value: "Detailed Homeopathy Case", label: "Detailed Homeopathy" },
                { value: "Follow-up Consultation", label: "Follow-up" },
              ]}
            />
            <Select
              value={categoryFilter}
              onChange={(e) => { setCategoryFilter(e.target.value as "All" | CaseCategory); setPage(1); }}
              options={[
                { value: "All", label: "All Categories" },
                ...CASE_CATEGORIES.map((cat) => ({ value: cat, label: cat })),
              ]}
            />
            <Select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value as "All" | ClinicalCaseStatus); setPage(1); }}
              options={[
                { value: "All", label: "All Statuses" },
                { value: "Draft", label: "Draft" },
                { value: "In Progress", label: "In Progress" },
                { value: "Under Treatment", label: "Under Treatment" },
                { value: "Completed", label: "Completed" },
                { value: "Closed", label: "Closed" },
              ]}
            />
            <Select
              value={doctorFilter}
              onChange={(e) => { setDoctorFilter(e.target.value); setPage(1); }}
              options={[
                { value: "All", label: "All Doctors" },
                ...doctorOptions.map((d) => ({ value: d, label: d })),
              ]}
            />
            <DatePicker
              aria-label="From date"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
            />
            <DatePicker
              aria-label="To date"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
            />
          </div>
        )}
      </div>

      {/* Directory Table */}
      <div className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
        {pageRows.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={FileText}
              title="No matching case papers"
              description="Try clearing your filters or create a new clinical case paper."
              action={
                <Link
                  href="/admin/cases/new"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#046c4b] px-4 text-[13px] font-medium text-white hover:bg-[#03553b]"
                >
                  <FilePlus2 className="size-3.5" />
                  <span>New Case</span>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-[13px]">
              <thead className="border-b border-[#e5e9ec] bg-[#fafbfb] text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#5c696d]">
                <tr>
                  <th className="px-4 py-3">Case #</th>
                  <th className="px-3 py-3">Patient</th>
                  <th className="px-3 py-3">Mode / Category</th>
                  <th className="px-3 py-3">Latest Complaint / Assessment</th>
                  <th className="px-3 py-3">Visits</th>
                  <th className="px-3 py-3">Last Visit</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f3f4]">
                {pageRows.map((c) => {
                  const isDraft = c.status === "Draft" || c.status === "In Progress";
                  return (
                    <tr key={c.id} className="hover:bg-[#f9fbfa]">
                      <td className="px-4 py-3">
                        <Link
                          href={isDraft ? `/admin/cases/${c.id}/edit` : `/admin/cases/${c.id}`}
                          className="font-mono text-[12px] font-semibold text-[#046c4b] hover:underline"
                        >
                          {c.caseNumber}
                        </Link>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <PatientAvatar name={c.patientName} size="sm" />
                          <div className="min-w-0">
                            <Link
                              href={`/admin/patients/${c.patientId}`}
                              className="block truncate font-medium text-[#162123] hover:text-[#046c4b]"
                            >
                              {c.patientName}
                            </Link>
                            <span className="font-mono text-[11px] text-[#6d7a7d]">
                              {c.patientId}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span className="block text-[12.5px] font-medium text-[#2c383b]">
                          {c.defaultMode}
                        </span>
                        <span className="text-[11px] text-[#6d7a7d]">{c.category}</span>
                      </td>
                      <td className="max-w-[240px] px-3 py-3">
                        <p className="truncate font-medium text-[#162123]">
                          {c.primaryDiagnosis || "Pending assessment"}
                        </p>
                        <p className="truncate text-[11.5px] text-[#647175]">
                          {c.primaryComplaint || "—"}
                        </p>
                      </td>
                      <td className="px-3 py-3 font-mono text-[12.5px] font-semibold text-[#162123] tabular-nums">
                        {c.visitIds.length}
                      </td>
                      <td className="px-3 py-3 text-[12.5px] text-[#475458] tabular-nums whitespace-nowrap">
                        {formatDate(c.latestConsultationDate)}
                        {c.nextFollowUpDate && (
                          <span className="block text-[11px] text-[#046c4b]">
                            FU: {formatDate(c.nextFollowUpDate)}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/admin/cases/${c.id}`}
                            title="View Case"
                            className="grid size-7 place-items-center rounded-md border border-[#d5dcdf] text-[#475458] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                          >
                            <Eye className="size-3.5" />
                          </Link>
                          {!c.archivedAt && (
                            <>
                              <Link
                                href={`/admin/cases/${c.id}/edit`}
                                title="Edit / Resume"
                                className="grid size-7 place-items-center rounded-md border border-[#d5dcdf] text-[#475458] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                              >
                                <FileEdit className="size-3.5" />
                              </Link>
                              <Link
                                href={`/admin/cases/${c.id}/follow-up`}
                                title="Start Follow-up"
                                className="grid size-7 place-items-center rounded-md border border-[#d5dcdf] text-[#475458] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                              >
                                <RefreshCcw className="size-3.5" />
                              </Link>
                            </>
                          )}
                          <Link
                            href={`/admin/cases/${c.id}/print`}
                            title="Print Case Paper"
                            className="grid size-7 place-items-center rounded-md border border-[#d5dcdf] text-[#475458] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                          >
                            <Printer className="size-3.5" />
                          </Link>
                          {c.archivedAt ? (
                            <button
                              type="button"
                              title="Restore Case"
                              onClick={() => {
                                clinicActions.restoreClinicalCase(c.id);
                                setToastMsg(`Restored ${c.caseNumber}.`);
                              }}
                              className="grid size-7 cursor-pointer place-items-center rounded-md border border-[#cce4d9] text-[#046c4b] hover:bg-[#edf6f2]"
                            >
                              <RotateCcw className="size-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              title="Archive Case"
                              onClick={() => setArchiveTargetId(c.id)}
                              className="grid size-7 cursor-pointer place-items-center rounded-md border border-[#fecdca] text-[#b42318] hover:bg-[#fef2f2]"
                            >
                              <Archive className="size-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#eef1f3] px-4 py-3 text-[12.5px] text-[#526063]">
            <span>
              Page {safePage} of {totalPages} ({filtered.length} cases)
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(archiveTargetId)}
        tone="danger"
        title="Archive case paper?"
        description="Archived cases are hidden from the active directory but remain preserved in the audit history and can be restored anytime."
        confirmLabel="Archive Case"
        cancelLabel="Cancel"
        onCancel={() => setArchiveTargetId(null)}
        onConfirm={() => {
          if (archiveTargetId) {
            clinicActions.archiveClinicalCase(archiveTargetId);
            setToastMsg("Case paper archived.");
          }
          setArchiveTargetId(null);
        }}
      />
    </div>
  );
}
