"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  CalendarClock,
  CheckCircle2,
  Download,
  Eye,
  FileEdit,
  FilePlus2,
  FileText,
  Filter,
  Pill,
  Printer,
  RotateCcw,
  Search,
  Star,
  LayoutTemplate,
} from "lucide-react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Input,
  PageHeader,
  Select,
  StatCard,
  StatusBadge,
} from "@/components/admin/ui";
import {
  buildRxCsv,
  computeRxDirectoryMetrics,
  INSTRUCTION_LANGUAGES,
  RX_CATEGORIES,
} from "@/lib/admin-rx";
import type { DigitalRxStatus, InstructionLanguage, RxCategory } from "@/lib/admin-rx-types";
import { formatDate } from "@/lib/admin-format";
import { getKolkataDateISO } from "@/lib/admin-queue";

type QuickTab = "all" | "today" | "drafts" | "finalized" | "revised" | "cancelled" | "archived";

const PAGE_SIZE = 10;

export function RxDirectoryClient() {
  const router = useRouter();
  const { state, ready, actions } = useClinicStore();
  const { notify } = useAdminActions();

  const [todayISO, setTodayISO] = useState("");
  const [tab, setTab] = useState<QuickTab>("all");
  const [search, setSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"" | RxCategory>("");
  const [statusFilter, setStatusFilter] = useState<"" | DigitalRxStatus>("");
  const [langFilter, setLangFilter] = useState<"" | InstructionLanguage>("");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "patient">("newest");
  const [page, setPage] = useState(1);
  const [archiveTargetId, setArchiveTargetId] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setTodayISO(getKolkataDateISO(Date.now()));
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const prescriptions = useMemo(
    () => state?.digitalPrescriptions ?? [],
    [state],
  );

  const metrics = useMemo(
    () => computeRxDirectoryMetrics(prescriptions, state?.followUps ?? [], todayISO),
    [prescriptions, state, todayISO],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return prescriptions
      .filter((rx) => {
        if (tab === "archived") {
          if (!rx.archivedAt) return false;
        } else {
          if (rx.archivedAt) return false;
        }
        if (tab === "today" && todayISO && rx.date !== todayISO) return false;
        if (tab === "drafts" && rx.status !== "Draft") return false;
        if (tab === "finalized" && rx.status !== "Finalized") return false;
        if (tab === "revised" && rx.status !== "Revised") return false;
        if (tab === "cancelled" && rx.status !== "Cancelled") return false;

        if (categoryFilter && rx.category !== categoryFilter) return false;
        if (statusFilter && rx.status !== statusFilter) return false;
        if (langFilter && rx.printLanguage !== langFilter) return false;
        if (dateFrom && rx.date < dateFrom) return false;
        if (dateTo && rx.date > dateTo) return false;

        if (q) {
          const patient = state?.patients.find((p) => p.id === rx.patientId);
          const medMatch = rx.items.some((i) => i.medicineName.toLowerCase().includes(q));
          const hit =
            rx.prescriptionNumber.toLowerCase().includes(q) ||
            rx.id.toLowerCase().includes(q) ||
            rx.patientName.toLowerCase().includes(q) ||
            rx.patientId.toLowerCase().includes(q) ||
            (patient?.phone.toLowerCase().includes(q) ?? false) ||
            (rx.caseNumber?.toLowerCase().includes(q) ?? false) ||
            (rx.caseId?.toLowerCase().includes(q) ?? false) ||
            (rx.visitId?.toLowerCase().includes(q) ?? false) ||
            medMatch;
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "patient") return a.patientName.localeCompare(b.patientName);
        const ka = `${a.date} ${a.time}`;
        const kb = `${b.date} ${b.time}`;
        return sortBy === "newest" ? (ka < kb ? 1 : -1) : ka > kb ? 1 : -1;
      });
  }, [prescriptions, tab, todayISO, categoryFilter, statusFilter, langFilter, dateFrom, dateTo, search, sortBy, state]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function handleExportCsv() {
    const csv = buildRxCsv(filtered);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `aastha-prescriptions-${todayISO || "export"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify("Exported summary CSV (private internal notes excluded).");
  }

  function handleTabChange(next: QuickTab) {
    setTab(next);
    setPage(1);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        icon={Pill}
        title="Digital Prescriptions"
        description="Create, manage, review, compare, and print patient prescriptions with multilingual instruction labels."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/prescriptions/favorites">
              <Button variant="secondary">
                <Star className="h-3.5 w-3.5" />
                Medicine Library
              </Button>
            </Link>
            <Link href="/admin/prescriptions/templates">
              <Button variant="secondary">
                <LayoutTemplate className="h-3.5 w-3.5" />
                Templates
              </Button>
            </Link>
            <Button variant="secondary" onClick={handleExportCsv}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
            <Link href="/admin/prescriptions/new">
              <Button>
                <FilePlus2 className="h-3.5 w-3.5" />
                New Prescription
              </Button>
            </Link>
          </div>
        }
      />

      {/* Summary Cards — click to filter */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <button type="button" onClick={() => handleTabChange("all")} className="text-left">
          <StatCard label="Total Active Rx" value={metrics.total} icon={FileText} />
        </button>
        <button type="button" onClick={() => handleTabChange("today")} className="text-left">
          <StatCard label="Issued Today" value={metrics.today} icon={Pill} />
        </button>
        <button type="button" onClick={() => handleTabChange("drafts")} className="text-left">
          <StatCard label="Open Drafts" value={metrics.drafts} icon={FileEdit} />
        </button>
        <button type="button" onClick={() => handleTabChange("finalized")} className="text-left">
          <StatCard label="Finalized / Revised" value={metrics.finalized} icon={CheckCircle2} />
        </button>
        <button
          type="button"
          onClick={() => router.push("/admin/follow-ups")}
          className="col-span-2 text-left lg:col-span-1"
        >
          <StatCard label="Follow-ups Due" value={metrics.followUpsDue} icon={CalendarClock} />
        </button>
      </div>

      {/* Tabs + Search + Filter Bar */}
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-[10px] bg-[#f2f6f7] p-1">
            {(
              [
                ["all", "All"],
                ["today", "Today"],
                ["drafts", "Drafts"],
                ["finalized", "Finalized"],
                ["revised", "Revised"],
                ["cancelled", "Cancelled"],
                ["archived", "Archived"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleTabChange(key)}
                className={`rounded-[7px] px-3 py-1.5 text-[12px] font-semibold transition ${
                  tab === key
                    ? "bg-white text-[#0c4f49] shadow-sm"
                    : "text-[#586a73] hover:text-[#111e24]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-64 max-w-full">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#8a979e]" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search Rx #, patient, phone, medicine..."
                className="pl-8"
              />
            </div>
            <Button variant="secondary" onClick={() => setShowFilters((v) => !v)}>
              <Filter className="h-3.5 w-3.5" />
              Filters
            </Button>
          </div>
        </div>

        {showFilters && (
          <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-[#e5e9ec] pt-3 sm:grid-cols-6">
            <Select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as "" | RxCategory);
                setPage(1);
              }}
            >
              <option value="">All Categories</option>
              {RX_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "" | DigitalRxStatus);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              {["Draft", "Finalized", "Revised", "Cancelled", "Archived"].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
            <Select
              value={langFilter}
              onChange={(e) => {
                setLangFilter(e.target.value as "" | InstructionLanguage);
                setPage(1);
              }}
            >
              <option value="">All Languages</option>
              {INSTRUCTION_LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </Select>
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              aria-label="From date"
            />
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              aria-label="To date"
            />
            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "newest" | "oldest" | "patient")}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="patient">Patient name (A–Z)</option>
            </Select>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
        {!ready ? (
          <div className="p-8 text-center text-[13px] text-[#64747d]">
            Loading prescriptions...
          </div>
        ) : pageRows.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Pill}
              title="No matching prescriptions"
              description="Adjust your search/filters or create a new digital prescription."
              action={
                <Link href="/admin/prescriptions/new">
                  <Button>
                    <FilePlus2 className="h-3.5 w-3.5" />
                    New Prescription
                  </Button>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[13px]">
              <thead className="border-b border-[#e5e9ec] bg-[#f8fafb] text-[11px] font-bold uppercase tracking-wider text-[#64747d]">
                <tr>
                  <th className="px-4 py-3">Rx Number</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Case / Visit</th>
                  <th className="px-4 py-3">Category / Lang</th>
                  <th className="px-4 py-3">Medicines</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((rx) => (
                  <tr
                    key={rx.id}
                    className="border-b border-[#eef2f4] last:border-b-0 hover:bg-[#fafcfd]"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/prescriptions/${rx.id}`}
                        className="font-semibold text-[#0f766e] hover:underline"
                      >
                        {rx.prescriptionNumber}
                      </Link>
                      {rx.revision > 1 && (
                        <span className="ml-1.5 text-[11px] text-[#64747d]">
                          Rev {rx.revision}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#475861]">
                      <div>{formatDate(rx.date)}</div>
                      {rx.time && <div className="text-[11px] text-[#8a979e]">{rx.time}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/patients/${rx.patientId}`}
                        className="font-semibold text-[#111e24] hover:text-[#0f766e]"
                      >
                        {rx.patientName}
                      </Link>
                      <div className="text-[11px] text-[#64747d]">{rx.patientId}</div>
                    </td>
                    <td className="px-4 py-3 text-[#475861]">
                      {rx.caseId ? (
                        <Link
                          href={`/admin/cases/${rx.caseId}`}
                          className="hover:text-[#0f766e] hover:underline"
                        >
                          {rx.caseNumber || rx.caseId}
                        </Link>
                      ) : (
                        "—"
                      )}
                      {rx.visitNumber ? (
                        <div className="text-[11px] text-[#8a979e]">Visit #{rx.visitNumber}</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-[#475861]">
                      <div>{rx.category}</div>
                      <div className="text-[11px] text-[#8a979e]">{rx.printLanguage}</div>
                    </td>
                    <td className="px-4 py-3 text-[#475861]">
                      {rx.items.length} item{rx.items.length === 1 ? "" : "s"}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={rx.status} showDot />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/admin/prescriptions/${rx.id}`}
                          title="View Details"
                          className="rounded-md p-1.5 text-[#586a73] hover:bg-[#e7f4f2] hover:text-[#0f766e]"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        {rx.status === "Draft" && (
                          <Link
                            href={`/admin/prescriptions/${rx.id}/edit`}
                            title="Continue Editing Draft"
                            className="rounded-md p-1.5 text-[#586a73] hover:bg-[#e7f4f2] hover:text-[#0f766e]"
                          >
                            <FileEdit className="h-4 w-4" />
                          </Link>
                        )}
                        <Link
                          href={`/admin/prescriptions/${rx.id}/print`}
                          title="Print Preview"
                          className="rounded-md p-1.5 text-[#586a73] hover:bg-[#e7f4f2] hover:text-[#0f766e]"
                        >
                          <Printer className="h-4 w-4" />
                        </Link>
                        {rx.archivedAt ? (
                          <button
                            type="button"
                            title="Restore Prescription"
                            onClick={() => {
                              actions.archiveDigitalRx(rx.id, false);
                              notify(`Restored ${rx.prescriptionNumber}.`);
                            }}
                            className="rounded-md p-1.5 text-[#586a73] hover:bg-[#e7f4f2] hover:text-[#0f766e]"
                          >
                            <RotateCcw className="h-4 w-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            title="Archive Prescription"
                            onClick={() => setArchiveTargetId(rx.id)}
                            className="rounded-md p-1.5 text-[#586a73] hover:bg-amber-50 hover:text-amber-700"
                          >
                            <Archive className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {filtered.length > PAGE_SIZE && (
          <div className="flex items-center justify-between border-t border-[#e5e9ec] px-4 py-3 text-[12px] text-[#586a73]">
            <span>
              Showing {(currentPage - 1) * PAGE_SIZE + 1}–
              {Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="font-semibold text-[#111e24]">
                {currentPage} / {totalPages}
              </span>
              <Button
                variant="secondary"
                disabled={currentPage >= totalPages}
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
        onCancel={() => setArchiveTargetId(null)}
        title="Archive Prescription?"
        description="Archived prescriptions stay preserved in the history and can be restored at any time from the Archived tab."
        confirmLabel="Archive"
        onConfirm={() => {
          if (archiveTargetId) {
            actions.archiveDigitalRx(archiveTargetId, true);
            notify("Prescription archived.");
            setArchiveTargetId(null);
          }
        }}
      />
    </div>
  );
}
