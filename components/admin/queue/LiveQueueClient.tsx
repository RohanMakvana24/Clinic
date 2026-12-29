"use client";

import {
  ArrowDown,
  ArrowUp,
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  Coffee,
  ExternalLink,
  FileText,
  Monitor,
  MoreVertical,
  PhoneCall,
  Play,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  SkipForward,
  Stethoscope,
  Ticket,
  Timer,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { AppointmentDetailsDrawer } from "@/components/admin/appointments/AppointmentDetailsDrawer";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  PatientAvatar,
  Select,
  Skeleton,
  StatusBadge,
  Tabs,
} from "@/components/admin/ui";
import type {
  AppointmentActionKey,
  EnrichedAppointmentRow,
} from "@/lib/admin-appointments";
import { formatDate, formatTime } from "@/lib/admin-format";
import {
  computeQueueStats,
  computeSwapQueueOrderPatches,
  computeWaitingPositions,
  formatDurationLabel,
  formatElapsedHHMMSS,
  formatTokenNumber,
  getActiveDoctorToken,
  getBaseConsultDurationMins,
  getElapsedSeconds,
  getKolkataDateISO,
  getPriorityRank,
  getTokenElapsedMinutes,
  isHighPriority,
  isTokenOnDate,
  sortQueueTokens,
} from "@/lib/admin-queue";
import type { QueueStatus, QueueToken } from "@/lib/admin-types";
import {
  getAvailabilityConfigServerSnapshot,
  getEffectiveSessionsForDate,
  getKolkataTodayInfo,
  readAvailabilityConfig,
  subscribeAvailabilityConfig,
} from "@/lib/clinic-availability";
import { clinic } from "@/lib/clinic-data";
import {
  TokenGenerationDrawer,
  type TokenDrawerMode,
} from "./TokenGenerationDrawer";
import { TvDisplaySettingsDrawer } from "./TvDisplaySettingsDrawer";

type QueueTab = "All" | QueueStatus;

const QUEUE_TABS: QueueTab[] = [
  "All",
  "Waiting",
  "Called",
  "In Consultation",
  "Completed",
  "Skipped",
  "Cancelled",
];

function formatLiveClockIST(ms: number): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  })
    .format(new Date(ms))
    .toUpperCase();
}

function formatLongDateIST(ms: number): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(ms));
}

function getTokenStatusStyle(status: QueueStatus): string {
  if (status === "In Consultation") {
    return "border-[#cce4d9] bg-[#edf6f2] text-[#046c4b]";
  }
  if (status === "Called") {
    return "border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]";
  }
  if (status === "Waiting") {
    return "border-[#fde68a] bg-[#fff8eb] text-[#b45309]";
  }
  if (status === "Completed") {
    return "border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]";
  }
  if (status === "Skipped") {
    return "border-[#e5e7eb] bg-[#f4f6f7] text-[#4b5563]";
  }
  return "border-[#fecdca] bg-[#fef2f2] text-[#b42318]";
}

export function LiveQueueClient() {
  const router = useRouter();
  const { state, ready, actions } = useClinicStore();
  const { openPrintCenter, openPatientDetails, notify } = useAdminActions();

  const availabilityConfig = useSyncExternalStore(
    subscribeAvailabilityConfig,
    readAvailabilityConfig,
    getAvailabilityConfigServerSnapshot,
  );

  // Client-safe live clock (avoids Date.now() during Next.js prerender & sync setState in effect)
  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    const boot = window.setTimeout(() => setNowMs(Date.now()), 0);
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearTimeout(boot);
      window.clearInterval(id);
    };
  }, []);

  const [activeTab, setActiveTab] = useState<QueueTab>("All");
  const [sessionFilter, setSessionFilter] = useState<"All" | "Morning" | "Evening">("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [refreshSpin, setRefreshSpin] = useState(false);

  // Drawers & Modals
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<TokenDrawerMode>("appointment");
  const [tvInfoOpen, setTvInfoOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<QueueToken | null>(null);
  const [appointmentDrawerRow, setAppointmentDrawerRow] =
    useState<EnrichedAppointmentRow | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenuId) return;
    const onDown = (e: MouseEvent) => {
      if (!menuContainerRef.current?.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [openMenuId]);

  const effectiveNow = nowMs ?? 0;
  const todayISO = useMemo(
    () => (nowMs !== null ? getKolkataDateISO(nowMs) : ""),
    [nowMs],
  );

  const doctorStatus = useMemo(() => {
    if (!todayISO || nowMs === null) {
      return { label: "Checking schedule", tone: "slate" as const };
    }
    if (availabilityConfig.temporary.emergencyLeave) {
      return { label: "Emergency Leave", tone: "red" as const };
    }
    if (availabilityConfig.temporary.closedTodayDate === todayISO) {
      return { label: "Closed Today", tone: "red" as const };
    }
    const info = getKolkataTodayInfo(nowMs);
    const sessions = getEffectiveSessionsForDate(todayISO, availabilityConfig);
    if (sessions.length === 0) {
      return { label: "Holiday / Closed", tone: "slate" as const };
    }
    const active = sessions.find(
      (s) => info.minute >= s.start && info.minute < s.end,
    );
    if (active) {
      return { label: `Available · ${active.name}`, tone: "emerald" as const };
    }
    const next = sessions.find((s) => s.start > info.minute);
    if (next) {
      return { label: `Next: ${next.name} Session`, tone: "amber" as const };
    }
    return { label: "OPD Hours Ended", tone: "slate" as const };
  }, [availabilityConfig, todayISO, nowMs]);

  const todaysTokens = useMemo(() => {
    if (!state || !todayISO) return [];
    return state.queueTokens.filter((t) => isTokenOnDate(t, todayISO));
  }, [state, todayISO]);

  const baseConsult = useMemo(
    () =>
      getBaseConsultDurationMins(
        state?.queueTokens ?? [],
        availabilityConfig.slotSettings.slotDurationMins,
      ),
    [state, availabilityConfig.slotSettings.slotDurationMins],
  );

  const stats = useMemo(
    () => computeQueueStats(todaysTokens, baseConsult.mins, effectiveNow),
    [todaysTokens, baseConsult.mins, effectiveNow],
  );

  const waitingPositions = useMemo(
    () => computeWaitingPositions(todaysTokens, baseConsult.mins),
    [todaysTokens, baseConsult.mins],
  );

  const nowServing = useMemo(
    () => getActiveDoctorToken(todaysTokens),
    [todaysTokens],
  );

  const onBreak = Boolean(state?.doctorBreak?.onBreak);

  const patientMap = useMemo(
    () => new Map((state?.patients ?? []).map((p) => [p.id, p])),
    [state],
  );

  const appointmentMap = useMemo(
    () => new Map((state?.appointments ?? []).map((a) => [a.id, a])),
    [state],
  );

  const waitingByPriorityGroup = useMemo(() => {
    const waiting = sortQueueTokens(
      todaysTokens.filter((t) => t.status === "Waiting"),
    );
    const groups = new Map<number, QueueToken[]>();
    for (const t of waiting) {
      const rank = getPriorityRank(t.priority);
      const list = groups.get(rank) ?? [];
      list.push(t);
      groups.set(rank, list);
    }
    return groups;
  }, [todaysTokens]);

  const tabCounts = useMemo<Record<QueueTab, number>>(
    () => ({
      All: todaysTokens.length,
      Waiting: stats.waitingCount,
      Called: stats.calledCount,
      "In Consultation": stats.inConsultationCount,
      Completed: stats.completedCount,
      Skipped: stats.skippedCount,
      Cancelled: stats.cancelledCount,
    }),
    [todaysTokens.length, stats],
  );

  const filteredTokens = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = todaysTokens.filter((t) => {
      if (activeTab !== "All" && t.status !== activeTab) return false;
      if (sessionFilter !== "All" && t.session !== sessionFilter) return false;
      if (!q) return true;
      const padded = formatTokenNumber(t.tokenNumber);
      const pat = patientMap.get(t.patientId);
      return (
        t.patientName.toLowerCase().includes(q) ||
        t.patientId.toLowerCase().includes(q) ||
        padded.includes(q) ||
        String(t.tokenNumber).includes(q) ||
        (t.appointmentId?.toLowerCase().includes(q) ?? false) ||
        (pat?.phone.toLowerCase().includes(q) ?? false)
      );
    });

    // Keep Waiting ordered strictly by priority & arrival/custom order;
    // group active consultations first in "All" tab.
    if (activeTab === "Waiting") return sortQueueTokens(list);
    return [...list].sort((a, b) => {
      const statusWeight = (s: QueueStatus) =>
        s === "In Consultation"
          ? 0
          : s === "Called"
            ? 1
            : s === "Waiting"
              ? 2
              : s === "Skipped"
                ? 3
                : s === "Completed"
                  ? 4
                  : 5;
      const wDiff = statusWeight(a.status) - statusWeight(b.status);
      if (wDiff !== 0) return wDiff;
      if (a.status === "Waiting" && b.status === "Waiting") {
        const pDiff = getPriorityRank(a.priority) - getPriorityRank(b.priority);
        if (pDiff !== 0) return pDiff;
        const oDiff =
          (a.queueOrder ?? a.tokenNumber * 10) -
          (b.queueOrder ?? b.tokenNumber * 10);
        if (oDiff !== 0) return oDiff;
      }
      return a.tokenNumber - b.tokenNumber;
    });
  }, [todaysTokens, activeTab, sessionFilter, searchQuery, patientMap]);

  const handleOpenDrawer = (mode: TokenDrawerMode) => {
    setDrawerMode(mode);
    setDrawerOpen(true);
  };

  const handleRefresh = () => {
    setRefreshSpin(true);
    setNowMs(Date.now());
    window.setTimeout(() => setRefreshSpin(false), 500);
    notify("Queue refreshed", "info");
  };

  const handleMoveToken = (token: QueueToken, direction: "up" | "down") => {
    const patches = computeSwapQueueOrderPatches(todaysTokens, token.id, direction);
    if (!patches) return;
    for (const p of patches) {
      actions.updateQueueToken(p.id, {
        queueOrder: p.queueOrder,
        logAction: p.id === token.id ? `Moved ${direction} in queue` : undefined,
        logNote:
          p.id === token.id
            ? `Token ${formatTokenNumber(token.tokenNumber)} shifted ${direction} within priority group`
            : undefined,
      });
    }
    notify(`Moved Token ${formatTokenNumber(token.tokenNumber)} ${direction}`, "info");
    setOpenMenuId(null);
  };

  const handleTogglePriority = (token: QueueToken) => {
    const nextPriority = isHighPriority(token.priority) ? "Normal" : "Priority";
    actions.updateQueueToken(token.id, {
      priority: nextPriority,
      logAction: `Priority set to ${nextPriority}`,
      logNote: `Token ${formatTokenNumber(token.tokenNumber)} changed from ${token.priority} to ${nextPriority}`,
    });
    notify(
      `Token ${formatTokenNumber(token.tokenNumber)} marked ${nextPriority}`,
    );
    setOpenMenuId(null);
  };

  const handleSkipToken = (token: QueueToken) => {
    actions.updateQueueToken(token.id, {
      status: "Skipped",
      logAction: "Token Skipped",
      logNote: `Skipped Token ${formatTokenNumber(token.tokenNumber)} (${token.patientName})`,
    });
    notify(`Skipped Token ${formatTokenNumber(token.tokenNumber)}`, "info");
    setOpenMenuId(null);
  };

  const handleRestoreToken = (token: QueueToken) => {
    actions.updateQueueToken(token.id, {
      status: "Waiting",
      logAction: "Token Restored",
      logNote: `Restored skipped Token ${formatTokenNumber(token.tokenNumber)} back to waiting queue`,
    });
    notify(`Restored Token ${formatTokenNumber(token.tokenNumber)} to waiting`);
    setOpenMenuId(null);
  };

  const handleConfirmCancel = () => {
    if (!cancelTarget) return;
    const label = formatTokenNumber(cancelTarget.tokenNumber);
    actions.updateQueueToken(cancelTarget.id, {
      status: "Cancelled",
      cancelReason: "Cancelled from queue desk",
      logAction: "Token Cancelled",
      logNote: `Cancelled Token ${label} (${cancelTarget.patientName}). Number will not be reused.`,
    });
    notify(`Cancelled Token ${label}`, "info");
    setCancelTarget(null);
  };

  const handleOpenAppointmentDetails = (token: QueueToken) => {
    if (!token.appointmentId) return;
    const appt = appointmentMap.get(token.appointmentId);
    if (!appt) {
      notify("Linked appointment record not found", "error");
      return;
    }
    const patient = patientMap.get(appt.patientId) ?? null;
    setAppointmentDrawerRow({
      ...appt,
      patient,
      patientPhone: patient?.phone ?? appt.patientPhoneRaw ?? "—",
      sourceResolved: appt.source ?? (appt.mode === "Online" ? "Online" : "Walk-in"),
      sessionResolved: Number(appt.time.slice(0, 2)) < 15 ? "Morning" : "Evening",
      token,
      tokenNumber: token.tokenNumber,
    });
    setOpenMenuId(null);
  };

  const handleAppointmentDrawerAction = (
    action: AppointmentActionKey,
    appt: EnrichedAppointmentRow,
  ) => {
    if (action === "print_slip") {
      openPrintCenter({
        docType:
          appt.status === "Requested" || appt.status === "Scheduled"
            ? "appointment-request-slip"
            : "appointment-slip",
        appointmentId: appt.id,
        patientIds:
          appt.patientId && appt.patientId !== "PENDING"
            ? [appt.patientId]
            : undefined,
      });
      return;
    }
    if (action === "view_patient" && appt.patientId && appt.patientId !== "PENDING") {
      openPatientDetails(appt.patientId);
      return;
    }
    setAppointmentDrawerRow(null);
    router.push(`/admin/appointments?q=${encodeURIComponent(appt.id)}`);
  };

  const handleOpenCasePaper = (token: QueueToken) => {
    const openCase = (state?.clinicalCases ?? []).find(
      (c) =>
        !c.archivedAt &&
        (c.status === "Draft" || c.status === "In Progress") &&
        (c.queueTokenId === token.id || c.patientId === token.patientId),
    );
    if (openCase) {
      router.push(`/admin/cases/${encodeURIComponent(openCase.id)}/edit`);
      return;
    }
    const qs = new URLSearchParams({
      patientId: token.patientId,
      tokenId: token.id,
    });
    if (token.appointmentId) qs.set("appointmentId", token.appointmentId);
    router.push(`/admin/cases/new?${qs.toString()}`);
  };

  if (!ready || !state || nowMs === null) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-20 rounded-[14px]" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[104px] rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-[140px] rounded-[14px]" />
        <Skeleton className="h-[340px] rounded-[14px]" />
      </div>
    );
  }

  const doctorBadgeClass =
    doctorStatus.tone === "emerald"
      ? "border-[#cce4d9] bg-[#edf6f2] text-[#046c4b]"
      : doctorStatus.tone === "amber"
        ? "border-[#fde68a] bg-[#fff8eb] text-[#b45309]"
        : doctorStatus.tone === "red"
          ? "border-[#fecdca] bg-[#fef2f2] text-[#b42318]"
          : "border-[#e5e9ec] bg-[#f4f6f7] text-[#475458]";

  const nowServingElapsedSecs =
    nowServing?.status === "In Consultation"
      ? getElapsedSeconds(nowServing.consultationStartedAt, effectiveNow)
      : 0;

  return (
    <div className="space-y-5">
      {/* 1. PAGE HEADER */}
      <header className="flex flex-col gap-4 rounded-[14px] border border-[#e5e9ec] bg-white p-5 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <h1 className="text-[22px] font-semibold leading-[1.2] tracking-[-0.025em] text-[#162123]">
            Live Patient Queue
          </h1>
          <p className="mt-1 text-[13px] text-[#647175]">
            Manage today&apos;s patient flow and consultations.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-[#475458]">
            <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
              <CalendarClock className="size-3.5 text-[#046c4b]" aria-hidden="true" />
              {formatLongDateIST(nowMs)}
            </span>
            <span aria-hidden="true" className="text-[#c5cdcf]">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#162123] tabular-nums">
              <Clock className="size-3.5 text-[#046c4b]" aria-hidden="true" />
              {formatLiveClockIST(nowMs)} IST
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium ${doctorBadgeClass}`}
            >
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-current"
              />
              {doctorStatus.label}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/doctor-desk"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#046c4b]/30 bg-[#edf6f2] px-3 text-[12.5px] font-semibold text-[#046c4b] transition-colors hover:bg-[#e1f1ea]"
          >
            <Stethoscope className="size-3.5" aria-hidden="true" />
            <span>Doctor Desk</span>
          </Link>
          <Button
            variant="outline"
            size="sm"
            icon={RefreshCw}
            onClick={handleRefresh}
            className={refreshSpin ? "[&_svg]:animate-spin" : ""}
          >
            Refresh Queue
          </Button>
          <a
            href="/admin/queue/display"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12.5px] font-medium text-[#2c383b] transition-colors hover:bg-[#f6f8fa]"
          >
            <Monitor className="size-3.5 text-[#046c4b]" aria-hidden="true" />
            <span>Open TV Display</span>
          </a>
          <Button
            variant="outline"
            size="sm"
            icon={Settings2}
            onClick={() => setTvInfoOpen(true)}
          >
            Display Settings
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={UserPlus}
            onClick={() => handleOpenDrawer("walkin")}
          >
            Add Walk-in Patient
          </Button>
          <Button
            size="sm"
            icon={Ticket}
            onClick={() => handleOpenDrawer("appointment")}
          >
            Generate Token
          </Button>
        </div>
      </header>

      {onBreak && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#fde68a] bg-[#fffbeb] px-5 py-3 text-[13px] text-[#92400e]"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <Coffee className="size-4 text-[#b45309]" aria-hidden="true" />
            Doctor is currently on break
            {state.doctorBreak?.reason ? ` — ${state.doctorBreak.reason}` : ""}.
            Calling new patients is paused.
          </span>
          <Link
            href="/admin/doctor-desk"
            className="font-semibold text-[#046c4b] hover:underline"
          >
            Manage in Doctor Desk
          </Link>
        </div>
      )}

      {/* 2. SUMMARY CARDS (6 clickable data-driven cards) */}
      <section
        aria-label="Queue summary metrics"
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6"
      >
        {[
          {
            id: "All" as QueueTab,
            label: "Total Tokens Today",
            value: stats.totalTokens,
            icon: Ticket,
            accent: "bg-[#edf6f2] text-[#046c4b]",
          },
          {
            id: "Waiting" as QueueTab,
            label: "Waiting Patients",
            value: stats.waitingCount,
            icon: Users,
            accent: "bg-[#fff8eb] text-[#b45309]",
          },
          {
            id: "In Consultation" as QueueTab,
            label: "In Consultation",
            value: stats.inConsultationCount,
            icon: Stethoscope,
            accent: "bg-[#edf6f2] text-[#046c4b]",
          },
          {
            id: "Completed" as QueueTab,
            label: "Completed",
            value: stats.completedCount,
            icon: CheckCircle2,
            accent: "bg-[#eff6ff] text-[#1d4ed8]",
          },
          {
            id: "Skipped" as QueueTab,
            label: "Skipped Patients",
            value: stats.skippedCount,
            icon: SkipForward,
            accent: "bg-[#f4f6f7] text-[#475458]",
          },
          {
            id: "Waiting" as QueueTab,
            label: "Average Waiting Time",
            value: `${stats.avgWaitMins}m`,
            icon: Timer,
            accent: "bg-[#f5f3ff] text-[#6d28d9]",
            sub: `Est. base ${baseConsult.mins}m (${baseConsult.source})`,
          },
        ].map((card) => {
          const Icon = card.icon;
          const isSelected =
            card.label !== "Average Waiting Time" && activeTab === card.id;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => setActiveTab(card.id)}
              className={`cursor-pointer rounded-xl border bg-white p-4 text-left transition-colors ${
                isSelected
                  ? "border-[#046c4b] ring-1 ring-[#046c4b]/15"
                  : "border-[#e5e9ec] hover:border-[#b9d4c9]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[12px] font-medium leading-snug text-[#5c696d]">
                  {card.label}
                </span>
                <span
                  className={`grid size-7 shrink-0 place-items-center rounded-lg ${card.accent}`}
                >
                  <Icon className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2.5 text-[24px] font-semibold leading-none tracking-[-0.03em] text-[#162123] tabular-nums">
                {card.value}
              </p>
              {card.sub && (
                <p className="mt-1.5 truncate text-[10.5px] text-[#7a878a]">
                  {card.sub}
                </p>
              )}
            </button>
          );
        })}
      </section>

      {/* 3. NOW SERVING PANEL */}
      <section
        aria-label="Now serving"
        className="overflow-hidden rounded-[14px] border border-[#b9d9cc] bg-[#edf6f2]"
      >
        <div className="flex flex-col gap-5 p-5 lg:flex-row lg:items-center lg:justify-between">
          {nowServing ? (
            <>
              <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex shrink-0 flex-col items-center justify-center rounded-xl border-2 border-[#046c4b] bg-white px-5 py-3 text-center shadow-xs">
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#046c4b]">
                    Now Serving
                  </span>
                  <span className="mt-0.5 font-mono text-[36px] font-bold leading-none tracking-[0.04em] text-[#046c4b] tabular-nums">
                    {formatTokenNumber(nowServing.tokenNumber)}
                  </span>
                </div>

                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <PatientAvatar name={nowServing.patientName} size="md" />
                    <div className="min-w-0">
                      <h2 className="truncate text-[18px] font-semibold tracking-[-0.02em] text-[#162123]">
                        {nowServing.patientName}
                      </h2>
                      <p className="text-[12.5px] font-medium text-[#35554a]">
                        <span className="font-mono">{nowServing.patientId}</span>
                        {" · "}
                        {nowServing.visitType ?? "New Consultation"}
                        {" · "}
                        {nowServing.doctorName ?? clinic.doctor}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#35554a] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3.5 text-[#046c4b]" aria-hidden="true" />
                      Checked in {formatTime(nowServing.checkedInAt)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#046c4b]">
                      <Timer className="size-3.5" aria-hidden="true" />
                      {nowServing.status === "In Consultation"
                        ? `Consultation: ${formatElapsedHHMMSS(nowServingElapsedSecs)}`
                        : "Called — awaiting entry"}
                    </span>
                    <span className="rounded-md border border-[#b9d9cc] bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-[#046c4b]">
                      {nowServing.source ??
                        (nowServing.appointmentId ? "Appointment" : "Walk-in")}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {nowServing.status === "Called" && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      icon={PhoneCall}
                      disabled={onBreak}
                      onClick={() => {
                        const res = actions.recallPatient(nowServing.id);
                        if (res.ok) {
                          notify(
                            `Recalled Token ${formatTokenNumber(nowServing.tokenNumber)}`,
                            "info",
                          );
                        } else {
                          notify(res.error ?? "Unable to recall", "error");
                        }
                      }}
                    >
                      Recall
                    </Button>
                    <Button
                      size="sm"
                      icon={Play}
                      onClick={() => {
                        const res = actions.startConsultation(nowServing.id);
                        if (res.ok) {
                          notify(
                            `Started consultation for Token ${formatTokenNumber(nowServing.tokenNumber)}`,
                          );
                        } else {
                          notify(res.error ?? "Unable to start", "error");
                        }
                      }}
                    >
                      Start Consultation
                    </Button>
                  </>
                )}
                <Link
                  href={`/admin/patients/${nowServing.patientId}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#046c4b]/25 bg-white px-3.5 text-[13px] font-medium text-[#046c4b] transition-colors hover:bg-[#f6faf8]"
                >
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                  <span>View Patient Profile</span>
                </Link>
                <Button
                  variant={nowServing.status === "Called" ? "outline" : "primary"}
                  size="sm"
                  icon={FileText}
                  onClick={() => handleOpenCasePaper(nowServing)}
                >
                  Open Case Paper
                </Button>
              </div>
            </>
          ) : (
            <div className="flex w-full flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3.5">
                <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-[#b9d9cc] bg-white text-[#046c4b]">
                  <Stethoscope className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-[16px] font-semibold text-[#162123]">
                    No Active Consultation
                  </h2>
                  <p className="mt-0.5 text-[13px] text-[#35554a]">
                    {stats.waitingCount > 0
                      ? `${stats.waitingCount} patient${stats.waitingCount === 1 ? "" : "s"} waiting in queue. Use Doctor Desk for consultation controls and digital case papers.`
                      : "Issue a new token or register a walk-in patient to begin today's queue."}
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                icon={Ticket}
                onClick={() => handleOpenDrawer("appointment")}
              >
                Generate Token
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* 4. LIVE WAITING QUEUE DIRECTORY */}
      <section
        aria-label="Live queue directory"
        className="rounded-[14px] border border-[#e5e9ec] bg-white"
      >
        {/* Filter Toolbar */}
        <div className="flex flex-col gap-3 border-b border-[#eef1f3] p-4 lg:flex-row lg:items-center lg:justify-between">
          <Tabs
            items={QUEUE_TABS.map((tab) => ({
              id: tab,
              label: tab,
              count: tabCounts[tab],
            }))}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as QueueTab)}
            className="border-b-0"
          />

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-[240px]">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7a878a]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search token, name, ID..."
                className="h-9 w-full rounded-lg border border-[#d5dcdf] bg-white pl-9 pr-8 text-[13px] text-[#162123] placeholder:text-[#869296] focus:border-[#046c4b] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-[#7a878a] hover:text-[#162123]"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="w-full sm:w-[150px]">
              <Select
                value={sessionFilter}
                onChange={(e) =>
                  setSessionFilter(e.target.value as "All" | "Morning" | "Evening")
                }
                options={[
                  { value: "All", label: "All Sessions" },
                  { value: "Morning", label: "Morning" },
                  { value: "Evening", label: "Evening" },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Content */}
        {filteredTokens.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Ticket}
              title="No matching queue tokens"
              description={
                todaysTokens.length === 0
                  ? "No tokens have been issued today yet. Generate a token or add a walk-in patient."
                  : "Try adjusting your search query, session filter, or status tab."
              }
              className="border-dashed py-10"
            />
          </div>
        ) : (
          <div ref={menuContainerRef}>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#eef1f3] bg-[#fafbfb] text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#5c696d]">
                    <th className="px-4 py-3">Token</th>
                    <th className="px-3 py-3">Pos.</th>
                    <th className="px-4 py-3">Patient</th>
                    <th className="px-3 py-3">Source</th>
                    <th className="px-3 py-3">Check-in</th>
                    <th className="px-3 py-3">Wait Time</th>
                    <th className="px-3 py-3">Est. Wait</th>
                    <th className="px-3 py-3">Priority</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f3f4]">
                  {filteredTokens.map((token) => {
                    const posMeta = waitingPositions.get(token.id);
                    const isWaiting = token.status === "Waiting";
                    const liveWaitMins = isWaiting
                      ? getTokenElapsedMinutes(token, effectiveNow)
                      : token.status === "In Consultation"
                        ? getTokenElapsedMinutes(
                            token,
                            effectiveNow,
                            token.consultationStartedAt ?? token.checkedInAtIso,
                          )
                        : null;
                    const group = waitingByPriorityGroup.get(
                      getPriorityRank(token.priority),
                    );
                    const groupIdx = group?.findIndex((g) => g.id === token.id) ?? -1;
                    const canMoveUp = isWaiting && groupIdx > 0;
                    const canMoveDown =
                      isWaiting && group !== undefined && groupIdx < group.length - 1;
                    const sourceLabel =
                      token.source ?? (token.appointmentId ? "Appointment" : "Walk-in");
                    const highPrio = isHighPriority(token.priority);

                    return (
                      <tr
                        key={token.id}
                        className="transition-colors hover:bg-[#f9fbfa]"
                      >
                        <td className="px-4 py-3">
                          <span className="inline-flex min-w-[54px] items-center justify-center rounded-lg border border-[#d5e4de] bg-[#f3f8f6] px-2.5 py-1 font-mono text-[13.5px] font-bold text-[#046c4b] tabular-nums">
                            {formatTokenNumber(token.tokenNumber)}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-mono text-[12.5px] font-semibold text-[#475458] tabular-nums">
                          {posMeta ? `#${posMeta.position}` : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <PatientAvatar name={token.patientName} size="sm" />
                            <div className="min-w-0">
                              <Link
                                href={`/admin/patients/${token.patientId}`}
                                className="block truncate font-semibold text-[#162123] hover:text-[#046c4b]"
                              >
                                {token.patientName}
                              </Link>
                              <p className="truncate font-mono text-[11px] text-[#6d7a7d]">
                                {token.patientId}
                                {token.appointmentId ? ` · ${token.appointmentId}` : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                              sourceLabel === "Appointment"
                                ? "border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]"
                                : "border-[#e5e9ec] bg-[#f4f6f7] text-[#475458]"
                            }`}
                          >
                            {sourceLabel}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-[12.5px] text-[#2c383b] tabular-nums">
                          <span className="block font-medium">
                            {formatTime(token.checkedInAt)}
                          </span>
                          <span className="text-[11px] text-[#7a878a]">
                            {token.session}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-[12.5px] font-medium text-[#162123] tabular-nums">
                          {liveWaitMins !== null
                            ? formatDurationLabel(liveWaitMins)
                            : "—"}
                        </td>
                        <td className="px-3 py-3 text-[12.5px] text-[#5c696d] tabular-nums">
                          {posMeta ? (
                            <span>
                              ~{formatDurationLabel(posMeta.estimatedWaitMins)}{" "}
                              <span className="text-[10.5px] text-[#869296]">est.</span>
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                              highPrio
                                ? "border-[#fde68a] bg-[#fff8eb] text-[#b45309]"
                                : "border-[#e5e9ec] bg-white text-[#475458]"
                            }`}
                          >
                            {highPrio ? "Priority" : token.priority}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium ${getTokenStatusStyle(
                              token.status,
                            )}`}
                          >
                            {token.status}
                          </span>
                        </td>
                        <td className="relative px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            {isWaiting && (
                              <>
                                <button
                                  type="button"
                                  disabled={!canMoveUp}
                                  onClick={() => handleMoveToken(token, "up")}
                                  aria-label={`Move Token ${formatTokenNumber(token.tokenNumber)} up`}
                                  className="grid size-7 cursor-pointer place-items-center rounded-md border border-[#e5e9ec] text-[#475458] hover:bg-[#edf6f2] hover:text-[#046c4b] disabled:cursor-not-allowed disabled:opacity-35"
                                >
                                  <ArrowUp className="size-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  disabled={!canMoveDown}
                                  onClick={() => handleMoveToken(token, "down")}
                                  aria-label={`Move Token ${formatTokenNumber(token.tokenNumber)} down`}
                                  className="grid size-7 cursor-pointer place-items-center rounded-md border border-[#e5e9ec] text-[#475458] hover:bg-[#edf6f2] hover:text-[#046c4b] disabled:cursor-not-allowed disabled:opacity-35"
                                >
                                  <ArrowDown className="size-3.5" aria-hidden="true" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                openPrintCenter({
                                  docType: "token-slip",
                                  tokenId: token.id,
                                })
                              }
                              aria-label={`Reprint Token ${formatTokenNumber(token.tokenNumber)}`}
                              className="grid size-7 cursor-pointer place-items-center rounded-md border border-[#e5e9ec] text-[#475458] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                            >
                              <Printer className="size-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setOpenMenuId((prev) =>
                                  prev === token.id ? null : token.id,
                                )
                              }
                              aria-label={`More actions for Token ${formatTokenNumber(token.tokenNumber)}`}
                              className="grid size-7 cursor-pointer place-items-center rounded-md border border-[#e5e9ec] text-[#475458] hover:bg-[#f2f5f4]"
                            >
                              <MoreVertical className="size-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          {openMenuId === token.id && (
                            <div
                              role="menu"
                              className="absolute right-4 top-12 z-30 w-52 overflow-hidden rounded-xl border border-[#dfe5e3] bg-white py-1 text-left shadow-lg"
                            >
                              <Link
                                href={`/admin/patients/${token.patientId}`}
                                onClick={() => setOpenMenuId(null)}
                                className="flex w-full items-center gap-2 px-3 py-2 text-[12.5px] text-[#162123] hover:bg-[#f4f7f6]"
                              >
                                <ExternalLink className="size-3.5 text-[#046c4b]" />
                                View Patient Profile
                              </Link>
                              {token.appointmentId && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenAppointmentDetails(token)}
                                  className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-[12.5px] text-[#162123] hover:bg-[#f4f7f6]"
                                >
                                  <CalendarClock className="size-3.5 text-[#046c4b]" />
                                  Open Appointment Details
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  openPrintCenter({
                                    docType: "token-slip",
                                    tokenId: token.id,
                                  });
                                }}
                                className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-[12.5px] text-[#162123] hover:bg-[#f4f7f6]"
                              >
                                <Printer className="size-3.5 text-[#046c4b]" />
                                Reprint Token Slip
                              </button>
                              {(token.status === "Waiting" ||
                                token.status === "Skipped") && (
                                <button
                                  type="button"
                                  onClick={() => handleTogglePriority(token)}
                                  className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-[12.5px] text-[#162123] hover:bg-[#f4f7f6]"
                                >
                                  <Ticket className="size-3.5 text-[#b45309]" />
                                  {highPrio ? "Set Normal Priority" : "Mark as Priority"}
                                </button>
                              )}
                              {token.status === "Waiting" && (
                                <button
                                  type="button"
                                  onClick={() => handleSkipToken(token)}
                                  className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-[12.5px] text-[#475458] hover:bg-[#f4f7f6]"
                                >
                                  <SkipForward className="size-3.5" />
                                  Skip Token
                                </button>
                              )}
                              {token.status === "Skipped" && (
                                <button
                                  type="button"
                                  onClick={() => handleRestoreToken(token)}
                                  className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-[12.5px] text-[#046c4b] hover:bg-[#edf6f2]"
                                >
                                  <RotateCcw className="size-3.5" />
                                  Restore to Waiting
                                </button>
                              )}
                              {token.status !== "Cancelled" &&
                                token.status !== "Completed" && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setCancelTarget(token);
                                    }}
                                    className="flex w-full cursor-pointer items-center gap-2 border-t border-[#eef1f3] px-3 py-2 text-[12.5px] text-[#b42318] hover:bg-[#fef2f2]"
                                  >
                                    <Ban className="size-3.5" />
                                    Cancel Token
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

            {/* Mobile Cards */}
            <div className="divide-y divide-[#eef1f3] lg:hidden">
              {filteredTokens.map((token) => {
                const posMeta = waitingPositions.get(token.id);
                const isWaiting = token.status === "Waiting";
                const liveWaitMins = isWaiting
                  ? getTokenElapsedMinutes(token, effectiveNow)
                  : null;
                const sourceLabel =
                  token.source ?? (token.appointmentId ? "Appointment" : "Walk-in");
                const highPrio = isHighPriority(token.priority);

                return (
                  <div key={token.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex min-w-[56px] items-center justify-center rounded-lg border border-[#d5e4de] bg-[#edf6f2] px-2.5 py-2 font-mono text-[16px] font-bold text-[#046c4b] tabular-nums">
                          {formatTokenNumber(token.tokenNumber)}
                        </span>
                        <div className="min-w-0">
                          <Link
                            href={`/admin/patients/${token.patientId}`}
                            className="block truncate text-[14.5px] font-semibold text-[#162123]"
                          >
                            {token.patientName}
                          </Link>
                          <p className="font-mono text-[11.5px] text-[#6d7a7d]">
                            {token.patientId} · {sourceLabel}
                            {posMeta ? ` · Pos #${posMeta.position}` : ""}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={token.status} />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#475458] tabular-nums">
                      <span>Check-in: {formatTime(token.checkedInAt)}</span>
                      {liveWaitMins !== null && (
                        <span>Wait: {formatDurationLabel(liveWaitMins)}</span>
                      )}
                      {posMeta && (
                        <span>
                          Est: ~{formatDurationLabel(posMeta.estimatedWaitMins)}
                        </span>
                      )}
                      {highPrio && (
                        <span className="rounded bg-[#fff8eb] px-1.5 py-0.5 text-[11px] font-semibold text-[#b45309]">
                          Priority
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        icon={Printer}
                        onClick={() =>
                          openPrintCenter({
                            docType: "token-slip",
                            tokenId: token.id,
                          })
                        }
                      >
                        Slip
                      </Button>
                      {token.status === "Waiting" && (
                        <Button
                          variant="outline"
                          size="sm"
                          icon={SkipForward}
                          onClick={() => handleSkipToken(token)}
                        >
                          Skip
                        </Button>
                      )}
                      {token.status === "Skipped" && (
                        <Button
                          variant="outline"
                          size="sm"
                          icon={RotateCcw}
                          onClick={() => handleRestoreToken(token)}
                        >
                          Restore
                        </Button>
                      )}
                      {token.status !== "Cancelled" &&
                        token.status !== "Completed" && (
                          <Button
                            variant="outline"
                            size="sm"
                            icon={Ban}
                            onClick={() => setCancelTarget(token)}
                          >
                            Cancel
                          </Button>
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Estimate Footnote */}
      <p className="text-[11.5px] text-[#6d7a7d]">
        Estimated waiting times are indicative and calculated using{" "}
        {baseConsult.source === "historical"
          ? `the clinic's historical average (${baseConsult.mins} min/patient)`
          : `the configured consultation slot duration (${baseConsult.mins} min/patient)`}
        . Cancelled token numbers are permanently retired and never reused.
      </p>

      {/* Token Generation Drawer */}
      {drawerOpen && (
        <TokenGenerationDrawer
          open={drawerOpen}
          initialMode={drawerMode}
          todayISO={todayISO}
          baseConsultMins={baseConsult.mins}
          onClose={() => setDrawerOpen(false)}
          onError={(msg) => notify(msg, "error")}
          onGenerated={(token, shouldPrint) => {
            setDrawerOpen(false);
            notify(
              `Issued Token ${formatTokenNumber(token.tokenNumber)} for ${token.patientName}`,
            );
            if (shouldPrint) {
              openPrintCenter({
                docType: "token-slip",
                tokenId: token.id,
              });
            }
          }}
        />
      )}

      {/* Cancel Token Confirmation */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={
          cancelTarget
            ? `Cancel Token ${formatTokenNumber(cancelTarget.tokenNumber)}?`
            : "Cancel Token"
        }
        description={
          cancelTarget
            ? `This will cancel ${cancelTarget.patientName}'s token for ${formatDate(
                cancelTarget.dateISO ?? todayISO,
              )}. Cancelled token numbers are never reused.`
            : ""
        }
        confirmLabel="Cancel Token"
        tone="danger"
        onCancel={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
      />

      {/* TV Display Settings Drawer */}
      <TvDisplaySettingsDrawer
        open={tvInfoOpen}
        onClose={() => setTvInfoOpen(false)}
      />

      {/* Appointment Details Drawer */}
      {appointmentDrawerRow && (
        <AppointmentDetailsDrawer
          appointment={appointmentDrawerRow}
          onClose={() => setAppointmentDrawerRow(null)}
          onAction={handleAppointmentDrawerAction}
        />
      )}
    </div>
  );
}
