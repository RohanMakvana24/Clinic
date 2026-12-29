"use client";

import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileCheck2,
  FileText,
  FlaskConical,
  FolderOpen,
  LayoutGrid,
  List,
  Pill,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { DocumentThumbnail } from "@/components/admin/documents/DocumentThumbnail";
import { DocumentUploadModal } from "@/components/admin/documents/DocumentUploadModal";
import { DocumentViewerModal } from "@/components/admin/documents/DocumentViewerModal";
import {
  Button,
  ConfirmDialog,
  DatePicker,
  EmptyState,
  Input,
  Select,
  Skeleton,
} from "@/components/admin/ui";
import {
  DOCUMENT_CATEGORIES,
  deleteDocumentBlob,
  downloadPatientDocument,
  isLabCategory,
  isPrescriptionDocCategory,
} from "@/lib/admin-doc-db";
import { formatDate } from "@/lib/admin-format";
import type { PatientDocument } from "@/lib/admin-types";

const VIEW_PREF_KEY = "aastha_central_docs_view_v1";

function subscribeViewPref(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === VIEW_PREF_KEY) cb();
  };
  const onCustom = () => cb();
  window.addEventListener("storage", onStorage);
  window.addEventListener("aastha-central-docs-view-change", onCustom);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("aastha-central-docs-view-change", onCustom);
  };
}

function getViewPrefSnapshot(): "grid" | "list" {
  try {
    return window.localStorage.getItem(VIEW_PREF_KEY) === "list"
      ? "list"
      : "grid";
  } catch {
    return "grid";
  }
}

function setViewPref(mode: "grid" | "list") {
  try {
    window.localStorage.setItem(VIEW_PREF_KEY, mode);
    window.dispatchEvent(new Event("aastha-central-docs-view-change"));
  } catch {
    // ignore storage errors
  }
}

type SortOption = "newest" | "oldest" | "title_asc" | "patient_asc" | "size_desc";
type QuickFilter = "ALL" | "LABS" | "PRESCRIPTIONS" | "THIS_MONTH";

function DocumentsSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[88px] rounded-[14px]" />
        ))}
      </div>
      <Skeleton className="h-[68px] rounded-[14px]" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-[240px] rounded-[14px]" />
        ))}
      </div>
    </div>
  );
}

export function CentralDocumentsClient() {
  const { state, ready, actions } = useClinicStore();
  const { notify } = useAdminActions();

  const viewMode = useSyncExternalStore(
    subscribeViewPref,
    getViewPrefSnapshot,
    () => "grid",
  );

  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [pageSize, setPageSize] = useState(12);
  const [page, setPage] = useState(1);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [viewerDocId, setViewerDocId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PatientDocument | null>(null);

  const patientNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of state?.patients ?? []) {
      map.set(p.id, p.name);
    }
    return map;
  }, [state]);

  const currentMonthPrefix = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }, []);

  const allDocs = useMemo(() => state?.documents ?? [], [state]);

  const summary = useMemo(() => {
    let labs = 0;
    let prescriptions = 0;
    let thisMonth = 0;
    for (const d of allDocs) {
      if (isLabCategory(d.category)) labs++;
      if (isPrescriptionDocCategory(d.category)) prescriptions++;
      const refDate = (d.uploadedAt ?? d.date).slice(0, 7);
      if (refDate === currentMonthPrefix) thisMonth++;
    }
    return {
      total: allDocs.length,
      labs,
      prescriptions,
      thisMonth,
    };
  }, [allDocs, currentMonthPrefix]);

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();

    const list = allDocs.filter((doc) => {
      if (quickFilter === "LABS" && !isLabCategory(doc.category)) return false;
      if (
        quickFilter === "PRESCRIPTIONS" &&
        !isPrescriptionDocCategory(doc.category)
      ) {
        return false;
      }
      if (
        quickFilter === "THIS_MONTH" &&
        (doc.uploadedAt ?? doc.date).slice(0, 7) !== currentMonthPrefix
      ) {
        return false;
      }
      if (categoryFilter !== "ALL" && doc.category !== categoryFilter) {
        return false;
      }
      if (dateFrom && doc.date < dateFrom) return false;
      if (dateTo && doc.date > dateTo) return false;
      if (q) {
        const pName = (
          patientNameMap.get(doc.patientId) ?? doc.patientName ?? ""
        ).toLowerCase();
        const hay = [
          doc.id,
          doc.patientId,
          pName,
          doc.name,
          doc.fileName ?? "",
          doc.category,
          doc.labName ?? "",
          doc.uploadedBy,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      switch (sortBy) {
        case "oldest":
          return a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
        case "title_asc":
          return a.name.localeCompare(b.name);
        case "patient_asc": {
          const pa = patientNameMap.get(a.patientId) ?? a.patientName ?? a.patientId;
          const pb = patientNameMap.get(b.patientId) ?? b.patientName ?? b.patientId;
          return pa.localeCompare(pb);
        }
        case "size_desc":
          return (b.sizeBytes ?? 0) - (a.sizeBytes ?? 0);
        case "newest":
        default:
          return b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
      }
    });

    return list;
  }, [
    allDocs,
    quickFilter,
    categoryFilter,
    dateFrom,
    dateTo,
    query,
    sortBy,
    patientNameMap,
    currentMonthPrefix,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredDocs.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageDocs = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredDocs.slice(start, start + pageSize);
  }, [filteredDocs, safePage, pageSize]);

  const viewerIndex = viewerDocId
    ? filteredDocs.findIndex((d) => d.id === viewerDocId)
    : -1;

  const hasFilters =
    Boolean(query.trim()) ||
    categoryFilter !== "ALL" ||
    quickFilter !== "ALL" ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const resetFilters = () => {
    setQuery("");
    setCategoryFilter("ALL");
    setQuickFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };

  const resolvePatientName = (pid: string) =>
    patientNameMap.get(pid) ??
    allDocs.find((d) => d.patientId === pid)?.patientName ??
    pid;

  const handleDelete = (doc: PatientDocument) => {
    if (doc.blobKey) {
      void deleteDocumentBlob(doc.blobKey).catch(() => {});
    }
    actions.deleteDocument(doc.id);
    notify(`Removed "${doc.name}" (${doc.id})`, "info");
  };

  if (!ready || !state) {
    return <DocumentsSkeleton />;
  }

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold leading-[1.2] tracking-[-0.025em] text-[#162123]">
            Medical Documents
          </h1>
          <p className="mt-1 text-[13px] text-[#647175]">
            Central archive of patient lab reports, diagnostic scans, prescriptions,
            and clinical certificates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Link href="/admin/certificates">
            <Button variant="secondary" icon={FileCheck2} className="h-9">
              Certificates &amp; Letters
            </Button>
          </Link>
          <Button
            icon={Upload}
            onClick={() => setUploadOpen(true)}
            className="h-9"
          >
            Upload Document
          </Button>
        </div>
      </header>

      {/* 4 Summary Cards */}
      <section aria-label="Document summary statistics">
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => {
              setQuickFilter("ALL");
              setPage(1);
            }}
            className={`cursor-pointer rounded-[14px] border bg-white p-4 text-left transition-colors ${
              quickFilter === "ALL"
                ? "border-[#046c4b] ring-1 ring-[#046c4b]/15"
                : "border-[#e5e9ec] hover:border-[#b9d4c9]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] font-medium text-[#647175]">
                Total Documents
              </p>
              <span className="grid size-8 place-items-center rounded-lg bg-[#edf6f2] text-[#046c4b]">
                <FolderOpen className="size-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-[24px] font-semibold leading-none tracking-[-0.025em] text-[#162123] tabular-nums">
              {summary.total}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setQuickFilter((prev) => (prev === "LABS" ? "ALL" : "LABS"));
              setCategoryFilter("ALL");
              setPage(1);
            }}
            className={`cursor-pointer rounded-[14px] border bg-white p-4 text-left transition-colors ${
              quickFilter === "LABS"
                ? "border-[#0e7490] ring-1 ring-[#0e7490]/15"
                : "border-[#e5e9ec] hover:border-[#a5f3fc]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] font-medium text-[#647175]">
                Lab Reports
              </p>
              <span className="grid size-8 place-items-center rounded-lg bg-[#ecfeff] text-[#0e7490]">
                <FlaskConical className="size-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-[24px] font-semibold leading-none tracking-[-0.025em] text-[#162123] tabular-nums">
              {summary.labs}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setQuickFilter((prev) =>
                prev === "PRESCRIPTIONS" ? "ALL" : "PRESCRIPTIONS",
              );
              setCategoryFilter("ALL");
              setPage(1);
            }}
            className={`cursor-pointer rounded-[14px] border bg-white p-4 text-left transition-colors ${
              quickFilter === "PRESCRIPTIONS"
                ? "border-[#3730a3] ring-1 ring-[#3730a3]/15"
                : "border-[#e5e9ec] hover:border-[#c7d2fe]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] font-medium text-[#647175]">
                Prescriptions
              </p>
              <span className="grid size-8 place-items-center rounded-lg bg-[#eef2ff] text-[#3730a3]">
                <Pill className="size-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-[24px] font-semibold leading-none tracking-[-0.025em] text-[#162123] tabular-nums">
              {summary.prescriptions}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setQuickFilter((prev) =>
                prev === "THIS_MONTH" ? "ALL" : "THIS_MONTH",
              );
              setCategoryFilter("ALL");
              setPage(1);
            }}
            className={`cursor-pointer rounded-[14px] border bg-white p-4 text-left transition-colors ${
              quickFilter === "THIS_MONTH"
                ? "border-[#b45309] ring-1 ring-[#b45309]/15"
                : "border-[#e5e9ec] hover:border-[#fde68a]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] font-medium text-[#647175]">
                Documents Added This Month
              </p>
              <span className="grid size-8 place-items-center rounded-lg bg-[#fffbeb] text-[#b45309]">
                <CalendarPlus className="size-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-[24px] font-semibold leading-none tracking-[-0.025em] text-[#162123] tabular-nums">
              {summary.thisMonth}
            </p>
          </button>
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[minmax(240px,1.5fr)_190px_155px_155px_160px_auto]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7a878a]"
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search patient name, ID, document title or lab..."
              className="pl-9"
              aria-label="Search medical documents"
            />
          </div>

          <Select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setQuickFilter("ALL");
              setPage(1);
            }}
            aria-label="Filter by document category"
            options={[
              { value: "ALL", label: "All Categories" },
              ...DOCUMENT_CATEGORIES.map((cat) => ({ value: cat, label: cat })),
            ]}
          />

          <DatePicker
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            aria-label="Filter from date"
          />

          <DatePicker
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            aria-label="Filter to date"
          />

          <Select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as SortOption);
              setPage(1);
            }}
            aria-label="Sort documents"
            options={[
              { value: "newest", label: "Newest First" },
              { value: "oldest", label: "Oldest First" },
              { value: "title_asc", label: "Title (A–Z)" },
              { value: "patient_asc", label: "Patient (A–Z)" },
              { value: "size_desc", label: "Largest File" },
            ]}
          />

          <div className="flex items-center justify-end gap-2">
            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                icon={RotateCcw}
                onClick={resetFilters}
                className="h-9"
              >
                Reset
              </Button>
            )}
            <div
              className="inline-flex h-9 items-center rounded-lg border border-[#d5dcdf] bg-[#f7faf9] p-0.5"
              role="group"
              aria-label="View layout"
            >
              <button
                type="button"
                onClick={() => setViewPref("grid")}
                aria-pressed={viewMode === "grid"}
                aria-label="Grid view"
                className={`grid size-8 cursor-pointer place-items-center rounded-md transition-colors ${
                  viewMode === "grid"
                    ? "bg-white text-[#046c4b] shadow-sm"
                    : "text-[#647175] hover:text-[#162123]"
                }`}
              >
                <LayoutGrid className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setViewPref("list")}
                aria-pressed={viewMode === "list"}
                aria-label="List view"
                className={`grid size-8 cursor-pointer place-items-center rounded-md transition-colors ${
                  viewMode === "list"
                    ? "bg-white text-[#046c4b] shadow-sm"
                    : "text-[#647175] hover:text-[#162123]"
                }`}
              >
                <List className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Results */}
      {filteredDocs.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No documents found"
          description="Try adjusting your search query, category filter, or date range — or upload a new patient document."
          action={
            hasFilters ? (
              <Button variant="outline" size="sm" icon={RotateCcw} onClick={resetFilters}>
                Clear Filters
              </Button>
            ) : (
              <Button size="sm" icon={Upload} onClick={() => setUploadOpen(true)}>
                Upload Document
              </Button>
            )
          }
        />
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {pageDocs.map((doc) => {
            const pName = resolvePatientName(doc.patientId);
            return (
              <article
                key={doc.id}
                className="flex flex-col overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white transition-colors hover:border-[#b9d4c9]"
              >
                <button
                  type="button"
                  onClick={() => setViewerDocId(doc.id)}
                  className="relative aspect-[4/3] w-full cursor-pointer overflow-hidden border-b border-[#edf1f2] bg-[#f4f7f6] text-left"
                >
                  <DocumentThumbnail doc={doc} patientName={pName} />
                  <span className="absolute right-2 top-2 rounded-md border border-white/60 bg-[#162123]/75 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                    {doc.fileType}
                  </span>
                </button>

                <div className="flex flex-1 flex-col p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-md border border-[#e2e8e6] bg-[#f4f7f6] px-2 py-0.5 text-[10.5px] font-semibold text-[#2c383b]">
                      {doc.category}
                    </span>
                    <span className="text-[11px] font-medium text-[#6d7a7d] tabular-nums">
                      {doc.sizeLabel}
                    </span>
                  </div>

                  <h3 className="mt-2 line-clamp-1 text-[13.5px] font-semibold text-[#162123]">
                    {doc.name}
                  </h3>

                  <Link
                    href={`/admin/patients/${doc.patientId}`}
                    className="mt-1 inline-flex w-fit max-w-full items-center gap-1 truncate text-[12px] font-medium text-[#046c4b] hover:underline"
                  >
                    <span className="truncate">{pName}</span>
                    <span className="shrink-0 font-mono text-[10.5px] text-[#6d7a7d]">
                      ({doc.patientId})
                    </span>
                  </Link>

                  {doc.labName && (
                    <p className="mt-0.5 truncate text-[11.5px] text-[#647175]">
                      {doc.labName}
                    </p>
                  )}

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#f0f3f4] pt-3">
                    <span className="text-[11.5px] text-[#647175] tabular-nums">
                      {formatDate(doc.date)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setViewerDocId(doc.id)}
                        aria-label={`View ${doc.name}`}
                        className="grid size-7 cursor-pointer place-items-center rounded-md text-[#046c4b] hover:bg-[#edf6f2]"
                      >
                        <Eye className="size-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void downloadPatientDocument(doc, pName)}
                        aria-label={`Download ${doc.name}`}
                        className="grid size-7 cursor-pointer place-items-center rounded-md text-[#475458] hover:bg-[#f3f6f5]"
                      >
                        <Download className="size-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(doc)}
                        aria-label={`Delete ${doc.name}`}
                        className="grid size-7 cursor-pointer place-items-center rounded-md text-[#7a878a] hover:bg-[#fef2f2] hover:text-[#b42318]"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-[13px]">
              <thead className="border-b border-[#e5e9ec] bg-[#fafbfb] text-[11.5px] font-semibold text-[#647175]">
                <tr>
                  <th className="px-5 py-3">Document</th>
                  <th className="px-3 py-3">Patient</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Laboratory / Source</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Size</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f3f4]">
                {pageDocs.map((doc) => {
                  const pName = resolvePatientName(doc.patientId);
                  return (
                    <tr key={doc.id} className="hover:bg-[#f7faf9]">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setViewerDocId(doc.id)}
                            className="h-10 w-12 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[#e5e9ec] bg-[#f4f7f6]"
                            aria-label={`Preview ${doc.name}`}
                          >
                            <DocumentThumbnail doc={doc} patientName={pName} />
                          </button>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setViewerDocId(doc.id)}
                              className="cursor-pointer truncate text-left font-semibold text-[#162123] hover:text-[#046c4b]"
                            >
                              {doc.name}
                            </button>
                            <p className="truncate font-mono text-[11px] text-[#6d7a7d]">
                              {doc.fileName || doc.id}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <Link
                          href={`/admin/patients/${doc.patientId}`}
                          className="font-medium text-[#046c4b] hover:underline"
                        >
                          {pName}
                        </Link>
                        <p className="font-mono text-[11px] text-[#6d7a7d]">
                          {doc.patientId}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <span className="whitespace-nowrap rounded-md border border-[#e2e8e6] bg-[#f4f7f6] px-2 py-0.5 text-[11.5px] font-medium text-[#2c383b]">
                          {doc.category}
                        </span>
                      </td>
                      <td className="max-w-[200px] truncate px-3 py-3 text-[#475458]">
                        {doc.labName || doc.uploadedBy}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 tabular-nums text-[#475458]">
                        {formatDate(doc.date)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-[#475458]">
                        <span className="font-mono text-[11.5px] font-semibold">
                          {doc.fileType}
                        </span>{" "}
                        · {doc.sizeLabel}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            icon={Eye}
                            onClick={() => setViewerDocId(doc.id)}
                          >
                            View
                          </Button>
                          <button
                            type="button"
                            onClick={() => void downloadPatientDocument(doc, pName)}
                            aria-label={`Download ${doc.name}`}
                            className="grid size-8 cursor-pointer place-items-center rounded-lg text-[#475458] hover:bg-[#f3f6f5]"
                          >
                            <Download className="size-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(doc)}
                            aria-label={`Delete ${doc.name}`}
                            className="grid size-8 cursor-pointer place-items-center rounded-lg text-[#7a878a] hover:bg-[#fef2f2] hover:text-[#b42318]"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Bar */}
      {filteredDocs.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#e5e9ec] bg-white px-4 py-3 text-[12.5px] text-[#526063]">
          <div className="flex items-center gap-2">
            <span>
              Showing{" "}
              <strong className="text-[#162123]">
                {(safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, filteredDocs.length)}
              </strong>{" "}
              of <strong className="text-[#162123]">{filteredDocs.length}</strong>{" "}
              documents
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span>Per page</span>
              <div className="w-[74px]">
                <Select
                  value={String(pageSize)}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  aria-label="Items per page"
                  options={[
                    { value: "12", label: "12" },
                    { value: "24", label: "24" },
                    { value: "48", label: "48" },
                  ]}
                />
              </div>
            </div>

            <div className="inline-flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                icon={ChevronLeft}
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </Button>
              <span className="px-2 font-medium text-[#162123] tabular-nums">
                {safePage} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <span>Next</span>
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {uploadOpen && (
        <DocumentUploadModal
          uploadedBy={state.doctor.name}
          onClose={() => setUploadOpen(false)}
          onUploaded={(created) => {
            setUploadOpen(false);
            notify(
              `Uploaded ${created.length} document${created.length === 1 ? "" : "s"}`,
            );
          }}
          onError={(msg) => notify(msg, "error")}
        />
      )}

      {/* Full-Screen Viewer */}
      {viewerIndex >= 0 && (
        <DocumentViewerModal
          documents={filteredDocs}
          initialIndex={viewerIndex}
          resolvePatientName={resolvePatientName}
          onClose={() => setViewerDocId(null)}
          onUpdateMetadata={(id, patch) => {
            actions.updateDocument(id, patch);
            notify("Updated document details");
          }}
          onDelete={(id) => {
            const target = allDocs.find((d) => d.id === id);
            if (target) handleDelete(target);
            setViewerDocId(null);
          }}
        />
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        tone="danger"
        title="Delete document?"
        description={
          deleteTarget
            ? `Permanently remove "${deleteTarget.name}" (${deleteTarget.id}) for ${resolvePatientName(deleteTarget.patientId)}?`
            : ""
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) handleDelete(deleteTarget);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
