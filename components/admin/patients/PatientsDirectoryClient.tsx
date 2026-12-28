"use client";

import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarPlus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FilePlus2,
  LayoutGrid,
  List,
  MoreHorizontal,
  Pencil,
  Printer,
  ReceiptText,
  Search,
  SlidersHorizontal,
  Stethoscope,
  Upload,
  User,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  PatientAvatar,
  Skeleton,
  StatusBadge,
  Tabs,
} from "@/components/admin/ui";
import { formatDate, formatINR } from "@/lib/admin-format";
import {
  computePatientSummaryStats,
  enrichPatients,
  exportPatientsToCSV,
  type EnrichedPatient,
} from "@/lib/admin-patients";
import type { Patient } from "@/lib/admin-types";
import { ImportPatientsModal } from "./ImportPatientsModal";
import { PatientCardPrintModal } from "./PatientCardPrintModal";
import {
  countActiveAdvancedFilters,
  EMPTY_PATIENT_FILTERS,
  PatientFilterDrawer,
  type PatientAdvancedFilters,
} from "./PatientFilterDrawer";

type DirectoryTab =
  | "all"
  | "new"
  | "returning"
  | "followup"
  | "outstanding"
  | "archived";

type SortKey =
  | "id"
  | "name"
  | "age"
  | "lastVisit"
  | "visits"
  | "balance"
  | "createdAt";

type SortDir = "asc" | "desc";
type ViewMode = "table" | "grid";

const VIEW_MODE_KEY = "aastha_patients_view_mode";
const VIEW_MODE_EVENT = "aastha-patients-view-change";

function subscribeViewMode(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === VIEW_MODE_KEY || e.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(VIEW_MODE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(VIEW_MODE_EVENT, callback);
  };
}

function getViewModeSnapshot(): ViewMode {
  if (typeof window === "undefined") return "table";
  try {
    return window.localStorage.getItem(VIEW_MODE_KEY) === "grid"
      ? "grid"
      : "table";
  } catch {
    return "table";
  }
}

function getViewModeServerSnapshot(): ViewMode {
  return "table";
}

function setStoredViewMode(next: ViewMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VIEW_MODE_KEY, next);
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new Event(VIEW_MODE_EVENT));
}

function PatientsSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <Skeleton className="h-7 w-36" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-36 rounded-lg" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[92px] rounded-[14px]" />
        ))}
      </div>
      <Skeleton className="h-[460px] rounded-[14px]" />
    </div>
  );
}

export function PatientsDirectoryClient() {
  const router = useRouter();
  const { state, ready, actions } = useClinicStore();
  const {
    openBookAppointment,
    openPatientDetails,
    openQuickBilling,
    openPrintCenter,
    notify,
  } = useAdminActions();

  const viewMode = useSyncExternalStore(
    subscribeViewMode,
    getViewModeSnapshot,
    getViewModeServerSnapshot,
  );

  const [tab, setTab] = useState<DirectoryTab>("all");
  const [query, setQuery] = useState("");
  const [advFilters, setAdvFilters] = useState<PatientAdvancedFilters>(
    EMPTY_PATIENT_FILTERS,
  );
  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<10 | 25 | 50>(10);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [printTarget, setPrintTarget] = useState<{
    patients: EnrichedPatient[];
    mode: "card" | "list";
  } | null>(null);
  const [archiveConfirm, setArchiveConfirm] = useState<{
    ids: string[];
    action: "archive" | "restore";
    label: string;
  } | null>(null);

  const exportMenuRef = useRef<HTMLDivElement>(null);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportMenuOpen && !openMenuId) return;
    const onMouseDown = (e: MouseEvent) => {
      if (
        exportMenuOpen &&
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setExportMenuOpen(false);
      }
      if (
        openMenuId &&
        actionMenuRef.current &&
        !actionMenuRef.current.contains(e.target as Node)
      ) {
        setOpenMenuId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setExportMenuOpen(false);
        setOpenMenuId(null);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [exportMenuOpen, openMenuId]);

  const enriched = useMemo(
    () => (state ? enrichPatients(state) : []),
    [state],
  );
  const summaryStats = useMemo(
    () => computePatientSummaryStats(enriched),
    [enriched],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const minAge = advFilters.ageMin.trim() ? Number(advFilters.ageMin) : null;
    const maxAge = advFilters.ageMax.trim() ? Number(advFilters.ageMax) : null;

    const list = enriched.filter((p) => {
      // Tab filter
      if (tab === "archived") {
        if (p.status !== "Archived") return false;
      } else {
        if (p.status === "Archived" && advFilters.patientStatus !== "Archived") {
          return false;
        }
        if (tab === "new" && !p.isNewThisMonth) return false;
        if (tab === "returning" && !p.isReturning) return false;
        if (tab === "followup" && !p.hasFollowUpDue) return false;
        if (tab === "outstanding" && p.outstandingBalance <= 0) return false;
      }

      // Instant search
      if (q) {
        const hit =
          p.name.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          p.phone.toLowerCase().includes(q) ||
          (p.email ?? "").toLowerCase().includes(q) ||
          p.area.toLowerCase().includes(q);
        if (!hit) return false;
      }

      // Advanced filters
      if (advFilters.gender && p.gender !== advFilters.gender) return false;
      if (advFilters.bloodGroup && p.bloodGroup !== advFilters.bloodGroup) {
        return false;
      }
      if (minAge !== null && p.age < minAge) return false;
      if (maxAge !== null && p.age > maxAge) return false;
      if (advFilters.regFrom && p.createdAt < advFilters.regFrom) return false;
      if (advFilters.regTo && p.createdAt > advFilters.regTo) return false;
      if (
        advFilters.lastVisitFrom &&
        p.lastVisitResolved < advFilters.lastVisitFrom
      ) {
        return false;
      }
      if (advFilters.lastVisitTo && p.lastVisitResolved > advFilters.lastVisitTo) {
        return false;
      }
      if (
        advFilters.paymentStatus &&
        p.paymentStatus !== advFilters.paymentStatus
      ) {
        return false;
      }
      if (advFilters.patientStatus && p.status !== advFilters.patientStatus) {
        return false;
      }

      return true;
    });

    const mult = sortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sortKey) {
        case "id":
          return a.id.localeCompare(b.id) * mult;
        case "name":
          return a.name.localeCompare(b.name) * mult;
        case "age":
          return (a.age - b.age) * mult;
        case "lastVisit":
          return a.lastVisitResolved.localeCompare(b.lastVisitResolved) * mult;
        case "visits":
          return (a.computedVisits - b.computedVisits) * mult;
        case "balance":
          return (a.outstandingBalance - b.outstandingBalance) * mult;
        case "createdAt":
        default:
          return a.createdAt.localeCompare(b.createdAt) * mult;
      }
    });
  }, [enriched, tab, query, advFilters, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const selectedPatients = useMemo(
    () => enriched.filter((p) => selectedIds.has(p.id)),
    [enriched, selectedIds],
  );
  const hasArchivedSelection = selectedPatients.some(
    (p) => p.status === "Archived",
  );
  const hasActiveSelection = selectedPatients.some(
    (p) => p.status !== "Archived",
  );

  const allPageSelected =
    pageRows.length > 0 && pageRows.every((p) => selectedIds.has(p.id));

  const toggleSelectAllPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        for (const p of pageRows) next.delete(p.id);
      } else {
        for (const p of pageRows) next.add(p.id);
      }
      return next;
    });
  };

  const toggleRowSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "name" || key === "id" ? "asc" : "desc");
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return (
        <ArrowUpDown
          className="size-3.5 text-[#98a3a6]"
          strokeWidth={1.8}
          aria-hidden="true"
        />
      );
    }
    return sortDir === "asc" ? (
      <ArrowUp className="size-3.5 text-[#046c4b]" strokeWidth={2.2} aria-hidden="true" />
    ) : (
      <ArrowDown className="size-3.5 text-[#046c4b]" strokeWidth={2.2} aria-hidden="true" />
    );
  };

  const handleStartConsultation = (patient: EnrichedPatient) => {
    if (!state) return;
    const activeAppt = state.appointments.find(
      (a) =>
        a.patientId === patient.id &&
        a.status !== "Cancelled" &&
        a.status !== "Completed" &&
        a.status !== "No Show",
    );
    if (activeAppt) {
      actions.updateAppointment(activeAppt.id, { status: "In Consultation" });
      const existingToken = state.queueTokens.find(
        (t) =>
          t.appointmentId === activeAppt.id ||
          (t.patientId === patient.id &&
            (t.status === "Waiting" || t.status === "In Consultation")),
      );
      if (existingToken) {
        actions.updateQueueToken(existingToken.id, { status: "In Consultation" });
      } else {
        const now = new Date();
        actions.createQueueToken({
          patientId: patient.id,
          patientName: patient.name,
          appointmentId: activeAppt.id,
          checkedInAt: `${String(now.getHours()).padStart(2, "0")}:${String(
            now.getMinutes(),
          ).padStart(2, "0")}`,
          session: now.getHours() < 15 ? "Morning" : "Evening",
          priority: "Normal",
          status: "In Consultation",
        });
      }
      notify(`Started consultation with ${patient.name}`);
    } else {
      notify(
        `No active appointment for ${patient.name} — opening booking drawer`,
        "info",
      );
      openBookAppointment({ initialPatientId: patient.id });
    }
  };

  const handleConfirmArchive = () => {
    if (!archiveConfirm) return;
    const nextStatus: Patient["status"] =
      archiveConfirm.action === "archive" ? "Archived" : "Active";
    for (const id of archiveConfirm.ids) {
      actions.updatePatient(id, { status: nextStatus });
    }
    setSelectedIds(new Set());
    notify(
      archiveConfirm.action === "archive"
        ? `Archived ${archiveConfirm.ids.length} patient record${archiveConfirm.ids.length === 1 ? "" : "s"}`
        : `Restored ${archiveConfirm.ids.length} patient record${archiveConfirm.ids.length === 1 ? "" : "s"}`,
    );
    setArchiveConfirm(null);
  };

  const handleImportRecords = (
    records: Array<Omit<Patient, "id" | "createdAt" | "totalVisits" | "lastVisit">>,
  ) => {
    for (const rec of records) {
      actions.createPatient(rec);
    }
    notify(
      `Imported ${records.length} patient${records.length === 1 ? "" : "s"} into the directory`,
    );
  };

  const activeAdvCount = countActiveAdvancedFilters(advFilters);
  const activeChips: Array<{ label: string; onRemove: () => void }> = [];
  if (advFilters.gender) {
    activeChips.push({
      label: `Gender: ${advFilters.gender}`,
      onRemove: () => setAdvFilters((p) => ({ ...p, gender: "" })),
    });
  }
  if (advFilters.bloodGroup) {
    activeChips.push({
      label: `Blood: ${advFilters.bloodGroup}`,
      onRemove: () => setAdvFilters((p) => ({ ...p, bloodGroup: "" })),
    });
  }
  if (advFilters.ageMin || advFilters.ageMax) {
    activeChips.push({
      label: `Age: ${advFilters.ageMin || "0"}–${advFilters.ageMax || "120"}`,
      onRemove: () => setAdvFilters((p) => ({ ...p, ageMin: "", ageMax: "" })),
    });
  }
  if (advFilters.regFrom || advFilters.regTo) {
    activeChips.push({
      label: `Reg: ${advFilters.regFrom || "…"} to ${advFilters.regTo || "…"}`,
      onRemove: () => setAdvFilters((p) => ({ ...p, regFrom: "", regTo: "" })),
    });
  }
  if (advFilters.lastVisitFrom || advFilters.lastVisitTo) {
    activeChips.push({
      label: `Visit: ${advFilters.lastVisitFrom || "…"} to ${advFilters.lastVisitTo || "…"}`,
      onRemove: () =>
        setAdvFilters((p) => ({ ...p, lastVisitFrom: "", lastVisitTo: "" })),
    });
  }
  if (advFilters.paymentStatus) {
    activeChips.push({
      label: `Payment: ${advFilters.paymentStatus}`,
      onRemove: () => setAdvFilters((p) => ({ ...p, paymentStatus: "" })),
    });
  }
  if (advFilters.patientStatus) {
    activeChips.push({
      label: `Status: ${advFilters.patientStatus}`,
      onRemove: () => setAdvFilters((p) => ({ ...p, patientStatus: "" })),
    });
  }

  const clearAllFilters = () => {
    setQuery("");
    setTab("all");
    setAdvFilters(EMPTY_PATIENT_FILTERS);
    setPage(1);
  };

  if (!ready || !state) {
    return <PatientsSkeleton />;
  }

  return (
    <div className="space-y-5">
      {/* 1. Page Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[24px] font-semibold leading-[1.18] tracking-[-0.028em] text-[#162123] sm:text-[26px]">
            Patients
          </h1>
          <p className="mt-1 text-[14px] text-[#5c696d]">
            Manage patient records, visits and medical information.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Export dropdown */}
          <div ref={exportMenuRef} className="relative">
            <Button
              variant="outline"
              size="sm"
              icon={Download}
              onClick={() => setExportMenuOpen((prev) => !prev)}
              className="h-9"
            >
              <span>Export</span>
              <ChevronDown className="size-3.5 opacity-75" aria-hidden="true" />
            </Button>
            {exportMenuOpen && (
              <div
                role="menu"
                className="admin-popover absolute right-0 top-[calc(100%+6px)] z-30 w-[210px] rounded-xl border border-[#dce3e1] bg-white p-1.5 shadow-[0_14px_34px_-12px_rgb(2_59_41/0.24)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    exportPatientsToCSV("aastha-patients-filtered.csv", filtered);
                    notify(`Exported ${filtered.length} filtered patients`);
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium text-[#2c383b] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                >
                  <Download className="size-3.5" aria-hidden="true" />
                  <span>Export Filtered CSV ({filtered.length})</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    exportPatientsToCSV("aastha-patients-all.csv", enriched);
                    notify(`Exported all ${enriched.length} patients`);
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium text-[#2c383b] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                >
                  <Download className="size-3.5" aria-hidden="true" />
                  <span>Export All CSV ({enriched.length})</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    setPrintTarget({ patients: filtered, mode: "list" });
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                >
                  <Printer className="size-3.5" aria-hidden="true" />
                  <span>Print Current List</span>
                </button>
              </div>
            )}
          </div>

          <Button
            variant="outline"
            size="sm"
            icon={Upload}
            onClick={() => setImportModalOpen(true)}
            className="h-9"
          >
            Import Patients
          </Button>

          <Button
            size="sm"
            icon={UserPlus}
            onClick={() => router.push("/admin/patients/new")}
            className="h-9 px-4"
          >
            Register Patient
          </Button>
        </div>
      </header>

      {/* 2. Four Clickable Summary Cards */}
      <section aria-label="Patient summary metrics">
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          {[
            {
              label: "Total Patients",
              value: summaryStats.total,
              sub: `${summaryStats.archived} archived`,
              icon: Users,
              accentBg: "#edf6f2",
              accentColor: "#046c4b",
              targetTab: "all" as DirectoryTab,
            },
            {
              label: "New Patients This Month",
              value: summaryStats.newThisMonth,
              sub: "Registered this month",
              icon: UserPlus,
              accentBg: "#eff6ff",
              accentColor: "#1d4ed8",
              targetTab: "new" as DirectoryTab,
            },
            {
              label: "Returning Patients",
              value: summaryStats.returning,
              sub: "More than 1 visit",
              icon: UserCheck,
              accentBg: "#ecfdf5",
              accentColor: "#0f766e",
              targetTab: "returning" as DirectoryTab,
            },
            {
              label: "With Outstanding Balance",
              value: summaryStats.withOutstanding,
              sub: "Open invoice balance",
              icon: Wallet,
              accentBg: "#fef2f2",
              accentColor: "#b42318",
              targetTab: "outstanding" as DirectoryTab,
            },
          ].map((card) => {
            const Icon = card.icon;
            const active = tab === card.targetTab;
            return (
              <button
                key={card.label}
                type="button"
                onClick={() => {
                  setTab(card.targetTab);
                  setPage(1);
                }}
                className={`group flex cursor-pointer items-start justify-between gap-3 rounded-[14px] border bg-white p-4 text-left transition-all ${
                  active
                    ? "border-[#046c4b] ring-1 ring-[#046c4b]/20"
                    : "border-[#e5e9ec] hover:border-[#b9d4c9]"
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-medium text-[#5c696d]">
                    {card.label}
                  </p>
                  <p className="mt-2 text-[26px] font-semibold leading-none tracking-[-0.03em] text-[#162123] tabular-nums">
                    {card.value}
                  </p>
                  <p className="mt-1.5 truncate text-[11.5px] text-[#6d7a7d]">
                    {card.sub}
                  </p>
                </div>
                <span
                  style={{
                    backgroundColor: card.accentBg,
                    color: card.accentColor,
                  }}
                  className="grid size-9 shrink-0 place-items-center rounded-lg"
                >
                  <Icon className="size-4" strokeWidth={1.9} aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Main Directory Surface */}
      <section className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
        {/* Tabs row */}
        <div className="overflow-x-auto border-b border-[#eef1f3] px-5 pt-3">
          <Tabs
            variant="underline"
            activeId={tab}
            onChange={(id) => {
              setTab(id as DirectoryTab);
              setPage(1);
            }}
            items={[
              { id: "all", label: "All Patients", count: summaryStats.total },
              { id: "new", label: "New Patients", count: summaryStats.newThisMonth },
              { id: "returning", label: "Returning", count: summaryStats.returning },
              { id: "followup", label: "Follow-up Due", count: summaryStats.followUpDue },
              { id: "outstanding", label: "Outstanding", count: summaryStats.withOutstanding },
              { id: "archived", label: "Archived", count: summaryStats.archived },
            ]}
          />
        </div>

        {/* Search + Filter Toolbar */}
        <div className="flex flex-col gap-3 border-b border-[#eef1f3] px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-[340px]">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7a878a]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, AC ID, mobile, or email…"
              aria-label="Search patients"
              className="admin-input h-9 w-full rounded-lg border border-[#dce3e1] bg-[#f7f9f8] pl-9 pr-8 text-[13px] text-[#162123] placeholder:text-[#869396] focus:bg-white"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery("");
                  setPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-[#7a878a] hover:text-[#162123]"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={SlidersHorizontal}
              onClick={() => setFilterDrawerOpen(true)}
              className="h-9"
            >
              <span>Filters</span>
              {activeAdvCount > 0 && (
                <span className="ml-0.5 rounded-full bg-[#046c4b] px-1.5 text-[10.5px] font-semibold leading-4 text-white tabular-nums">
                  {activeAdvCount}
                </span>
              )}
            </Button>

            <select
              aria-label="Sort patients"
              value={`${sortKey}:${sortDir}`}
              onChange={(e) => {
                const [k, d] = e.target.value.split(":") as [SortKey, SortDir];
                setSortKey(k);
                setSortDir(d);
              }}
              className="admin-input h-9 cursor-pointer rounded-lg border border-[#dce3e1] bg-white px-2.5 text-[12.5px] font-medium text-[#2c383b]"
            >
              <option value="createdAt:desc">Newest Registered</option>
              <option value="name:asc">Name (A–Z)</option>
              <option value="name:desc">Name (Z–A)</option>
              <option value="lastVisit:desc">Last Visit (Recent)</option>
              <option value="visits:desc">Most Visits</option>
              <option value="balance:desc">Highest Balance</option>
              <option value="id:asc">Patient ID (Asc)</option>
            </select>

            <div className="inline-flex h-9 items-center rounded-lg border border-[#dce3e1] bg-[#f4f7f6] p-0.5">
              <button
                type="button"
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
                onClick={() => setStoredViewMode("table")}
                className={`grid size-8 cursor-pointer place-items-center rounded-md transition-colors ${
                  viewMode === "table"
                    ? "bg-white text-[#046c4b] shadow-xs"
                    : "text-[#5c696d] hover:text-[#162123]"
                }`}
              >
                <List className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                onClick={() => setStoredViewMode("grid")}
                className={`grid size-8 cursor-pointer place-items-center rounded-md transition-colors ${
                  viewMode === "grid"
                    ? "bg-white text-[#046c4b] shadow-xs"
                    : "text-[#5c696d] hover:text-[#162123]"
                }`}
              >
                <LayoutGrid className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Active Filter Chips */}
        {(activeChips.length > 0 || query || tab !== "all") && (
          <div className="flex flex-wrap items-center gap-2 border-b border-[#eef1f3] bg-[#fafbfb] px-5 py-2.5 text-[12px]">
            <span className="font-medium text-[#647175]">Active:</span>
            {tab !== "all" && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#cde3d9] bg-[#edf6f2] px-2 py-0.5 font-medium text-[#046c4b]">
                Tab: {tab}
                <button
                  type="button"
                  onClick={() => setTab("all")}
                  aria-label="Clear tab filter"
                  className="cursor-pointer hover:opacity-70"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            )}
            {activeChips.map((chip) => (
              <span
                key={chip.label}
                className="inline-flex items-center gap-1 rounded-md border border-[#dce3e1] bg-white px-2 py-0.5 font-medium text-[#2c383b]"
              >
                {chip.label}
                <button
                  type="button"
                  onClick={chip.onRemove}
                  aria-label={`Remove ${chip.label}`}
                  className="cursor-pointer text-[#7a878a] hover:text-[#162123]"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={clearAllFilters}
              className="ml-auto cursor-pointer text-[12px] font-semibold text-[#046c4b] hover:underline"
            >
              Clear All
            </button>
          </div>
        )}

        {/* Contextual Bulk Actions Bar */}
        {selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#cde3d9] bg-[#edf6f2] px-5 py-2.5 text-[12.5px]">
            <div className="flex items-center gap-2 font-semibold text-[#023b29]">
              <span className="tabular-nums">
                {selectedIds.size} selected
              </span>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="cursor-pointer text-[12px] font-medium text-[#046c4b] hover:underline"
              >
                Clear
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                icon={Download}
                onClick={() => {
                  exportPatientsToCSV(
                    "aastha-patients-selected.csv",
                    selectedPatients,
                  );
                  notify(`Exported ${selectedPatients.length} selected patients`);
                }}
              >
                Export CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon={Printer}
                onClick={() =>
                  openPrintCenter({
                    docType: "id-card",
                    patientIds: selectedPatients.map((p) => p.id),
                  })
                }
              >
                Print ID Cards
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon={Printer}
                onClick={() =>
                  openPrintCenter({
                    docType: "patient-list",
                    patientIds: selectedPatients.map((p) => p.id),
                  })
                }
              >
                Print List
              </Button>
              {hasActiveSelection && (
                <Button
                  variant="danger"
                  size="sm"
                  icon={Archive}
                  onClick={() =>
                    setArchiveConfirm({
                      ids: selectedPatients
                        .filter((p) => p.status !== "Archived")
                        .map((p) => p.id),
                      action: "archive",
                      label: `${selectedPatients.filter((p) => p.status !== "Archived").length} patients`,
                    })
                  }
                >
                  Archive
                </Button>
              )}
              {hasArchivedSelection && (
                <Button
                  size="sm"
                  icon={ArchiveRestore}
                  onClick={() =>
                    setArchiveConfirm({
                      ids: selectedPatients
                        .filter((p) => p.status === "Archived")
                        .map((p) => p.id),
                      action: "restore",
                      label: `${selectedPatients.filter((p) => p.status === "Archived").length} archived patients`,
                    })
                  }
                >
                  Restore
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Body: Empty / Table / Grid */}
        {pageRows.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Users}
              title={
                enriched.length === 0
                  ? "No patients registered yet"
                  : "No patients match your filters"
              }
              description={
                enriched.length === 0
                  ? "Register your first patient or import records from a CSV template."
                  : "Try adjusting your search keywords, tab selection, or advanced filters."
              }
              action={
                enriched.length === 0 ? (
                  <Button
                    size="sm"
                    icon={UserPlus}
                    onClick={() => router.push("/admin/patients/new")}
                  >
                    Register Patient
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" onClick={clearAllFilters}>
                    Clear All Filters
                  </Button>
                )
              }
              className="border-dashed py-12"
            />
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
            {pageRows.map((p) => {
              const checked = selectedIds.has(p.id);
              return (
                <div
                  key={p.id}
                  className={`flex flex-col justify-between rounded-xl border bg-white p-4 transition-all ${
                    checked
                      ? "border-[#046c4b] ring-1 ring-[#046c4b]/20"
                      : "border-[#e5e9ec] hover:border-[#b9d4c9]"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRowSelect(p.id)}
                          aria-label={`Select ${p.name}`}
                          className="admin-checkbox"
                        />
                        <PatientAvatar name={p.name} src={p.photoDataUrl} size="md" />
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => openPatientDetails(p.id)}
                            className="cursor-pointer truncate text-left text-[14px] font-semibold text-[#162123] hover:text-[#046c4b]"
                          >
                            {p.name}
                          </button>
                          <p className="font-mono text-[11.5px] text-[#647175] tabular-nums">
                            {p.id}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={p.status} />
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#f0f3f4] pt-3 text-[12px]">
                      <div>
                        <dt className="text-[#6d7a7d]">Age / Blood</dt>
                        <dd className="mt-0.5 font-medium text-[#162123]">
                          {p.age}y · {p.gender[0]} · {p.bloodGroup}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#6d7a7d]">Last Visit</dt>
                        <dd className="mt-0.5 font-medium text-[#162123] tabular-nums">
                          {formatDate(p.lastVisitResolved)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#6d7a7d]">Mobile</dt>
                        <dd className="mt-0.5 font-mono text-[11.5px] text-[#2c383b]">
                          {p.phone}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#6d7a7d]">Balance</dt>
                        <dd
                          className={`mt-0.5 font-semibold tabular-nums ${
                            p.outstandingBalance > 0
                              ? "text-[#b42318]"
                              : "text-[#046c4b]"
                          }`}
                        >
                          {formatINR(p.outstandingBalance)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-[#f0f3f4] pt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      icon={CalendarPlus}
                      onClick={() => openBookAppointment({ initialPatientId: p.id })}
                      className="flex-1"
                    >
                      Book
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      icon={ReceiptText}
                      onClick={() => openQuickBilling({ initialPatientId: p.id })}
                      className="flex-1"
                    >
                      Bill
                    </Button>
                    <button
                      type="button"
                      onClick={() => openPatientDetails(p.id)}
                      aria-label={`Preview ${p.name}`}
                      title={`Preview ${p.name}`}
                      className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-[#5c696d] transition-colors hover:bg-[#edf6f2] hover:text-[#046c4b]"
                    >
                      <Eye className="size-4" strokeWidth={1.9} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div ref={actionMenuRef} className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead className="sticky top-0 z-10 border-b border-[#e5e9ec] bg-[#fafbfb]">
                <tr>
                  <th scope="col" className="w-11 px-5 py-3">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={toggleSelectAllPage}
                      aria-label="Select all patients on page"
                      className="admin-checkbox"
                    />
                  </th>
                  <th scope="col" className="px-3 py-3 text-[11.5px] font-semibold text-[#647175]">
                    <button
                      type="button"
                      onClick={() => handleSort("id")}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[#162123]"
                    >
                      <span>Patient ID</span>
                      {renderSortIcon("id")}
                    </button>
                  </th>
                  <th scope="col" className="px-3 py-3 text-[11.5px] font-semibold text-[#647175]">
                    <button
                      type="button"
                      onClick={() => handleSort("name")}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[#162123]"
                    >
                      <span>Patient</span>
                      {renderSortIcon("name")}
                    </button>
                  </th>
                  <th scope="col" className="px-3 py-3 text-[11.5px] font-semibold text-[#647175]">
                    <button
                      type="button"
                      onClick={() => handleSort("age")}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[#162123]"
                    >
                      <span>Age / Gender</span>
                      {renderSortIcon("age")}
                    </button>
                  </th>
                  <th scope="col" className="px-3 py-3 text-[11.5px] font-semibold text-[#647175]">
                    Blood Group
                  </th>
                  <th scope="col" className="px-3 py-3 text-[11.5px] font-semibold text-[#647175]">
                    <button
                      type="button"
                      onClick={() => handleSort("lastVisit")}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[#162123]"
                    >
                      <span>Last Visit</span>
                      {renderSortIcon("lastVisit")}
                    </button>
                  </th>
                  <th scope="col" className="px-3 py-3 text-right text-[11.5px] font-semibold text-[#647175]">
                    <button
                      type="button"
                      onClick={() => handleSort("visits")}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[#162123]"
                    >
                      <span>Visits</span>
                      {renderSortIcon("visits")}
                    </button>
                  </th>
                  <th scope="col" className="px-3 py-3 text-right text-[11.5px] font-semibold text-[#647175]">
                    <button
                      type="button"
                      onClick={() => handleSort("balance")}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[#162123]"
                    >
                      <span>Balance</span>
                      {renderSortIcon("balance")}
                    </button>
                  </th>
                  <th scope="col" className="px-3 py-3 text-[11.5px] font-semibold text-[#647175]">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3 text-right text-[11.5px] font-semibold text-[#647175]">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#f0f3f4]">
                {pageRows.map((p) => {
                  const checked = selectedIds.has(p.id);
                  const menuOpen = openMenuId === p.id;
                  return (
                    <tr
                      key={p.id}
                      className={`transition-colors hover:bg-[#f7faf9] ${
                        checked ? "bg-[#f3f9f6]" : "bg-white"
                      }`}
                    >
                      <td className="px-5 py-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRowSelect(p.id)}
                          aria-label={`Select ${p.name}`}
                          className="admin-checkbox"
                        />
                      </td>
                      <td className="px-3 py-3 font-mono text-[12px] font-medium text-[#475458] tabular-nums whitespace-nowrap">
                        {p.id}
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => openPatientDetails(p.id)}
                          className="group flex cursor-pointer items-center gap-2.5 text-left"
                        >
                          <PatientAvatar name={p.name} src={p.photoDataUrl} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-[#162123] group-hover:text-[#046c4b]">
                              {p.name}
                            </p>
                            <p className="truncate font-mono text-[11.5px] text-[#6d7a7d] tabular-nums">
                              {p.phone}
                            </p>
                          </div>
                        </button>
                      </td>
                      <td className="px-3 py-3 text-[12.5px] text-[#2c383b] whitespace-nowrap">
                        {p.age} yrs · {p.gender}
                      </td>
                      <td className="px-3 py-3 text-[12.5px] font-semibold text-[#2c383b]">
                        {p.bloodGroup}
                      </td>
                      <td className="px-3 py-3 text-[12.5px] text-[#475458] tabular-nums whitespace-nowrap">
                        {formatDate(p.lastVisitResolved)}
                      </td>
                      <td className="px-3 py-3 text-right text-[13px] font-semibold text-[#162123] tabular-nums">
                        {p.computedVisits}
                      </td>
                      <td
                        className={`px-3 py-3 text-right text-[13px] font-semibold tabular-nums whitespace-nowrap ${
                          p.outstandingBalance > 0
                            ? "text-[#b42318]"
                            : "text-[#046c4b]"
                        }`}
                      >
                        {formatINR(p.outstandingBalance)}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="relative px-5 py-3 text-right">
                        <button
                          type="button"
                          aria-label={`Actions for ${p.name}`}
                          aria-expanded={menuOpen}
                          onClick={() =>
                            setOpenMenuId((prev) => (prev === p.id ? null : p.id))
                          }
                          className="inline-grid size-8 cursor-pointer place-items-center rounded-lg text-[#5c696d] transition-colors hover:bg-[#edf1f0] hover:text-[#162123]"
                        >
                          <MoreHorizontal className="size-4" strokeWidth={2} aria-hidden="true" />
                        </button>

                        {menuOpen && (
                          <div
                            role="menu"
                            className="admin-popover absolute right-5 top-[calc(100%-6px)] z-30 w-[210px] rounded-xl border border-[#dce3e1] bg-white p-1.5 text-left shadow-[0_14px_34px_-12px_rgb(2_59_41/0.24)]"
                          >
                            <Link
                              href={`/admin/patients/${p.id}`}
                              role="menuitem"
                              onClick={() => setOpenMenuId(null)}
                              className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                            >
                              <User className="size-3.5 text-[#647175]" aria-hidden="true" />
                              <span>View Profile</span>
                            </Link>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                openPatientDetails(p.id);
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                            >
                              <Eye className="size-3.5 text-[#647175]" aria-hidden="true" />
                              <span>Quick Preview</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                router.push(`/admin/patients/${p.id}/edit`);
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                            >
                              <Pencil className="size-3.5 text-[#647175]" aria-hidden="true" />
                              <span>Edit Patient</span>
                            </button>
                            <div className="my-1 border-t border-[#eef1f3]" />
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                openBookAppointment({ initialPatientId: p.id });
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#046c4b] hover:bg-[#edf6f2]"
                            >
                              <CalendarPlus className="size-3.5" aria-hidden="true" />
                              <span>Book Appointment</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                handleStartConsultation(p);
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#046c4b] hover:bg-[#edf6f2]"
                            >
                              <Stethoscope className="size-3.5" aria-hidden="true" />
                              <span>Start Consultation</span>
                            </button>
                            <Link
                              href={`/admin/case-papers/new?patientId=${p.id}`}
                              role="menuitem"
                              onClick={() => setOpenMenuId(null)}
                              className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                            >
                              <FilePlus2 className="size-3.5 text-[#647175]" aria-hidden="true" />
                              <span>New Case</span>
                            </Link>
                            <Link
                              href={`/admin/prescriptions/new?patientId=${p.id}`}
                              role="menuitem"
                              onClick={() => setOpenMenuId(null)}
                              className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                            >
                              <FilePlus2 className="size-3.5 text-[#647175]" aria-hidden="true" />
                              <span>Create Prescription</span>
                            </Link>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                openQuickBilling({ initialPatientId: p.id });
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                            >
                              <ReceiptText className="size-3.5 text-[#647175]" aria-hidden="true" />
                              <span>Generate Bill</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                openPrintCenter({ docType: "id-card", patientIds: [p.id] });
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                            >
                              <Printer className="size-3.5 text-[#647175]" aria-hidden="true" />
                              <span>Print ID Card</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                openPrintCenter({ docType: "registration-slip", patientIds: [p.id] });
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                            >
                              <Printer className="size-3.5 text-[#647175]" aria-hidden="true" />
                              <span>Print Registration Slip</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                openPrintCenter({ docType: "registration-form", patientIds: [p.id] });
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                            >
                              <Printer className="size-3.5 text-[#647175]" aria-hidden="true" />
                              <span>Print Registration Form</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                openPrintCenter({ docType: "case-paper", patientIds: [p.id] });
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                            >
                              <Printer className="size-3.5 text-[#647175]" aria-hidden="true" />
                              <span>Print Case Paper</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                openPrintCenter({ docType: "patient-summary", patientIds: [p.id] });
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                            >
                              <Printer className="size-3.5 text-[#647175]" aria-hidden="true" />
                              <span>Print Summary</span>
                            </button>
                            <div className="my-1 border-t border-[#eef1f3]" />
                            {p.status === "Archived" ? (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setArchiveConfirm({
                                    ids: [p.id],
                                    action: "restore",
                                    label: p.name,
                                  });
                                }}
                                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#046c4b] hover:bg-[#edf6f2]"
                              >
                                <ArchiveRestore className="size-3.5" aria-hidden="true" />
                                <span>Restore Patient</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setArchiveConfirm({
                                    ids: [p.id],
                                    action: "archive",
                                    label: p.name,
                                  });
                                }}
                                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#b42318] hover:bg-[#fef2f2]"
                              >
                                <Archive className="size-3.5" aria-hidden="true" />
                                <span>Archive Patient</span>
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {filtered.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#eef1f3] bg-[#fafbfb] px-5 py-3 text-[12.5px] text-[#5c696d] sm:flex-row">
            <div className="flex items-center gap-2 tabular-nums">
              <span>
                Showing {(safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, filtered.length)} of{" "}
                {filtered.length}
              </span>
              <span aria-hidden="true">·</span>
              <select
                aria-label="Rows per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value) as 10 | 25 | 50);
                  setPage(1);
                }}
                className="cursor-pointer rounded-md border border-[#d5dcdf] bg-white px-2 py-1 text-[12px] text-[#2c383b]"
              >
                <option value={10}>10 / page</option>
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 tabular-nums">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#d5dcdf] bg-white text-[#2c383b] transition-colors hover:bg-[#edf6f2] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <span className="px-2 font-medium text-[#162123]">
                Page {safePage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Next page"
                className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#d5dcdf] bg-white text-[#2c383b] transition-colors hover:bg-[#edf6f2] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Modals & Drawers */}
      {filterDrawerOpen && (
        <PatientFilterDrawer
          initialFilters={advFilters}
          onApply={(next) => {
            setAdvFilters(next);
            setPage(1);
          }}
          onClose={() => setFilterDrawerOpen(false)}
        />
      )}

      {importModalOpen && (
        <ImportPatientsModal
          existingPatients={state.patients}
          onImport={handleImportRecords}
          onClose={() => setImportModalOpen(false)}
        />
      )}

      {printTarget && (
        <PatientCardPrintModal
          patients={printTarget.patients}
          mode={printTarget.mode}
          onClose={() => setPrintTarget(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(archiveConfirm)}
        onCancel={() => setArchiveConfirm(null)}
        onConfirm={handleConfirmArchive}
        tone={archiveConfirm?.action === "archive" ? "danger" : "primary"}
        title={
          archiveConfirm?.action === "archive"
            ? "Archive patient record?"
            : "Restore archived patient?"
        }
        description={
          archiveConfirm?.action === "archive"
            ? `Soft-archive ${archiveConfirm.label}? Their historical visits, prescriptions, and invoices will stay intact and can be restored anytime from the Archived tab.`
            : `Restore ${archiveConfirm?.label} back to active patient status?`
        }
        confirmLabel={
          archiveConfirm?.action === "archive" ? "Archive" : "Restore"
        }
        cancelLabel="Cancel"
      />
    </div>
  );
}
