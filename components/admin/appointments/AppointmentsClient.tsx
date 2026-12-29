"use client";

import {
  Calendar,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Eye,
  Filter,
  Globe,
  Hash,
  MoreHorizontal,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Search,
  UserCheck,
  UserX,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { AppointmentDetailsDrawer } from "@/components/admin/appointments/AppointmentDetailsDrawer";
import { CancelRejectModal } from "@/components/admin/appointments/CancelRejectModal";
import { OnlineRequestReviewDrawer } from "@/components/admin/appointments/OnlineRequestReviewDrawer";
import { RescheduleAppointmentModal } from "@/components/admin/appointments/RescheduleAppointmentModal";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  ConfirmDialog,
  DatePicker,
  EmptyState,
  FormField,
  PageHeader,
  PatientAvatar,
  Select,
  Skeleton,
  StatusBadge,
  Tabs,
} from "@/components/admin/ui";
import {
  APPOINTMENT_FILTER_TABS,
  exportAppointmentsToCSV,
  getSessionFromTime,
  getValidAppointmentActions,
  resolveBookingSource,
  type AppointmentActionKey,
  type EnrichedAppointmentRow,
} from "@/lib/admin-appointments";
import {
  addDaysISO,
  formatDate,
  formatINR,
  formatTime,
  toISODate,
} from "@/lib/admin-format";
import { formatSubmittedTimestamp } from "@/lib/admin-online-requests";
import { getSlotsForDate } from "@/lib/admin-slots";
import type {
  AppointmentStatus,
  BookingSource,
  CancellationReasonCategory,
} from "@/lib/admin-types";

type SortOption =
  | "date_desc"
  | "date_asc"
  | "time_asc"
  | "fee_desc"
  | "name_asc";

type DateScope = "all" | "single";

const ACTION_META: Record<
  AppointmentActionKey,
  { label: string; icon: typeof Eye; danger?: boolean }
> = {
  view: { label: "View Details", icon: Eye },
  confirm: { label: "Confirm Appointment", icon: CheckCircle2 },
  check_in: { label: "Check In", icon: UserCheck },
  generate_token: { label: "Generate Token", icon: Hash },
  start_consultation: { label: "Start Consultation", icon: Play },
  complete: { label: "Complete Consultation", icon: CheckCircle2 },
  reschedule: { label: "Reschedule", icon: CalendarClock },
  print_slip: { label: "Print Appointment Slip", icon: Printer },
  cancel: { label: "Cancel Appointment", icon: XCircle, danger: true },
  no_show: { label: "Mark No Show", icon: UserX, danger: true },
  view_patient: { label: "View Patient Profile", icon: ExternalLink },
};

const SOURCE_BADGE_CLASS: Record<BookingSource, string> = {
  Online: "bg-[#eff6ff] text-[#1d4ed8] border-[#dbeafe]",
  Phone: "bg-[#f5f3ff] text-[#5b21b6] border-[#e9d5ff]",
  "Walk-in": "bg-[#f3f6f5] text-[#475458] border-[#e2e7e5]",
};

function parseISODateLocal(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function RowActionsMenu({
  row,
  onAction,
}: {
  row: EnrichedAppointmentRow;
  onAction: (action: AppointmentActionKey, row: EnrichedAppointmentRow) => void;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const actions = getValidAppointmentActions(row.status, Boolean(row.token));

  return (
    <div ref={menuRef} className="relative inline-block text-left">
      <button
        type="button"
        aria-label={`Actions for ${row.id}`}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className="grid size-8 cursor-pointer place-items-center rounded-lg border border-transparent text-[#526063] transition-colors hover:border-[#dce3e1] hover:bg-[#f6f8fa] hover:text-[#162123]"
      >
        <MoreHorizontal className="size-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          onClick={(e) => e.stopPropagation()}
          className="admin-popover absolute right-0 top-[calc(100%+4px)] z-30 w-52 overflow-hidden rounded-xl border border-[#dce3e1] bg-white p-1.5 shadow-[0_18px_40px_-14px_rgb(2_59_41/0.22)]"
        >
          {actions.map((key) => {
            const meta = ACTION_META[key];
            const Icon = meta.icon;
            return (
              <button
                key={key}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onAction(key, row);
                }}
                className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium transition-colors ${
                  meta.danger
                    ? "text-[#b42318] hover:bg-[#fef3f2]"
                    : "text-[#2c383b] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                }`}
              >
                <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{meta.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AppointmentsClient() {
  const router = useRouter();
  const { state, actions } = useClinicStore();
  const { openBookAppointment, openPrintCenter, notify } =
    useAdminActions();

  const todayISO = toISODate(new Date());

  const [query, setQuery] = useState("");
  const [dateScope, setDateScope] = useState<DateScope>("all");
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [statusFilter, setStatusFilter] = useState<"ALL" | AppointmentStatus>(
    "ALL",
  );
  const [showOnlineRequestsTab, setShowOnlineRequestsTab] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [visitTypeFilter, setVisitTypeFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [tokenFilter, setTokenFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<SortOption>("date_desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [activeDrawerId, setActiveDrawerId] = useState<string | null>(null);
  const [reviewRequestId, setReviewRequestId] = useState<string | null>(null);

  // Support deep linking from notifications: /admin/appointments?tab=online
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "online") {
      const t = window.setTimeout(() => setShowOnlineRequestsTab(true), 0);
      return () => window.clearTimeout(t);
    }
  }, []);
  const [cancelTarget, setCancelTarget] =
    useState<EnrichedAppointmentRow | null>(null);
  const [rescheduleTarget, setRescheduleTarget] =
    useState<EnrichedAppointmentRow | null>(null);
  const [noShowTarget, setNoShowTarget] =
    useState<EnrichedAppointmentRow | null>(null);

  const patientMap = useMemo(() => {
    const map = new Map<string, NonNullable<typeof state>["patients"][number]>();
    for (const p of state?.patients ?? []) map.set(p.id, p);
    return map;
  }, [state]);

  const tokenByAppointmentId = useMemo(() => {
    const map = new Map<
      string,
      NonNullable<typeof state>["queueTokens"][number]
    >();
    for (const t of state?.queueTokens ?? []) {
      if (t.appointmentId && t.status !== "Skipped") {
        map.set(t.appointmentId, t);
      }
    }
    return map;
  }, [state]);

  const enrichedRows = useMemo<EnrichedAppointmentRow[]>(() => {
    if (!state) return [];
    return state.appointments.map((appt) => {
      const patient = patientMap.get(appt.patientId) ?? null;
      const token = tokenByAppointmentId.get(appt.id) ?? null;
      return {
        ...appt,
        patient,
        patientPhone: patient?.phone ?? "—",
        sourceResolved: resolveBookingSource(appt),
        sessionResolved: getSessionFromTime(appt.time),
        token,
        tokenNumber: token ? token.tokenNumber : null,
      };
    });
  }, [state, patientMap, tokenByAppointmentId]);

  const activeDrawerRow = useMemo(
    () =>
      activeDrawerId
        ? enrichedRows.find((r) => r.id === activeDrawerId) ?? null
        : null,
    [activeDrawerId, enrichedRows],
  );

  const reviewRequestRow = useMemo(
    () =>
      reviewRequestId
        ? enrichedRows.find((r) => r.id === reviewRequestId) ?? null
        : null,
    [reviewRequestId, enrichedRows],
  );

  const onlineRequestRows = useMemo(
    () =>
      enrichedRows
        .filter((r) => r.onlineRequest || r.sourceResolved === "Online")
        .sort((a, b) =>
          (b.submittedAt ?? b.createdAt).localeCompare(
            a.submittedAt ?? a.createdAt,
          ),
        ),
    [enrichedRows],
  );

  const pendingOnlineRequests = useMemo(
    () =>
      onlineRequestRows.filter(
        (r) => r.status === "Requested" || r.status === "Scheduled",
      ),
    [onlineRequestRows],
  );

  // Summary card metrics across all live appointments
  const summaryStats = useMemo(() => {
    const todayRows = enrichedRows.filter((r) => r.date === todayISO);
    const pendingRequests = enrichedRows.filter(
      (r) => r.status === "Requested" || r.status === "Scheduled",
    ).length;
    const confirmed = enrichedRows.filter((r) => r.status === "Confirmed").length;
    const waiting = enrichedRows.filter(
      (r) => r.status === "Waiting" || r.status === "Checked In",
    ).length;
    const completed = enrichedRows.filter((r) => r.status === "Completed").length;
    const cancelled = enrichedRows.filter((r) => r.status === "Cancelled").length;

    return {
      todayCount: todayRows.length,
      pendingRequests,
      confirmed,
      waiting,
      completed,
      cancelled,
    };
  }, [enrichedRows, todayISO]);

  // Rows filtered by search, date scope, and advanced filters (used for tab counts)
  const scopedRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enrichedRows.filter((r) => {
      if (dateScope === "single" && r.date !== selectedDate) return false;
      if (visitTypeFilter !== "ALL" && r.type !== visitTypeFilter) return false;
      if (sourceFilter !== "ALL" && r.sourceResolved !== sourceFilter) {
        return false;
      }
      if (tokenFilter === "WITH_TOKEN" && !r.token) return false;
      if (tokenFilter === "NO_TOKEN" && r.token) return false;
      if (q) {
        const hay = [
          r.id,
          r.patientId,
          r.patientName,
          r.patientPhone,
          r.reason,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    enrichedRows,
    dateScope,
    selectedDate,
    visitTypeFilter,
    sourceFilter,
    tokenFilter,
    query,
  ]);

  const tabItems = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of scopedRows) {
      counts.set(r.status, (counts.get(r.status) ?? 0) + 1);
    }
    return APPOINTMENT_FILTER_TABS.map((tab) => ({
      id: tab.id,
      label: tab.label,
      count: tab.id === "ALL" ? scopedRows.length : counts.get(tab.id) ?? 0,
    }));
  }, [scopedRows]);

  const filteredSortedRows = useMemo(() => {
    const base =
      statusFilter === "ALL"
        ? scopedRows
        : scopedRows.filter((r) =>
            statusFilter === "Requested"
              ? r.status === "Requested" || r.status === "Scheduled"
              : r.status === statusFilter,
          );

    const copy = [...base];
    copy.sort((a, b) => {
      switch (sortBy) {
        case "date_asc":
          return `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);
        case "time_asc":
          return a.time.localeCompare(b.time) || a.date.localeCompare(b.date);
        case "fee_desc":
          return b.fee - a.fee || `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`);
        case "name_asc":
          return a.patientName.localeCompare(b.patientName);
        case "date_desc":
        default:
          return `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`);
      }
    });
    return copy;
  }, [scopedRows, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredSortedRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredSortedRows.slice(start, start + pageSize);
  }, [filteredSortedRows, safePage, pageSize]);

  const hasActiveFilters =
    Boolean(query.trim()) ||
    dateScope === "single" ||
    statusFilter !== "ALL" ||
    visitTypeFilter !== "ALL" ||
    sourceFilter !== "ALL" ||
    tokenFilter !== "ALL";

  const activeAdvancedCount =
    (visitTypeFilter !== "ALL" ? 1 : 0) +
    (sourceFilter !== "ALL" ? 1 : 0) +
    (tokenFilter !== "ALL" ? 1 : 0);

  const resetAllFilters = () => {
    setQuery("");
    setDateScope("all");
    setSelectedDate(todayISO);
    setStatusFilter("ALL");
    setVisitTypeFilter("ALL");
    setSourceFilter("ALL");
    setTokenFilter("ALL");
    setPage(1);
  };

  const shiftDate = (offset: number) => {
    const base = dateScope === "single" ? selectedDate : todayISO;
    setSelectedDate(addDaysISO(parseISODateLocal(base), offset));
    setDateScope("single");
    setPage(1);
  };

  const handleStatusTransition = useCallback(
    (
      row: EnrichedAppointmentRow,
      nextStatus: AppointmentStatus,
      extra?: {
        cancelReason?: string;
        cancelCategory?: CancellationReasonCategory;
        patientMessage?: string;
        internalRemark?: string;
      },
    ) => {
      if (!state) return;

      // Revalidate slot availability before confirmation and prevent duplicates
      if (nextStatus === "Confirmed") {
        if (row.status === "Confirmed") {
          notify(`${row.id} is already confirmed.`, "info");
          return;
        }
        const liveSlots = getSlotsForDate(
          row.date,
          state.appointments,
          row.id,
        );
        const slot = liveSlots.find((s) => s.time === row.time.slice(0, 5));
        if (!slot || slot.booked || slot.blocked || slot.isPastToday) {
          notify(
            "Slot is no longer available. Please reschedule instead.",
            "error",
          );
          return;
        }
      }

      actions.updateAppointment(row.id, {
        status: nextStatus,
        ...(extra?.cancelReason ? { cancelReason: extra.cancelReason } : {}),
        ...(extra?.cancelCategory ? { cancelCategory: extra.cancelCategory } : {}),
        ...(extra?.patientMessage ? { patientMessage: extra.patientMessage } : {}),
        ...(extra?.internalRemark ? { internalRemark: extra.internalRemark } : {}),
      });

      const matchingToken = state.queueTokens.find(
        (t) => t.appointmentId === row.id,
      );

      if (matchingToken) {
        if (nextStatus === "Completed") {
          actions.updateQueueToken(matchingToken.id, { status: "Completed" });
        } else if (nextStatus === "In Consultation") {
          actions.updateQueueToken(matchingToken.id, {
            status: "In Consultation",
          });
        } else if (nextStatus === "Cancelled" || nextStatus === "No Show") {
          actions.updateQueueToken(matchingToken.id, { status: "Skipped" });
        }
      } else if (nextStatus === "In Consultation") {
        const now = new Date();
        actions.createQueueToken({
          patientId: row.patientId,
          patientName: row.patientName,
          appointmentId: row.id,
          checkedInAt: `${String(now.getHours()).padStart(2, "0")}:${String(
            now.getMinutes(),
          ).padStart(2, "0")}`,
          session: now.getHours() < 15 ? "Morning" : "Evening",
          priority: row.type === "Follow-up" ? "Follow-up" : "Normal",
          status: "In Consultation",
        });
      }

      if (nextStatus === "Completed") {
        const patient = state.patients.find((p) => p.id === row.patientId);
        if (patient) {
          actions.updatePatient(patient.id, {
            lastVisit: toISODate(new Date()),
            totalVisits: patient.totalVisits + 1,
          });
        }
      }

      notify(`${row.patientName} (${row.id}) marked as ${nextStatus}`);
    },
    [state, actions, notify],
  );

  const handleGenerateToken = useCallback(
    (row: EnrichedAppointmentRow) => {
      if (!state) return;
      const existingActive = state.queueTokens.find(
        (t) => t.appointmentId === row.id && t.status !== "Skipped",
      );
      if (existingActive) {
        notify(
          `Token #${String(existingActive.tokenNumber).padStart(2, "0")} is already active for ${row.patientName}`,
        );
        return;
      }

      const now = new Date();
      const created = actions.createQueueToken({
        patientId: row.patientId,
        patientName: row.patientName,
        appointmentId: row.id,
        checkedInAt: `${String(now.getHours()).padStart(2, "0")}:${String(
          now.getMinutes(),
        ).padStart(2, "0")}`,
        session: now.getHours() < 15 ? "Morning" : "Evening",
        priority: row.type === "Follow-up" ? "Follow-up" : "Normal",
        status: "Waiting",
      });

      if (
        row.status === "Scheduled" ||
        row.status === "Confirmed" ||
        row.status === "Checked In"
      ) {
        actions.updateAppointment(row.id, { status: "Waiting" });
      }

      notify(
        `Assigned Token #${String(created.tokenNumber).padStart(2, "0")} to ${row.patientName}`,
      );
    },
    [state, actions, notify],
  );

  const handleRowAction = useCallback(
    (action: AppointmentActionKey, row: EnrichedAppointmentRow) => {
      switch (action) {
        case "view":
          setActiveDrawerId(row.id);
          return;
        case "confirm":
          handleStatusTransition(row, "Confirmed");
          return;
        case "check_in":
          handleStatusTransition(row, "Checked In");
          return;
        case "generate_token":
          handleGenerateToken(row);
          return;
        case "start_consultation":
          handleStatusTransition(row, "In Consultation");
          return;
        case "complete":
          handleStatusTransition(row, "Completed");
          return;
        case "reschedule":
          setRescheduleTarget(row);
          return;
        case "print_slip":
          openPrintCenter({
            docType:
              row.status === "Requested" || row.status === "Scheduled"
                ? "appointment-request-slip"
                : "appointment-slip",
            appointmentId: row.id,
          });
          return;
        case "cancel":
          setCancelTarget(row);
          return;
        case "no_show":
          setNoShowTarget(row);
          return;
        case "view_patient":
          router.push(`/admin/patients/${row.patientId}`);
          return;
      }
    },
    [
      handleGenerateToken,
      handleStatusTransition,
      openPrintCenter,
      router,
    ],
  );

  const handleConfirmCancel = (payload: {
    category: CancellationReasonCategory;
    reasonText: string;
    patientMessage: string;
    internalRemark: string;
  }) => {
    if (!cancelTarget) return;
    handleStatusTransition(cancelTarget, "Cancelled", {
      cancelCategory: payload.category,
      cancelReason: payload.reasonText,
      patientMessage: payload.patientMessage,
      internalRemark: payload.internalRemark || undefined,
    });
    setCancelTarget(null);
  };

  const handleExportCSV = () => {
    if (filteredSortedRows.length === 0) {
      notify("No appointments to export with the current filters.");
      return;
    }
    const suffix = dateScope === "single" ? selectedDate : "all-dates";
    exportAppointmentsToCSV(`aastha-appointments-${suffix}.csv`, filteredSortedRows);
    notify(
      `Exported ${filteredSortedRows.length} appointment${filteredSortedRows.length === 1 ? "" : "s"} to CSV`,
    );
  };

  if (!state) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 w-full rounded-xl" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  const summaryCards: Array<{
    id: string;
    label: string;
    value: number;
    icon: typeof Calendar;
    active: boolean;
    tone: string;
    iconTone: string;
    onClick: () => void;
  }> = [
    {
      id: "today",
      label: "Today's Appointments",
      value: summaryStats.todayCount,
      icon: CalendarDays,
      active: dateScope === "single" && selectedDate === todayISO && statusFilter === "ALL",
      tone: "text-[#046c4b]",
      iconTone: "bg-[#edf6f2] text-[#046c4b]",
      onClick: () => {
        if (dateScope === "single" && selectedDate === todayISO && statusFilter === "ALL") {
          setDateScope("all");
        } else {
          setDateScope("single");
          setSelectedDate(todayISO);
          setStatusFilter("ALL");
        }
        setPage(1);
      },
    },
    {
      id: "requested",
      label: "Pending Requests",
      value: summaryStats.pendingRequests,
      icon: Clock,
      active: statusFilter === "Requested",
      tone: "text-[#b45309]",
      iconTone: "bg-[#fffbeb] text-[#d97706]",
      onClick: () => {
        setDateScope("all");
        setStatusFilter((prev) => (prev === "Requested" ? "ALL" : "Requested"));
        setPage(1);
      },
    },
    {
      id: "confirmed",
      label: "Confirmed",
      value: summaryStats.confirmed,
      icon: CalendarCheck2,
      active: statusFilter === "Confirmed",
      tone: "text-[#1d4ed8]",
      iconTone: "bg-[#eff6ff] text-[#2563eb]",
      onClick: () => {
        setDateScope("all");
        setStatusFilter((prev) => (prev === "Confirmed" ? "ALL" : "Confirmed"));
        setPage(1);
      },
    },
    {
      id: "waiting",
      label: "Waiting Patients",
      value: summaryStats.waiting,
      icon: Hash,
      active: statusFilter === "Waiting",
      tone: "text-[#0f766e]",
      iconTone: "bg-[#f0fdfa] text-[#0d9488]",
      onClick: () => {
        setDateScope("all");
        setStatusFilter((prev) => (prev === "Waiting" ? "ALL" : "Waiting"));
        setPage(1);
      },
    },
    {
      id: "completed",
      label: "Completed",
      value: summaryStats.completed,
      icon: CheckCircle2,
      active: statusFilter === "Completed",
      tone: "text-[#046c4b]",
      iconTone: "bg-[#edf6f2] text-[#046c4b]",
      onClick: () => {
        setDateScope("all");
        setStatusFilter((prev) => (prev === "Completed" ? "ALL" : "Completed"));
        setPage(1);
      },
    },
    {
      id: "cancelled",
      label: "Cancelled",
      value: summaryStats.cancelled,
      icon: XCircle,
      active: statusFilter === "Cancelled",
      tone: "text-[#b42318]",
      iconTone: "bg-[#fef3f2] text-[#d92d20]",
      onClick: () => {
        setDateScope("all");
        setStatusFilter((prev) => (prev === "Cancelled" ? "ALL" : "Cancelled"));
        setPage(1);
      },
    },
  ];

  const startIndex = filteredSortedRows.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(safePage * pageSize, filteredSortedRows.length);

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={["Dashboard", "Appointments"]}
        icon={Calendar}
        title="Appointments"
        description="Manage appointments, patient visits and daily schedules."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/appointments/calendar"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3.5 text-[13px] font-medium text-[#2c383b] transition-colors hover:bg-[#f6f8fa]"
            >
              <CalendarDays className="size-4 text-[#046c4b]" aria-hidden="true" />
              <span>Calendar View</span>
            </Link>
            <Button
              variant="outline"
              size="sm"
              icon={Printer}
              onClick={() =>
                openPrintCenter({
                  docType: "daily-register",
                  registerAppointments: filteredSortedRows,
                  registerLabel:
                    dateScope === "single"
                      ? `${formatDate(selectedDate)}${statusFilter !== "ALL" ? ` · ${statusFilter}` : ""}`
                      : `All Dates${statusFilter !== "ALL" ? ` · ${statusFilter}` : ""}`,
                })
              }
            >
              Print Register
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={Download}
              onClick={handleExportCSV}
            >
              Export CSV
            </Button>
            <Button
              size="sm"
              icon={Plus}
              onClick={() => openBookAppointment()}
            >
              New Appointment
            </Button>
          </div>
        }
      />

      {/* 6 Clickable Summary Cards */}
      <section
        aria-label="Appointment summary metrics"
        className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6"
      >
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={card.onClick}
              aria-pressed={card.active}
              className={`group flex cursor-pointer flex-col rounded-[14px] border bg-white p-4 text-left transition-all ${
                card.active
                  ? "border-[#046c4b] ring-2 ring-[#046c4b]/15"
                  : "border-[#e5e9ec] hover:border-[#c8d6d0]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[12px] font-medium text-[#5c696d]">
                  {card.label}
                </span>
                <span
                  className={`grid size-8 shrink-0 place-items-center rounded-lg ${card.iconTone}`}
                >
                  <Icon className="size-4" strokeWidth={1.9} aria-hidden="true" />
                </span>
              </div>
              <p
                className={`mt-2.5 text-[24px] font-semibold leading-none tracking-[-0.03em] tabular-nums ${card.tone}`}
              >
                {card.value}
              </p>
            </button>
          );
        })}
      </section>

      {/* Main Directory Card */}
      <section className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
        {/* Search & Date Nav Toolbar */}
        <div className="space-y-3 border-b border-[#eef1f3] p-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            {/* Search Input */}
            <div className="relative flex-1 xl:max-w-[360px]">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7a878a]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search name, mobile, AC ID or APT ref…"
                className="admin-input h-9 w-full rounded-lg border border-[#cfd8d5] bg-white pl-9 pr-8 text-[13px] text-[#162123] placeholder:text-[#8a9799]"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery("");
                    setPage(1);
                  }}
                  className="absolute right-2 top-1/2 grid size-5 -translate-y-1/2 cursor-pointer place-items-center rounded text-[#7a878a] hover:bg-[#f2f5f4] hover:text-[#162123]"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Date Navigation & Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-lg border border-[#dce3e1] bg-[#f6f8fa] p-0.5">
                <button
                  type="button"
                  onClick={() => shiftDate(-1)}
                  aria-label="Previous day"
                  className="grid size-8 cursor-pointer place-items-center rounded-md text-[#475458] transition-colors hover:bg-white hover:text-[#162123]"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDateScope("single");
                    setSelectedDate(todayISO);
                    setPage(1);
                  }}
                  className={`h-8 cursor-pointer rounded-md px-3 text-[12.5px] font-medium transition-colors ${
                    dateScope === "single" && selectedDate === todayISO
                      ? "bg-white text-[#046c4b] shadow-xs"
                      : "text-[#475458] hover:text-[#162123]"
                  }`}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => shiftDate(1)}
                  aria-label="Next day"
                  className="grid size-8 cursor-pointer place-items-center rounded-md text-[#475458] transition-colors hover:bg-white hover:text-[#162123]"
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              </div>

              <div className="w-[155px]">
                <DatePicker
                  aria-label="Filter by date"
                  value={dateScope === "single" ? selectedDate : ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val) {
                      setSelectedDate(val);
                      setDateScope("single");
                    } else {
                      setDateScope("all");
                    }
                    setPage(1);
                  }}
                  className="!h-9 !text-[12.5px]"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setDateScope((prev) => (prev === "all" ? "single" : "all"));
                  setPage(1);
                }}
                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-medium transition-colors ${
                  dateScope === "all"
                    ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                    : "border-[#dce3e1] bg-white text-[#475458] hover:bg-[#f6f8fa]"
                }`}
              >
                All Dates
              </button>

              <Button
                variant="outline"
                size="sm"
                icon={Filter}
                onClick={() => setShowFilters((prev) => !prev)}
                className={
                  showFilters || activeAdvancedCount > 0
                    ? "!border-[#046c4b]/50 !bg-[#edf6f2] !text-[#046c4b]"
                    : ""
                }
              >
                Filters{activeAdvancedCount > 0 ? ` (${activeAdvancedCount})` : ""}
              </Button>

              <div className="w-[175px]">
                <Select
                  aria-label="Sort appointments"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as SortOption);
                    setPage(1);
                  }}
                  options={[
                    { value: "date_desc", label: "Date: Newest First" },
                    { value: "date_asc", label: "Date: Oldest First" },
                    { value: "time_asc", label: "Time: Earliest Slot" },
                    { value: "fee_desc", label: "Fee: High to Low" },
                    { value: "name_asc", label: "Patient Name (A–Z)" },
                  ]}
                  className="!h-9 !text-[12.5px]"
                />
              </div>
            </div>
          </div>

          {/* Collapsible Advanced Filters */}
          {showFilters && (
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3 sm:grid-cols-3 lg:grid-cols-4">
              <FormField label="Visit Type" htmlFor="apt-filter-type">
                <Select
                  id="apt-filter-type"
                  value={visitTypeFilter}
                  onChange={(e) => {
                    setVisitTypeFilter(e.target.value);
                    setPage(1);
                  }}
                  options={[
                    { value: "ALL", label: "All Visit Types" },
                    { value: "New Consultation", label: "New Consultation" },
                    { value: "Follow-up", label: "Follow-up" },
                    { value: "Home Delivery", label: "Home Delivery" },
                    { value: "Teleconsultation", label: "Teleconsultation" },
                  ]}
                  className="!h-9 !text-[12.5px]"
                />
              </FormField>

              <FormField label="Booking Source" htmlFor="apt-filter-source">
                <Select
                  id="apt-filter-source"
                  value={sourceFilter}
                  onChange={(e) => {
                    setSourceFilter(e.target.value);
                    setPage(1);
                  }}
                  options={[
                    { value: "ALL", label: "All Sources" },
                    { value: "Online", label: "Online" },
                    { value: "Phone", label: "Phone" },
                    { value: "Walk-in", label: "Walk-in" },
                  ]}
                  className="!h-9 !text-[12.5px]"
                />
              </FormField>

              <FormField label="Queue Token" htmlFor="apt-filter-token">
                <Select
                  id="apt-filter-token"
                  value={tokenFilter}
                  onChange={(e) => {
                    setTokenFilter(e.target.value);
                    setPage(1);
                  }}
                  options={[
                    { value: "ALL", label: "All Appointments" },
                    { value: "WITH_TOKEN", label: "Token Issued" },
                    { value: "NO_TOKEN", label: "No Token Yet" },
                  ]}
                  className="!h-9 !text-[12.5px]"
                />
              </FormField>

              <div className="flex items-end">
                <Button
                  variant="ghost"
                  size="sm"
                  icon={RotateCcw}
                  onClick={resetAllFilters}
                  disabled={!hasActiveFilters}
                >
                  Reset All Filters
                </Button>
              </div>
            </div>
          )}

          {/* Status Filter Tabs + Dedicated Online Requests Tab */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="min-w-0 flex-1 overflow-x-auto">
              <Tabs
                items={tabItems}
                activeId={showOnlineRequestsTab ? "__NONE__" : statusFilter}
                onChange={(id) => {
                  setShowOnlineRequestsTab(false);
                  setStatusFilter(id as "ALL" | AppointmentStatus);
                  setPage(1);
                }}
                variant="underline"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setShowOnlineRequestsTab((prev) => !prev);
                setPage(1);
              }}
              aria-pressed={showOnlineRequestsTab}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
                showOnlineRequestsTab
                  ? "border-[#046c4b] bg-[#046c4b] text-white"
                  : "border-[#fcd34d] bg-[#fffbeb] text-[#92400e] hover:bg-[#fef3c7]"
              }`}
            >
              <Globe className="size-3.5" aria-hidden="true" />
              <span>Online Requests</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10.5px] font-bold tabular-nums ${
                  showOnlineRequestsTab
                    ? "bg-white/20 text-white"
                    : "bg-[#f59e0b] text-white"
                }`}
              >
                {pendingOnlineRequests.length}
              </span>
            </button>
          </div>
        </div>

        {/* Dedicated Online Requests Card Panel */}
        {showOnlineRequestsTab ? (
          <div className="space-y-5 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold text-[#162123]">
                  Pending Online Requests ({pendingOnlineRequests.length})
                </h2>
                <p className="text-[12.5px] text-[#5c696d]">
                  Review website appointment submissions, verify slot availability,
                  and link patient records manually.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowOnlineRequestsTab(false)}
              >
                Back to All Appointments
              </Button>
            </div>

            {pendingOnlineRequests.length === 0 ? (
              <EmptyState
                icon={Globe}
                title="All online requests reviewed"
                description="New requests submitted through the public appointment page will appear here instantly."
                className="border border-dashed border-[#dce3e1]"
              />
            ) : (
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                {pendingOnlineRequests.map((req) => (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => setReviewRequestId(req.id)}
                    className="flex cursor-pointer flex-col gap-3 rounded-xl border border-[#fcd34d] bg-[#fffdf7] p-4 text-left transition-all hover:border-[#046c4b] hover:shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <PatientAvatar
                          name={req.patientName}
                          src={req.patient?.photoDataUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-semibold text-[#162123]">
                            {req.patientName}
                          </p>
                          <p className="font-mono text-[11.5px] text-[#046c4b]">
                            {req.id}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={req.status} />
                    </div>

                    <div className="space-y-1 rounded-lg bg-white p-2.5 text-[12px] ring-1 ring-[#f2e8cc]">
                      <p className="font-medium text-[#162123] tabular-nums">
                        {formatDate(req.date)} · {formatTime(req.time)} ({req.sessionResolved})
                      </p>
                      <p className="truncate text-[#526063]">{req.reason}</p>
                      <p className="font-mono text-[11px] text-[#6d7a7d]">
                        {req.patientPhoneRaw || req.patientPhone}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6d7a7d]">
                      <span>
                        {req.submittedAt
                          ? `Sent ${formatSubmittedTimestamp(req.submittedAt)}`
                          : `Online booking`}
                      </span>
                      <span className="font-semibold text-[#046c4b]">
                        Review →
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {onlineRequestRows.length > pendingOnlineRequests.length && (
              <div className="space-y-2.5 border-t border-[#eef1f3] pt-4">
                <h3 className="text-[13px] font-semibold text-[#475458]">
                  Reviewed Online Bookings (
                  {onlineRequestRows.length - pendingOnlineRequests.length})
                </h3>
                <div className="divide-y divide-[#eef1f3] rounded-xl border border-[#e5e9ec]">
                  {onlineRequestRows
                    .filter(
                      (r) => r.status !== "Requested" && r.status !== "Scheduled",
                    )
                    .slice(0, 10)
                    .map((req) => (
                      <button
                        key={req.id}
                        type="button"
                        onClick={() => setReviewRequestId(req.id)}
                        className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3 text-left text-[12.5px] transition-colors hover:bg-[#f7faf9]"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-semibold text-[#046c4b]">
                            {req.id}
                          </span>{" "}
                          ·{" "}
                          <span className="font-medium text-[#162123]">
                            {req.patientName}
                          </span>{" "}
                          <span className="text-[#647175]">
                            ({formatDate(req.date)} at {formatTime(req.time)})
                          </span>
                        </div>
                        <StatusBadge status={req.status} />
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>
        ) : filteredSortedRows.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No matching appointments"
            description={
              hasActiveFilters
                ? "Try clearing your search, switching back to All Dates, or adjusting the status filter."
                : "No appointments have been scheduled yet. Book the first consultation to get started."
            }
            action={
              hasActiveFilters ? (
                <Button variant="outline" size="sm" onClick={resetAllFilters}>
                  Reset Filters
                </Button>
              ) : (
                <Button
                  size="sm"
                  icon={Plus}
                  onClick={() => openBookAppointment()}
                >
                  Book Appointment
                </Button>
              )
            }
            className="rounded-none border-0"
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#eef1f3] bg-[#fafbfb] text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#647175]">
                    <th className="px-4 py-3">Appointment ID</th>
                    <th className="px-4 py-3">Patient</th>
                    <th className="px-4 py-3">Date &amp; Time</th>
                    <th className="px-4 py-3">Visit Type</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3 text-right">Fee</th>
                    <th className="px-4 py-3 text-center">Token</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1f3] text-[13px]">
                  {paginatedRows.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => setActiveDrawerId(row.id)}
                      className="cursor-pointer transition-colors hover:bg-[#f7faf9]"
                    >
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="font-mono text-[12.5px] font-semibold text-[#046c4b]">
                          {row.id}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <PatientAvatar
                            name={row.patientName}
                            src={row.patient?.photoDataUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#162123]">
                              {row.patientName}
                            </p>
                            <p className="truncate font-mono text-[11.5px] text-[#647175]">
                              {row.patientPhone}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <p className="font-medium text-[#162123] tabular-nums">
                          {formatDate(row.date)}
                        </p>
                        <p className="text-[11.5px] text-[#647175] tabular-nums">
                          {formatTime(row.time)} · {row.sessionResolved}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-[#2c383b]">
                        {row.type === "New Consultation" ? "New Visit" : row.type}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[11.5px] font-medium ${SOURCE_BADGE_CLASS[row.sourceResolved]}`}
                        >
                          {row.sourceResolved}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-[12.5px] font-semibold text-[#162123] tabular-nums">
                        {formatINR(row.fee)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        {row.tokenNumber !== null ? (
                          <span className="inline-flex rounded-md bg-[#edf6f2] px-2 py-0.5 font-mono text-[12px] font-bold text-[#046c4b] tabular-nums">
                            #{String(row.tokenNumber).padStart(2, "0")}
                          </span>
                        ) : (
                          <span className="text-[12px] text-[#98a3a6]">—</span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusBadge status={row.status} />
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <RowActionsMenu row={row} onAction={handleRowAction} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Responsive Mobile / Tablet Card List */}
            <div className="divide-y divide-[#eef1f3] lg:hidden">
              {paginatedRows.map((row) => {
                const valid = getValidAppointmentActions(
                  row.status,
                  Boolean(row.token),
                );
                const primaryAction: AppointmentActionKey | null =
                  valid.includes("confirm")
                    ? "confirm"
                    : valid.includes("check_in")
                      ? "check_in"
                      : valid.includes("start_consultation")
                        ? "start_consultation"
                        : valid.includes("complete")
                          ? "complete"
                          : null;

                return (
                  <article
                    key={row.id}
                    onClick={() => setActiveDrawerId(row.id)}
                    className="cursor-pointer space-y-3 p-4 transition-colors hover:bg-[#f7faf9]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <PatientAvatar
                          name={row.patientName}
                          src={row.patient?.photoDataUrl}
                          size="md"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-semibold text-[#162123]">
                            {row.patientName}
                          </p>
                          <p className="font-mono text-[11.5px] text-[#046c4b]">
                            {row.id}{" "}
                            <span className="text-[#647175]">
                              · {row.patientPhone}
                            </span>
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={row.status} />
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#f6f8fa] px-3 py-2 text-[12px]">
                      <div>
                        <p className="text-[10.5px] text-[#6d7a7d]">Schedule</p>
                        <p className="font-medium text-[#162123] tabular-nums">
                          {formatDate(row.date)} · {formatTime(row.time)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10.5px] text-[#6d7a7d]">Fee / Token</p>
                        <p className="font-mono font-semibold text-[#162123] tabular-nums">
                          {formatINR(row.fee)}
                          {row.tokenNumber !== null
                            ? ` · #${String(row.tokenNumber).padStart(2, "0")}`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div
                      className="flex flex-wrap items-center justify-between gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium ${SOURCE_BADGE_CLASS[row.sourceResolved]}`}
                        >
                          {row.sourceResolved}
                        </span>
                        <span className="text-[12px] text-[#5c696d]">
                          {row.type === "New Consultation" ? "New Visit" : row.type}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {primaryAction && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleRowAction(primaryAction, row)}
                          >
                            {ACTION_META[primaryAction].label
                              .replace(" Appointment", "")
                              .replace(" Consultation", "")}
                          </Button>
                        )}
                        <RowActionsMenu row={row} onAction={handleRowAction} />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-col gap-3 border-t border-[#eef1f3] bg-[#fafbfb] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3 text-[12.5px] text-[#5c696d]">
                <span className="tabular-nums">
                  Showing <strong className="text-[#162123]">{startIndex}</strong>–
                  <strong className="text-[#162123]">{endIndex}</strong> of{" "}
                  <strong className="text-[#162123]">
                    {filteredSortedRows.length}
                  </strong>{" "}
                  appointments
                </span>
                <div className="w-[100px]">
                  <Select
                    aria-label="Rows per page"
                    value={String(pageSize)}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                    options={[
                      { value: "10", label: "10 / page" },
                      { value: "20", label: "20 / page" },
                      { value: "50", label: "50 / page" },
                    ]}
                    className="!h-8 !text-[12px]"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  icon={ChevronLeft}
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </Button>
                <span className="px-2 text-[12.5px] font-medium text-[#2c383b] tabular-nums">
                  Page {safePage} / {totalPages}
                </span>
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
          </>
        )}
      </section>

      {/* Details Drawer */}
      {activeDrawerRow && (
        <AppointmentDetailsDrawer
          appointment={activeDrawerRow}
          onClose={() => setActiveDrawerId(null)}
          onAction={handleRowAction}
        />
      )}

      {/* Online Request Review Drawer */}
      {reviewRequestRow && (
        <OnlineRequestReviewDrawer
          appointment={reviewRequestRow}
          onClose={() => setReviewRequestId(null)}
          onNotify={notify}
        />
      )}

      {/* Professional Reschedule Modal */}
      {rescheduleTarget && (
        <RescheduleAppointmentModal
          appointment={rescheduleTarget}
          onClose={() => setRescheduleTarget(null)}
          onRescheduled={(nextDate, nextTime) => {
            notify(
              `Rescheduled ${rescheduleTarget.id} to ${formatDate(nextDate)} at ${formatTime(nextTime)}`,
            );
            setRescheduleTarget(null);
          }}
        />
      )}

      {/* Cancel Appointment Modal with Required Category & Separate Remarks */}
      {cancelTarget && (
        <CancelRejectModal
          appointment={cancelTarget}
          mode="cancel"
          onClose={() => setCancelTarget(null)}
          onConfirm={handleConfirmCancel}
        />
      )}

      {/* Mark No Show Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(noShowTarget)}
        onCancel={() => setNoShowTarget(null)}
        onConfirm={() => {
          if (noShowTarget) {
            handleStatusTransition(noShowTarget, "No Show");
          }
          setNoShowTarget(null);
        }}
        title="Mark appointment as No Show?"
        description={
          noShowTarget
            ? `${noShowTarget.patientName} (${noShowTarget.id}) will be marked as No Show and any linked queue token will be skipped.`
            : ""
        }
        confirmLabel="Mark No Show"
        cancelLabel="Cancel"
        tone="danger"
      />
    </div>
  );
}
