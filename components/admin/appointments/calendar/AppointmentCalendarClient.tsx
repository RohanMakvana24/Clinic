"use client";

import {
  ArrowRight,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
  List,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  getAvailabilityConfigServerSnapshot,
  readAvailabilityConfig,
  subscribeAvailabilityConfig,
} from "@/lib/clinic-availability";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { AppointmentDetailsDrawer } from "@/components/admin/appointments/AppointmentDetailsDrawer";
import { CalendarAgendaView } from "@/components/admin/appointments/calendar/CalendarAgendaView";
import { CalendarDayView } from "@/components/admin/appointments/calendar/CalendarDayView";
import { CalendarMonthView } from "@/components/admin/appointments/calendar/CalendarMonthView";
import { CalendarWeekView } from "@/components/admin/appointments/calendar/CalendarWeekView";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  ConfirmDialog,
  DatePicker,
  FormField,
  Modal,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
} from "@/components/admin/ui";
import {
  CANCEL_REASON_PRESETS,
  getSessionFromTime,
  resolveBookingSource,
  type AppointmentActionKey,
  type EnrichedAppointmentRow,
} from "@/lib/admin-appointments";
import {
  addDaysCalendar,
  addMonthsCalendar,
  CALENDAR_STATUS_LIST,
  CALENDAR_VIEW_STORAGE_KEY,
  formatCalendarHeaderRange,
  getKolkataNow,
  matchesStatusFilter,
  validateRescheduleTarget,
  type CalendarView,
} from "@/lib/admin-calendar";
import { formatDate, formatTime, toISODate } from "@/lib/admin-format";
import type { AppointmentStatus } from "@/lib/admin-types";
import { CLINIC_TIMEZONE } from "@/lib/clinic-schedule";

const VIEW_OPTIONS: ReadonlyArray<{ id: CalendarView; label: string }> = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "agenda", label: "Agenda" },
];

type PendingDropReschedule = {
  row: EnrichedAppointmentRow;
  targetDateISO: string;
  targetTime24: string;
};

const viewListeners = new Set<() => void>();

function subscribeCalendarView(cb: () => void) {
  viewListeners.add(cb);
  const onStorage = (event: StorageEvent) => {
    if (event.key === CALENDAR_VIEW_STORAGE_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    viewListeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function readCalendarViewSnapshot(): CalendarView {
  try {
    const saved = window.localStorage.getItem(CALENDAR_VIEW_STORAGE_KEY);
    if (
      saved === "day" ||
      saved === "week" ||
      saved === "month" ||
      saved === "agenda"
    ) {
      return saved;
    }
    return window.innerWidth < 768 ? "agenda" : "week";
  } catch {
    return "week";
  }
}

export function AppointmentCalendarClient() {
  const router = useRouter();
  const { state, actions } = useClinicStore();
  const { openBookAppointment, openRescheduleAppointment, notify } =
    useAdminActions();

  const availConfig = useSyncExternalStore(
    subscribeAvailabilityConfig,
    readAvailabilityConfig,
    getAvailabilityConfigServerSnapshot,
  );
  void availConfig;

  const [kolkataNow, setKolkataNow] = useState(() => getKolkataNow());
  const view = useSyncExternalStore(
    subscribeCalendarView,
    readCalendarViewSnapshot,
    () => "week" as CalendarView,
  );
  const [anchorISO, setAnchorISO] = useState(() => getKolkataNow().dateISO);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | AppointmentStatus>(
    "ALL",
  );
  const [visitTypeFilter, setVisitTypeFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");

  // Modals / Drawers
  const [activeDrawerId, setActiveDrawerId] = useState<string | null>(null);
  const [pendingDrop, setPendingDrop] = useState<PendingDropReschedule | null>(
    null,
  );
  const [cancelTarget, setCancelTarget] =
    useState<EnrichedAppointmentRow | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelError, setCancelError] = useState("");
  const [noShowTarget, setNoShowTarget] =
    useState<EnrichedAppointmentRow | null>(null);

  // Keep current-time indicator accurate in Asia/Kolkata
  useEffect(() => {
    const id = window.setInterval(() => {
      setKolkataNow(getKolkataNow());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const changeView = useCallback((nextView: CalendarView) => {
    try {
      window.localStorage.setItem(CALENDAR_VIEW_STORAGE_KEY, nextView);
    } catch {
      // Ignore storage access errors
    }
    viewListeners.forEach((cb) => cb());
  }, []);

  const patientMap = useMemo(() => {
    const map = new Map<
      string,
      NonNullable<typeof state>["patients"][number]
    >();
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

  const allEnrichedRows = useMemo<EnrichedAppointmentRow[]>(() => {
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

  const statusCounts = useMemo(() => {
    const counts = new Map<AppointmentStatus, number>();
    for (const item of CALENDAR_STATUS_LIST) {
      counts.set(item.status, 0);
    }
    for (const row of allEnrichedRows) {
      const key: AppointmentStatus =
        row.status === "Scheduled" ? "Requested" : row.status;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [allEnrichedRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEnrichedRows.filter((row) => {
      if (!matchesStatusFilter(row.status, statusFilter)) return false;
      if (visitTypeFilter !== "ALL" && row.type !== visitTypeFilter) return false;
      if (sourceFilter !== "ALL" && row.sourceResolved !== sourceFilter) {
        return false;
      }
      if (q) {
        const hay = [
          row.id,
          row.patientId,
          row.patientName,
          row.patientPhone,
          row.reason,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    allEnrichedRows,
    statusFilter,
    visitTypeFilter,
    sourceFilter,
    searchQuery,
  ]);

  const activeDrawerRow = useMemo(
    () =>
      activeDrawerId
        ? allEnrichedRows.find((r) => r.id === activeDrawerId) ?? null
        : null,
    [activeDrawerId, allEnrichedRows],
  );

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    statusFilter !== "ALL" ||
    visitTypeFilter !== "ALL" ||
    sourceFilter !== "ALL";

  const resetFilters = () => {
    setSearchQuery("");
    setStatusFilter("ALL");
    setVisitTypeFilter("ALL");
    setSourceFilter("ALL");
  };

  const navigateStep = (direction: -1 | 1) => {
    if (view === "day") {
      setAnchorISO((prev) => addDaysCalendar(prev, direction));
    } else if (view === "week") {
      setAnchorISO((prev) => addDaysCalendar(prev, direction * 7));
    } else if (view === "month") {
      setAnchorISO((prev) => addMonthsCalendar(prev, direction));
    } else {
      setAnchorISO((prev) => addDaysCalendar(prev, direction * 14));
    }
  };

  const handleBookSlot = useCallback(
    (dateISO: string, time24: string) => {
      openBookAppointment({ initialDate: dateISO, initialTime: time24 });
    },
    [openBookAppointment],
  );

  const handleStatusTransition = useCallback(
    (
      row: EnrichedAppointmentRow,
      nextStatus: AppointmentStatus,
      extra?: { cancelReason?: string },
    ) => {
      if (!state) return;
      actions.updateAppointment(row.id, {
        status: nextStatus,
        ...(extra?.cancelReason ? { cancelReason: extra.cancelReason } : {}),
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
          openRescheduleAppointment(row.id);
          return;
        case "cancel":
          setCancelTarget(row);
          setCancelReason("");
          setCancelError("");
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
      openRescheduleAppointment,
      router,
    ],
  );

  const handleRequestDropReschedule = useCallback(
    (
      row: EnrichedAppointmentRow,
      targetDateISO: string,
      targetTime24: string,
    ) => {
      const check = validateRescheduleTarget(
        row,
        targetDateISO,
        targetTime24,
        allEnrichedRows,
        kolkataNow,
      );
      if (!check.ok) {
        notify(check.reason, "error");
        return;
      }
      setPendingDrop({ row, targetDateISO, targetTime24 });
    },
    [allEnrichedRows, kolkataNow, notify],
  );

  const handleConfirmDropReschedule = () => {
    if (!pendingDrop) return;
    const { row, targetDateISO, targetTime24 } = pendingDrop;
    // Re-validate right before persisting in case records changed
    const check = validateRescheduleTarget(
      row,
      targetDateISO,
      targetTime24,
      allEnrichedRows,
      kolkataNow,
    );
    if (!check.ok) {
      notify(check.reason, "error");
      setPendingDrop(null);
      return;
    }

    actions.updateAppointment(row.id, {
      date: targetDateISO,
      time: targetTime24,
      status:
        row.status === "No Show" || row.status === "Requested"
          ? "Confirmed"
          : row.status,
    });
    notify(
      `Rescheduled ${row.patientName} to ${formatDate(targetDateISO)} at ${formatTime(targetTime24)}`,
    );
    setPendingDrop(null);
  };

  const handleConfirmCancel = () => {
    if (!cancelTarget) return;
    const trimmed = cancelReason.trim();
    if (!trimmed) {
      setCancelError("Please enter a cancellation reason.");
      return;
    }
    handleStatusTransition(cancelTarget, "Cancelled", {
      cancelReason: trimmed,
    });
    setCancelTarget(null);
    setCancelReason("");
    setCancelError("");
  };

  const handleOpenDayView = useCallback(
    (dateISO: string) => {
      setAnchorISO(dateISO);
      changeView("day");
    },
    [changeView],
  );

  if (!state) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-[520px] w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumb={["Dashboard", "Appointments", "Calendar"]}
        icon={CalendarDays}
        title="Appointment Calendar"
        description="Interactive Day, Week, Month and Agenda scheduling synchronized across the clinic."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/settings/availability"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3.5 text-[13px] font-medium text-[#2c383b] transition-colors hover:bg-[#f6f8fa]"
            >
              <SlidersHorizontal
                className="size-4 text-[#046c4b]"
                aria-hidden="true"
              />
              <span>Availability</span>
            </Link>
            <Link
              href="/admin/appointments"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3.5 text-[13px] font-medium text-[#2c383b] transition-colors hover:bg-[#f6f8fa]"
            >
              <List className="size-4 text-[#046c4b]" aria-hidden="true" />
              <span>List View</span>
            </Link>
            <Button
              size="sm"
              icon={Plus}
              onClick={() => openBookAppointment({ initialDate: anchorISO })}
            >
              New Appointment
            </Button>
          </div>
        }
      />

      {/* Calendar Navigation & View Switcher Toolbar */}
      <section className="space-y-3 rounded-[14px] border border-[#e5e9ec] bg-white p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          {/* Date Nav & Dynamic Range */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center rounded-lg border border-[#dce3e1] bg-[#f6f8fa] p-0.5">
              <button
                type="button"
                onClick={() => navigateStep(-1)}
                aria-label="Previous period"
                className="grid size-8 cursor-pointer place-items-center rounded-md text-[#475458] transition-colors hover:bg-white hover:text-[#162123]"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setAnchorISO(kolkataNow.dateISO)}
                className={`h-8 cursor-pointer rounded-md px-3 text-[12.5px] font-medium transition-colors ${
                  anchorISO === kolkataNow.dateISO
                    ? "bg-white text-[#046c4b] shadow-xs"
                    : "text-[#475458] hover:text-[#162123]"
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => navigateStep(1)}
                aria-label="Next period"
                className="grid size-8 cursor-pointer place-items-center rounded-md text-[#475458] transition-colors hover:bg-white hover:text-[#162123]"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="w-[155px]">
              <DatePicker
                aria-label="Jump to date"
                value={anchorISO}
                onChange={(e) => {
                  if (e.target.value) setAnchorISO(e.target.value);
                }}
                className="!h-9 !text-[12.5px]"
              />
            </div>

            <div className="min-w-0">
              <h2 className="flex items-center gap-1.5 text-[16px] font-semibold tracking-[-0.015em] text-[#162123]">
                <CalendarRange
                  className="hidden size-4 shrink-0 text-[#046c4b] sm:block"
                  aria-hidden="true"
                />
                <span>{formatCalendarHeaderRange(view, anchorISO)}</span>
              </h2>
              <p className="inline-flex items-center gap-1 text-[11px] text-[#6d7a7d]">
                <Clock className="size-3" aria-hidden="true" />
                <span>{CLINIC_TIMEZONE} (IST)</span>
              </p>
            </div>
          </div>

          {/* Day / Week / Month / Agenda Switcher */}
          <div
            role="tablist"
            aria-label="Calendar view mode"
            className="inline-flex w-fit items-center gap-1 rounded-lg border border-[#e2e7e5] bg-[#f3f6f5] p-1"
          >
            {VIEW_OPTIONS.map((opt) => {
              const active = view === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => changeView(opt.id)}
                  className={`h-8 cursor-pointer rounded-md px-3.5 text-[12.5px] font-medium transition-colors ${
                    active
                      ? "bg-[#046c4b] text-white shadow-xs"
                      : "text-[#475458] hover:text-[#162123]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Filters Row */}
        <div className="grid grid-cols-1 gap-2.5 border-t border-[#eef1f3] pt-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_180px_170px_170px_auto]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7a878a]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search patient name, phone, AC ID or APT ref…"
              className="admin-input h-9 w-full rounded-lg border border-[#cfd8d5] bg-white pl-9 pr-8 text-[12.5px] text-[#162123] placeholder:text-[#8a9799]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 grid size-5 -translate-y-1/2 cursor-pointer place-items-center rounded text-[#7a878a] hover:bg-[#f2f5f4] hover:text-[#162123]"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | AppointmentStatus)
            }
            options={[
              { value: "ALL", label: "All Statuses" },
              ...CALENDAR_STATUS_LIST.map((s) => ({
                value: s.status,
                label: s.label,
              })),
            ]}
            className="!h-9 !text-[12.5px]"
          />

          <Select
            aria-label="Filter by visit type"
            value={visitTypeFilter}
            onChange={(e) => setVisitTypeFilter(e.target.value)}
            options={[
              { value: "ALL", label: "All Visit Types" },
              { value: "New Consultation", label: "New Visit" },
              { value: "Follow-up", label: "Follow-up" },
              { value: "Home Delivery", label: "Home Delivery" },
              { value: "Teleconsultation", label: "Teleconsultation" },
            ]}
            className="!h-9 !text-[12.5px]"
          />

          <Select
            aria-label="Filter by booking source"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            options={[
              { value: "ALL", label: "All Sources" },
              { value: "Online", label: "Online" },
              { value: "Phone", label: "Phone" },
              { value: "Walk-in", label: "Walk-in" },
            ]}
            className="!h-9 !text-[12.5px]"
          />

          <Button
            variant="ghost"
            size="sm"
            icon={RotateCcw}
            disabled={!hasActiveFilters}
            onClick={resetFilters}
            className="justify-self-start lg:justify-self-end"
          >
            Reset
          </Button>
        </div>

        {/* Clickable 8-Status Color Legend */}
        <div
          aria-label="Appointment status legend"
          className="flex flex-wrap items-center gap-1.5 border-t border-[#eef1f3] pt-3"
        >
          <span className="mr-1 text-[11.5px] font-medium text-[#647175]">
            Status:
          </span>
          {CALENDAR_STATUS_LIST.map((item) => {
            const active = statusFilter === item.status;
            const count = statusCounts.get(item.status) ?? 0;
            return (
              <button
                key={item.status}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  setStatusFilter((prev) =>
                    prev === item.status ? "ALL" : item.status,
                  )
                }
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-all ${
                  active
                    ? `${item.chipBg} ring-2 ring-[#046c4b]/25`
                    : "border-[#e5e9ec] bg-white text-[#475458] hover:border-[#cfd8d5] hover:bg-[#fafbfb]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`size-2 rounded-full ${item.dot}`}
                />
                <span>{item.label}</span>
                <span className="font-mono text-[10.5px] opacity-75 tabular-nums">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Calendar View */}
      <div className="transition-opacity duration-150">
        {view === "day" && (
          <CalendarDayView
            dateISO={anchorISO}
            appointments={filteredRows}
            kolkataNow={kolkataNow}
            onSelectAppointment={(row) => setActiveDrawerId(row.id)}
            onBookSlot={handleBookSlot}
          />
        )}

        {view === "week" && (
          <CalendarWeekView
            anchorISO={anchorISO}
            appointments={filteredRows}
            allAppointments={allEnrichedRows}
            kolkataNow={kolkataNow}
            onSelectAppointment={(row) => setActiveDrawerId(row.id)}
            onBookSlot={handleBookSlot}
            onRequestDropReschedule={handleRequestDropReschedule}
            onDayHeaderClick={handleOpenDayView}
          />
        )}

        {view === "month" && (
          <CalendarMonthView
            anchorISO={anchorISO}
            appointments={filteredRows}
            kolkataNow={kolkataNow}
            onSelectAppointment={(row) => setActiveDrawerId(row.id)}
            onSelectDateDayView={handleOpenDayView}
            onBookSlot={handleBookSlot}
          />
        )}

        {view === "agenda" && (
          <CalendarAgendaView
            anchorISO={anchorISO}
            appointments={filteredRows}
            kolkataNow={kolkataNow}
            onSelectAppointment={(row) => setActiveDrawerId(row.id)}
            onAction={handleRowAction}
            onBookNew={() => openBookAppointment({ initialDate: anchorISO })}
            onResetFilters={resetFilters}
            hasActiveFilters={hasActiveFilters}
          />
        )}
      </div>

      {/* Appointment Details Drawer */}
      {activeDrawerRow && (
        <AppointmentDetailsDrawer
          appointment={activeDrawerRow}
          onClose={() => setActiveDrawerId(null)}
          onAction={handleRowAction}
        />
      )}

      {/* Drag-and-Drop Confirm Reschedule Modal */}
      <Modal
        open={Boolean(pendingDrop)}
        onClose={() => setPendingDrop(null)}
        title="Confirm Reschedule"
        description={
          pendingDrop
            ? `Move ${pendingDrop.row.patientName}'s appointment (${pendingDrop.row.id}) to the new slot?`
            : undefined
        }
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPendingDrop(null)}
            >
              Keep Original Slot
            </Button>
            <Button size="sm" onClick={handleConfirmDropReschedule}>
              Confirm Reschedule
            </Button>
          </>
        }
      >
        {pendingDrop && (
          <div className="flex flex-col items-stretch gap-3 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#6d7a7d]">
                Current Slot
              </p>
              <p className="mt-0.5 text-[13.5px] font-semibold text-[#162123] tabular-nums">
                {formatDate(pendingDrop.row.date)}
              </p>
              <p className="font-mono text-[12.5px] text-[#5c696d] tabular-nums">
                {formatTime(pendingDrop.row.time)}
              </p>
            </div>

            <ArrowRight
              className="mx-auto size-5 shrink-0 text-[#046c4b]"
              aria-hidden="true"
            />

            <div className="min-w-0 sm:text-right">
              <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#046c4b]">
                New Slot
              </p>
              <p className="mt-0.5 text-[13.5px] font-semibold text-[#046c4b] tabular-nums">
                {formatDate(pendingDrop.targetDateISO)}
              </p>
              <p className="font-mono text-[12.5px] font-semibold text-[#046c4b] tabular-nums">
                {formatTime(pendingDrop.targetTime24)}
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Cancel Appointment Modal with Required Reason */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={`Cancel ${cancelTarget?.id ?? "Appointment"}`}
        description={
          cancelTarget
            ? `Record a reason for cancelling ${cancelTarget.patientName}'s appointment on ${formatDate(cancelTarget.date)} at ${formatTime(cancelTarget.time)}.`
            : undefined
        }
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCancelTarget(null)}
            >
              Keep Appointment
            </Button>
            <Button
              variant="danger"
              size="sm"
              icon={XCircle}
              onClick={handleConfirmCancel}
            >
              Confirm Cancellation
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <p className="mb-1.5 text-[12px] font-medium text-[#5c696d]">
              Quick reasons
            </p>
            <div className="flex flex-wrap gap-1.5">
              {CANCEL_REASON_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setCancelReason(preset);
                    setCancelError("");
                  }}
                  className={`cursor-pointer rounded-md border px-2.5 py-1 text-[11.5px] transition-colors ${
                    cancelReason === preset
                      ? "border-[#b42318]/40 bg-[#fef3f2] font-medium text-[#b42318]"
                      : "border-[#e2e7e5] bg-white text-[#475458] hover:bg-[#f6f8fa]"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <FormField
            label="Cancellation Reason"
            htmlFor="cal-cancel-reason"
            required
            error={cancelError}
          >
            <Textarea
              id="cal-cancel-reason"
              rows={3}
              placeholder="Explain why this appointment is being cancelled…"
              value={cancelReason}
              onChange={(e) => {
                setCancelReason(e.target.value);
                if (cancelError) setCancelError("");
              }}
              invalid={Boolean(cancelError)}
            />
          </FormField>
        </div>
      </Modal>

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
