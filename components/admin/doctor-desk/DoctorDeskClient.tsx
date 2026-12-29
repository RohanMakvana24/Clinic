"use client";

import {
  Activity,
  AlertTriangle,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardPenLine,
  Clock,
  Coffee,
  ExternalLink,
  FileText,
  FlaskConical,
  HeartPulse,
  History,
  ListOrdered,
  Monitor,
  PhoneCall,
  Pill,
  Play,
  Receipt,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  StickyNote,
  Stethoscope,
  Timer,
  User,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  CompleteConsultationModal,
  type CompleteConsultationChoice,
} from "@/components/admin/queue/CompleteConsultationModal";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  FormField,
  Modal,
  PatientAvatar,
  Skeleton,
  StatusBadge,
  Tabs,
  Textarea,
} from "@/components/admin/ui";
import { isLabCategory } from "@/lib/admin-doc-db";
import { formatDate, formatTime } from "@/lib/admin-format";
import { formatPatientAge } from "@/lib/admin-patient-draft";
import {
  computeQueueStats,
  formatDurationLabel,
  formatElapsedHHMMSS,
  formatTokenNumber,
  getActiveDoctorToken,
  getBaseConsultDurationMins,
  getElapsedSeconds,
  getKolkataDateISO,
  getNextCallableToken,
  getTokenElapsedMinutes,
  isHighPriority,
  isTokenOnDate,
  sortQueueTokens,
} from "@/lib/admin-queue";
import type { QueueToken } from "@/lib/admin-types";
import {
  getAvailabilityConfigServerSnapshot,
  getEffectiveSessionsForDate,
  getKolkataTodayInfo,
  readAvailabilityConfig,
  subscribeAvailabilityConfig,
} from "@/lib/clinic-availability";

type DeskQueueTab = "Waiting" | "Called" | "Skipped";
type HistorySectionKey =
  | "summary"
  | "prescriptions"
  | "allergies"
  | "conditions"
  | "vitals"
  | "labs";

function formatClockIST(ms: number): string {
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

function hasKnownAllergy(allergies?: string): boolean {
  if (!allergies) return false;
  const normalized = allergies.trim().toLowerCase();
  return (
    normalized.length > 0 &&
    normalized !== "none known" &&
    normalized !== "none" &&
    normalized !== "nil" &&
    normalized !== "na"
  );
}

export function DoctorDeskClient() {
  const { state, ready, actions } = useClinicStore();
  const { openQuickBilling, openBookAppointment, notify } = useAdminActions();

  const availabilityConfig = useSyncExternalStore(
    subscribeAvailabilityConfig,
    readAvailabilityConfig,
    getAvailabilityConfigServerSnapshot,
  );

  // Client-safe ticking clock (no Date.now() during prerender, no sync setState in effect)
  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    const boot = window.setTimeout(() => setNowMs(Date.now()), 0);
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearTimeout(boot);
      window.clearInterval(id);
    };
  }, []);

  const [queueTab, setQueueTab] = useState<DeskQueueTab>("Waiting");
  const [skipTarget, setSkipTarget] = useState<QueueToken | null>(null);
  const [skipReason, setSkipReason] = useState("");
  const [completeOpen, setCompleteOpen] = useState(false);
  const [breakModalOpen, setBreakModalOpen] = useState(false);
  const [breakReason, setBreakReason] = useState("Short break");

  // Expandable medical history cards
  const [expandedSections, setExpandedSections] = useState<
    Record<HistorySectionKey, boolean>
  >({
    summary: true,
    prescriptions: true,
    allergies: true,
    conditions: false,
    vitals: true,
    labs: false,
  });

  const toggleSection = (key: HistorySectionKey) => {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const effectiveNow = nowMs ?? 0;
  const todayISO = useMemo(
    () => (nowMs !== null ? getKolkataDateISO(nowMs) : ""),
    [nowMs],
  );

  const todaysTokens = useMemo(() => {
    if (!state || !todayISO) return [];
    return state.queueTokens.filter((t) => isTokenOnDate(t, todayISO));
  }, [state, todayISO]);

  const activeToken = useMemo(
    () => getActiveDoctorToken(todaysTokens),
    [todaysTokens],
  );

  const nextWaitingToken = useMemo(
    () => getNextCallableToken(todaysTokens),
    [todaysTokens],
  );

  const waitingList = useMemo(
    () => sortQueueTokens(todaysTokens.filter((t) => t.status === "Waiting")),
    [todaysTokens],
  );
  const calledList = useMemo(
    () => todaysTokens.filter((t) => t.status === "Called"),
    [todaysTokens],
  );
  const skippedList = useMemo(
    () => todaysTokens.filter((t) => t.status === "Skipped"),
    [todaysTokens],
  );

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

  const avgCompletedDurationMins = useMemo(() => {
    const samples = todaysTokens
      .filter((t) => t.status === "Completed" && (t.durationSeconds ?? 0) > 0)
      .map((t) => (t.durationSeconds as number) / 60);
    if (samples.length === 0) return baseConsult.mins;
    return Math.max(
      1,
      Math.round(samples.reduce((a, b) => a + b, 0) / samples.length),
    );
  }, [todaysTokens, baseConsult.mins]);

  const onBreak = Boolean(state?.doctorBreak?.onBreak);

  const breakElapsedSeconds = useMemo(
    () =>
      onBreak ? getElapsedSeconds(state?.doctorBreak?.startedAt, effectiveNow) : 0,
    [onBreak, state?.doctorBreak?.startedAt, effectiveNow],
  );

  const consultationElapsedSeconds = useMemo(() => {
    if (!activeToken || activeToken.status !== "In Consultation") return 0;
    return getElapsedSeconds(activeToken.consultationStartedAt, effectiveNow);
  }, [activeToken, effectiveNow]);

  const doctorAvailabilityBadge = useMemo(() => {
    if (onBreak) return { label: "On Break", cls: "border-[#fde68a] bg-[#fff8eb] text-[#b45309]" };
    if (!todayISO || nowMs === null) {
      return { label: "Checking...", cls: "border-[#e5e9ec] bg-[#f4f6f7] text-[#475458]" };
    }
    if (availabilityConfig.temporary.emergencyLeave) {
      return { label: "Emergency Leave", cls: "border-[#fecdca] bg-[#fef2f2] text-[#b42318]" };
    }
    if (availabilityConfig.temporary.closedTodayDate === todayISO) {
      return { label: "Closed Today", cls: "border-[#fecdca] bg-[#fef2f2] text-[#b42318]" };
    }
    if (activeToken?.status === "In Consultation") {
      return { label: "In Consultation", cls: "border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]" };
    }
    const info = getKolkataTodayInfo(nowMs);
    const sessions = getEffectiveSessionsForDate(todayISO, availabilityConfig);
    const inSession = sessions.some(
      (s) => info.minute >= s.start && info.minute < s.end,
    );
    return inSession
      ? { label: "Available", cls: "border-[#cce4d9] bg-[#edf6f2] text-[#046c4b]" }
      : { label: "Off OPD Hours", cls: "border-[#e5e9ec] bg-[#f4f6f7] text-[#475458]" };
  }, [onBreak, todayISO, nowMs, availabilityConfig, activeToken?.status]);

  // Strictly isolated records for ONLY the currently active patient
  const currentPatientData = useMemo(() => {
    if (!state || !activeToken) return null;
    const pid = activeToken.patientId;
    const patient = state.patients.find((p) => p.id === pid) ?? null;
    const appointment = activeToken.appointmentId
      ? state.appointments.find((a) => a.id === activeToken.appointmentId) ?? null
      : null;
    const cases = state.casePapers
      .filter((c) => c.patientId === pid)
      .sort((a, b) => b.date.localeCompare(a.date));
    const prescriptions = state.prescriptions
      .filter((r) => r.patientId === pid)
      .sort((a, b) => b.date.localeCompare(a.date));
    const vitals = (state.vitals ?? [])
      .filter((v) => v.patientId === pid)
      .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
    const labReports = (state.documents ?? [])
      .filter((d) => d.patientId === pid && isLabCategory(d.category))
      .sort((a, b) => b.date.localeCompare(a.date));
    const completedVisitsCount = state.appointments.filter(
      (a) => a.patientId === pid && a.status === "Completed",
    ).length;

    return {
      patient,
      appointment,
      cases,
      latestCase: cases[0] ?? null,
      prescriptions,
      latestVitals: vitals[0] ?? null,
      labReports,
      previousVisitCount: patient
        ? Math.max(patient.totalVisits, completedVisitsCount)
        : completedVisitsCount,
    };
  }, [state, activeToken]);

  // Action handlers
  const handleCallNext = () => {
    const res = actions.callNextPatient();
    if (!res.ok || !res.token) {
      notify(res.error ?? "Unable to call next patient", "info");
      return;
    }
    notify(
      `Called Token ${formatTokenNumber(res.token.tokenNumber)} — ${res.token.patientName}`,
    );
  };

  const handleRecall = (token: QueueToken) => {
    const res = actions.recallPatient(token.id);
    if (!res.ok || !res.token) {
      notify(res.error ?? "Unable to recall patient", "error");
      return;
    }
    notify(
      `Recalled Token ${formatTokenNumber(res.token.tokenNumber)} — ${res.token.patientName}`,
      "info",
    );
  };

  const handleStartConsultation = (token: QueueToken) => {
    const res = actions.startConsultation(token.id);
    if (!res.ok) {
      notify(res.error ?? "Could not start consultation", "error");
      return;
    }
    notify(
      `Consultation started for Token ${formatTokenNumber(token.tokenNumber)}`,
    );
  };

  const handleConfirmSkip = () => {
    if (!skipTarget) return;
    const res = actions.skipQueueToken(skipTarget.id, skipReason);
    if (!res.ok) {
      notify(res.error ?? "Unable to skip patient", "error");
    } else {
      notify(
        `Skipped Token ${formatTokenNumber(skipTarget.tokenNumber)} — ${skipTarget.patientName}`,
        "info",
      );
    }
    setSkipTarget(null);
    setSkipReason("");
  };

  const handleCompleteConfirm = (payload: {
    choice: CompleteConsultationChoice;
    remarks: string;
    followUpDate: string;
    durationSeconds: number;
  }) => {
    if (!activeToken) return;
    const targetPatientId = activeToken.patientId;
    const targetApptId = activeToken.appointmentId;
    const targetLabel = formatTokenNumber(activeToken.tokenNumber);

    const res = actions.completeConsultation(activeToken.id, {
      remarks: payload.remarks,
      followUpDate: payload.followUpDate,
      durationSeconds: payload.durationSeconds,
    });
    if (!res.ok) {
      notify(res.error ?? "Could not complete consultation", "error");
      return;
    }
    setCompleteOpen(false);

    if (payload.choice === "bill") {
      notify(`Completed Token ${targetLabel} — opening billing`);
      openQuickBilling({
        initialPatientId: targetPatientId,
        initialAppointmentId: targetApptId,
      });
      return;
    }

    if (payload.choice === "next") {
      const nextRes = actions.callNextPatient();
      if (nextRes.ok && nextRes.token) {
        notify(
          `Completed Token ${targetLabel} · Now calling Token ${formatTokenNumber(
            nextRes.token.tokenNumber,
          )}`,
        );
      } else {
        notify(`Completed Token ${targetLabel} · ${nextRes.error ?? "Queue clear"}`, "info");
      }
      return;
    }

    notify(`Consultation completed for Token ${targetLabel}`);
  };

  const handleConfirmBreak = () => {
    actions.startDoctorBreak(breakReason);
    setBreakModalOpen(false);
    notify("Status set to On Break — automatic calling paused", "info");
  };

  const handleResume = () => {
    actions.resumeDoctorAvailability();
    notify("Availability resumed — waiting queue is ready");
  };

  if (!ready || !state || nowMs === null) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-20 rounded-[14px]" />
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <Skeleton className="h-[520px] rounded-[14px] xl:col-span-3" />
          <Skeleton className="h-[520px] rounded-[14px] xl:col-span-5" />
          <Skeleton className="h-[520px] rounded-[14px] xl:col-span-4" />
        </div>
      </div>
    );
  }

  const displayedQueue =
    queueTab === "Waiting"
      ? waitingList
      : queueTab === "Called"
        ? calledList
        : skippedList;

  const queryContext = activeToken
    ? `&patientId=${encodeURIComponent(activeToken.patientId)}&tokenId=${encodeURIComponent(
        activeToken.id,
      )}${
        activeToken.appointmentId
          ? `&appointmentId=${encodeURIComponent(activeToken.appointmentId)}`
          : ""
      }`
    : "";

  const patientBaseHref = activeToken
    ? `/admin/patients/${activeToken.patientId}`
    : "#";

  const quickActions = activeToken
    ? [
        {
          label: "Full Patient Profile",
          icon: User,
          href: `${patientBaseHref}?tab=overview${queryContext}`,
        },
        {
          label: "Previous Case History",
          icon: History,
          href: `${patientBaseHref}?tab=cases${queryContext}`,
        },
        (() => {
          const openCase = (state?.clinicalCases ?? []).find(
            (c) =>
              !c.archivedAt &&
              (c.status === "Draft" || c.status === "In Progress") &&
              (c.queueTokenId === activeToken.id ||
                c.patientId === activeToken.patientId),
          );
          if (openCase) {
            return {
              label: "Resume Case Paper",
              icon: FileText,
              href: `/admin/cases/${encodeURIComponent(openCase.id)}/edit`,
            };
          }
          return {
            label: "New Case Paper",
            icon: FileText,
            href: `/admin/cases/new?patientId=${encodeURIComponent(
              activeToken.patientId,
            )}&tokenId=${encodeURIComponent(activeToken.id)}${
              activeToken.appointmentId
                ? `&appointmentId=${encodeURIComponent(activeToken.appointmentId)}`
                : ""
            }`,
          };
        })(),
        {
          label: "Add Vitals",
          icon: HeartPulse,
          href: `${patientBaseHref}?tab=vitals${queryContext}`,
        },
        {
          label: "Write Prescription",
          icon: ClipboardPenLine,
          href: `/admin/prescriptions/new?patientId=${encodeURIComponent(
            activeToken.patientId,
          )}&tokenId=${encodeURIComponent(activeToken.id)}${
            activeToken.appointmentId
              ? `&appointmentId=${encodeURIComponent(activeToken.appointmentId)}`
              : ""
          }`,
        },
        {
          label: "View Lab Reports",
          icon: FlaskConical,
          href: `${patientBaseHref}?tab=labs${queryContext}`,
        },
        {
          label: "Add Doctor Notes",
          icon: StickyNote,
          href: `${patientBaseHref}?tab=notes${queryContext}`,
        },
      ]
    : [];

  return (
    <div className="space-y-5">
      {/* HEADER BAR */}
      <header className="flex flex-col gap-4 rounded-[14px] border border-[#e5e9ec] bg-white p-5 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] font-semibold leading-[1.2] tracking-[-0.025em] text-[#162123]">
              Doctor Desk
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${doctorAvailabilityBadge.cls}`}
            >
              <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
              {doctorAvailabilityBadge.label}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#526063] tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CalendarClock className="size-3.5 text-[#046c4b]" aria-hidden="true" />
              {formatLongDateIST(nowMs)}
            </span>
            <span aria-hidden="true" className="text-[#c5cdcf]">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#162123]">
              <Clock className="size-3.5 text-[#046c4b]" aria-hidden="true" />
              {formatClockIST(nowMs)} IST
            </span>
            <span aria-hidden="true" className="text-[#c5cdcf]">
              ·
            </span>
            <span>{state.doctor.name}</span>
          </div>
        </div>

        {/* Consultation Statistics + Break Toggle */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-wrap items-center divide-x divide-[#e5e9ec] rounded-xl border border-[#e5e9ec] bg-[#fafbfb] text-[12px]">
            <div className="px-3.5 py-2">
              <span className="block text-[10.5px] text-[#6d7a7d]">Waiting</span>
              <strong className="font-mono text-[15px] text-[#162123] tabular-nums">
                {stats.waitingCount}
              </strong>
            </div>
            <div className="px-3.5 py-2">
              <span className="block text-[10.5px] text-[#6d7a7d]">Called</span>
              <strong className="font-mono text-[15px] text-[#1d4ed8] tabular-nums">
                {stats.calledCount}
              </strong>
            </div>
            <div className="px-3.5 py-2">
              <span className="block text-[10.5px] text-[#6d7a7d]">Done Today</span>
              <strong className="font-mono text-[15px] text-[#046c4b] tabular-nums">
                {stats.completedCount}
              </strong>
            </div>
            <div className="px-3.5 py-2">
              <span className="block text-[10.5px] text-[#6d7a7d]">Avg Consult</span>
              <strong className="font-mono text-[15px] text-[#162123] tabular-nums">
                {avgCompletedDurationMins}m
              </strong>
            </div>
          </div>

          <Link
            href="/admin/queue"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f4f7f6]"
          >
            <ListOrdered className="size-3.5 text-[#046c4b]" aria-hidden="true" />
            <span>Reception Queue</span>
          </Link>

          <a
            href="/admin/queue/display"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f4f7f6]"
          >
            <Monitor className="size-3.5 text-[#046c4b]" aria-hidden="true" />
            <span>Open TV Display</span>
          </a>

          {onBreak ? (
            <Button
              size="sm"
              icon={Play}
              onClick={handleResume}
            >
              Resume Availability
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              icon={Coffee}
              onClick={() => setBreakModalOpen(true)}
            >
              Take Break
            </Button>
          )}
        </div>
      </header>

      {/* ON BREAK BANNER */}
      {onBreak && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-[14px] border border-[#fde68a] bg-[#fffbeb] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#fef3c7] text-[#b45309]">
              <Coffee className="size-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[13.5px] font-semibold text-[#92400e]">
                Doctor is currently on break
              </p>
              <p className="text-[12px] text-[#a16207] tabular-nums">
                {state.doctorBreak?.reason || "Short break"} · Break duration:{" "}
                <strong className="font-mono">
                  {formatElapsedHHMMSS(breakElapsedSeconds)}
                </strong>{" "}
                · Automatic calling is paused; {stats.waitingCount} patients remain in
                queue.
              </p>
            </div>
          </div>
          <Button size="sm" icon={Play} onClick={handleResume}>
            Resume Availability
          </Button>
        </div>
      )}

      {/* 3-SECTION RESPONSIVE WORKSPACE */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* LEFT: WAITING / CALLED / SKIPPED QUEUE */}
        <section
          aria-label="Doctor waiting queue"
          className="flex flex-col rounded-[14px] border border-[#e5e9ec] bg-white xl:col-span-3"
        >
          <div className="border-b border-[#eef1f3] px-4 pt-3">
            <Tabs
              variant="underline"
              activeId={queueTab}
              onChange={(id) => setQueueTab(id as DeskQueueTab)}
              items={[
                { id: "Waiting", label: "Waiting", count: waitingList.length },
                { id: "Called", label: "Called", count: calledList.length },
                { id: "Skipped", label: "Skipped", count: skippedList.length },
              ]}
              className="gap-4 border-b-0"
            />
          </div>

          <div className="flex-1 divide-y divide-[#f0f3f4] overflow-y-auto p-2 xl:max-h-[680px]">
            {displayedQueue.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={ListOrdered}
                  title={`No ${queueTab.toLowerCase()} tokens`}
                  description={
                    queueTab === "Waiting"
                      ? "All waiting patients have been attended."
                      : queueTab === "Called"
                        ? "Call the next patient to see them here."
                        : "Skipped tokens will appear here for recall."
                  }
                  className="border-dashed py-8"
                />
              </div>
            ) : (
              displayedQueue.map((token) => {
                const waitMins = getTokenElapsedMinutes(token, effectiveNow);
                const highPrio = isHighPriority(token.priority);
                const isSelected = activeToken?.id === token.id;
                return (
                  <div
                    key={token.id}
                    className={`rounded-xl p-3 transition-colors ${
                      isSelected ? "bg-[#edf6f2] ring-1 ring-[#b9d9cc]" : "hover:bg-[#f9fbfa]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`inline-flex min-w-[46px] items-center justify-center rounded-lg border px-2 py-1 font-mono text-[13px] font-bold tabular-nums ${
                            token.status === "Called"
                              ? "border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]"
                              : token.status === "Skipped"
                                ? "border-[#e5e9ec] bg-[#f4f6f7] text-[#475458]"
                                : "border-[#d5e4de] bg-[#f3f8f6] text-[#046c4b]"
                          }`}
                        >
                          {formatTokenNumber(token.tokenNumber)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-semibold text-[#162123]">
                            {token.patientName}
                          </p>
                          <p className="truncate text-[11px] text-[#647175] tabular-nums">
                            {token.visitType ?? "Consultation"} ·{" "}
                            {formatDurationLabel(waitMins)} wait
                          </p>
                        </div>
                      </div>
                      {highPrio && (
                        <span className="shrink-0 rounded bg-[#fff8eb] px-1.5 py-0.5 text-[10px] font-semibold text-[#b45309]">
                          Priority
                        </span>
                      )}
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-[#6d7a7d]">
                      <span className="tabular-nums">
                        In: {formatTime(token.checkedInAt)}
                        {token.recallCount ? ` · Recall ×${token.recallCount}` : ""}
                      </span>

                      {token.status === "Skipped" && (
                        <Button
                          variant="outline"
                          size="sm"
                          icon={RotateCcw}
                          disabled={onBreak || Boolean(activeToken)}
                          onClick={() => handleRecall(token)}
                          className="h-7 px-2.5 text-[11.5px]"
                        >
                          Recall
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* CENTER: CURRENT PATIENT & CONSULTATION CONTROLS */}
        <section
          aria-label="Current patient consultation workspace"
          className="flex flex-col gap-4 xl:col-span-5"
        >
          {/* Prominent Control Bar */}
          <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Button
                icon={PhoneCall}
                disabled={onBreak || Boolean(activeToken) || !nextWaitingToken}
                onClick={handleCallNext}
                className="col-span-2 h-10 sm:col-span-2"
              >
                {nextWaitingToken
                  ? `Call Next (${formatTokenNumber(nextWaitingToken.tokenNumber)})`
                  : "Call Next Patient"}
              </Button>

              <Button
                variant="outline"
                icon={RotateCcw}
                disabled={onBreak || !activeToken || activeToken.status !== "Called"}
                onClick={() => activeToken && handleRecall(activeToken)}
                className="h-10"
              >
                Recall
              </Button>

              <Button
                variant="outline"
                icon={Play}
                disabled={!activeToken || activeToken.status !== "Called"}
                onClick={() => activeToken && handleStartConsultation(activeToken)}
                className="h-10 border-[#046c4b]/40 text-[#046c4b] hover:bg-[#edf6f2]"
              >
                Start
              </Button>

              <Button
                variant="outline"
                icon={SkipForward}
                disabled={!activeToken}
                onClick={() => activeToken && setSkipTarget(activeToken)}
                className="col-span-1 h-10 sm:col-span-2"
              >
                Skip Patient
              </Button>

              <Button
                icon={CheckCircle2}
                disabled={!activeToken || activeToken.status !== "In Consultation"}
                onClick={() => setCompleteOpen(true)}
                className="col-span-1 h-10 bg-[#046c4b] hover:bg-[#035a3e] sm:col-span-2"
              >
                Complete Consultation
              </Button>
              {activeToken?.patientId && (
                <Link className="text-sm font-semibold text-emerald-800" href={`/admin/pharmacy/dispensing/history/${encodeURIComponent(activeToken.patientId)}`}>Medicine supply history</Link>
              )}
              {activeToken?.patientId && (
                <Link
                  href={`/admin/billing/new?patientId=${encodeURIComponent(activeToken.patientId)}`}
                  className="col-span-1 inline-flex h-9 items-center justify-center rounded-lg border border-[#d5e2dd] bg-[#f8faf9] text-[12.5px] font-medium text-[#046c4b] hover:bg-[#edf6f2] sm:col-span-2"
                >
                  Generate Bill for Patient
                </Link>
              )}
            </div>
          </div>

          {/* Current Patient Panel */}
          <div className="flex-1 rounded-[14px] border border-[#b9d9cc] bg-white">
            {activeToken && currentPatientData ? (
              <div className="flex h-full flex-col">
                {/* Top Token + Live Timer Header */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#d5e8e0] bg-[#edf6f2] px-5 py-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex min-w-[82px] flex-col items-center justify-center rounded-xl border-2 border-[#046c4b] bg-white px-3 py-2 text-center shadow-xs">
                      <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#046c4b]">
                        Token
                      </span>
                      <span className="font-mono text-[30px] font-bold leading-none text-[#046c4b] tabular-nums">
                        {formatTokenNumber(activeToken.tokenNumber)}
                      </span>
                    </div>
                    <div>
                      <StatusBadge status={activeToken.status} />
                      <p className="mt-1 text-[12px] font-medium text-[#35554a]">
                        {activeToken.status === "Called"
                          ? "Called — waiting to enter consultation room"
                          : "Active consultation in progress"}
                      </p>
                      {(activeToken.recallCount ?? 0) > 0 && (
                        <p className="text-[11px] text-[#1d4ed8]">
                          Recalled {activeToken.recallCount} time
                          {activeToken.recallCount === 1 ? "" : "s"}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Persistent HH:MM:SS Timer */}
                  <div className="rounded-xl border border-[#b9d9cc] bg-white px-4 py-2 text-right">
                    <span className="flex items-center justify-end gap-1 text-[10px] font-bold uppercase tracking-wider text-[#526063]">
                      <Timer className="size-3 text-[#046c4b]" aria-hidden="true" />
                      Consultation Timer
                    </span>
                    <span className="mt-0.5 block font-mono text-[24px] font-bold leading-none tracking-[0.04em] text-[#162123] tabular-nums">
                      {activeToken.status === "In Consultation"
                        ? formatElapsedHHMMSS(consultationElapsedSeconds)
                        : "00:00:00"}
                    </span>
                  </div>
                </div>

                {/* Patient Details Body */}
                <div className="flex-1 space-y-4 p-5">
                  <div className="flex items-start gap-3.5">
                    <PatientAvatar name={activeToken.patientName} size="lg" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#162123]">
                          {activeToken.patientName}
                        </h2>
                        {isHighPriority(activeToken.priority) && (
                          <span className="rounded-full border border-[#fde68a] bg-[#fff8eb] px-2 py-0.5 text-[11px] font-semibold text-[#b45309]">
                            Priority
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 font-mono text-[12px] text-[#526063]">
                        {activeToken.patientId}
                        {activeToken.appointmentId
                          ? ` · ${activeToken.appointmentId}`
                          : ""}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2 text-[12px] text-[#2c383b]">
                        {currentPatientData.patient && (
                          <>
                            <span className="rounded-md bg-[#f3f6f5] px-2 py-0.5 font-medium">
                              {formatPatientAge(
                                currentPatientData.patient.age,
                                currentPatientData.patient.ageUnit,
                                currentPatientData.patient.ageIsApprox,
                              )}{" "}
                              · {currentPatientData.patient.gender}
                            </span>
                            <span className="rounded-md bg-[#f3f6f5] px-2 py-0.5 font-mono font-semibold text-[#b42318]">
                              {currentPatientData.patient.bloodGroup}
                            </span>
                          </>
                        )}
                        <span className="rounded-md bg-[#eff6ff] px-2 py-0.5 font-medium text-[#1d4ed8]">
                          {activeToken.visitType ?? "New Consultation"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Allergy & Medical Alert Badges */}
                  {(hasKnownAllergy(currentPatientData.patient?.allergies) ||
                    Boolean(currentPatientData.patient?.specialAlerts)) && (
                    <div className="space-y-2">
                      {hasKnownAllergy(currentPatientData.patient?.allergies) && (
                        <div className="flex items-start gap-2 rounded-lg border border-[#fecdca] bg-[#fef2f2] px-3 py-2 text-[12.5px] text-[#b42318]">
                          <AlertTriangle
                            className="mt-0.5 size-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            <strong>Allergy Alert:</strong>{" "}
                            {currentPatientData.patient?.allergies}
                          </span>
                        </div>
                      )}
                      {currentPatientData.patient?.specialAlerts && (
                        <div className="flex items-start gap-2 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-[12.5px] text-[#92400e]">
                          <ShieldAlert
                            className="mt-0.5 size-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            <strong>Medical Alert:</strong>{" "}
                            {currentPatientData.patient.specialAlerts}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Chief Complaint */}
                  <div className="rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#647175]">
                      Chief Complaint / Reason
                    </p>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-[#162123]">
                      {currentPatientData.appointment?.reason ||
                        currentPatientData.latestCase?.chiefComplaint ||
                        activeToken.remarks ||
                        "No chief complaint recorded yet."}
                    </p>
                  </div>

                  {/* Visit Stats Row */}
                  <dl className="grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-xl border border-[#eef1f3] bg-[#fafbfb] p-3">
                      <dt className="text-[11px] text-[#6d7a7d]">Last Visit</dt>
                      <dd className="mt-1 text-[12.5px] font-semibold text-[#162123] tabular-nums">
                        {currentPatientData.patient?.lastVisit
                          ? formatDate(currentPatientData.patient.lastVisit)
                          : "First Visit"}
                      </dd>
                    </div>
                    <div className="rounded-xl border border-[#eef1f3] bg-[#fafbfb] p-3">
                      <dt className="text-[11px] text-[#6d7a7d]">Previous Visits</dt>
                      <dd className="mt-1 font-mono text-[15px] font-semibold text-[#046c4b] tabular-nums">
                        {currentPatientData.previousVisitCount}
                      </dd>
                    </div>
                    <div className="rounded-xl border border-[#eef1f3] bg-[#fafbfb] p-3">
                      <dt className="text-[11px] text-[#6d7a7d]">Checked In</dt>
                      <dd className="mt-1 font-mono text-[12.5px] font-semibold text-[#162123] tabular-nums">
                        {formatTime(activeToken.checkedInAt)}
                      </dd>
                    </div>
                  </dl>

                  {/* Contextual Prompt for Called state */}
                  {activeToken.status === "Called" && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-4 py-3 text-[12.5px] text-[#1e40af]">
                      <span>
                        Patient has been called. Start consultation when they enter the
                        cabin to begin the timer.
                      </span>
                      <Button
                        size="sm"
                        icon={Play}
                        onClick={() => handleStartConsultation(activeToken)}
                      >
                        Start Consultation
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex h-full min-h-[380px] flex-col items-center justify-center p-8 text-center">
                <span className="grid size-14 place-items-center rounded-2xl bg-[#edf6f2] text-[#046c4b]">
                  <Stethoscope className="size-6" aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-[18px] font-semibold text-[#162123]">
                  Ready for the Next Patient
                </h2>
                <p className="mt-1 max-w-sm text-[13px] text-[#647175]">
                  {onBreak
                    ? "You are currently on break. Resume availability when ready to call waiting patients."
                    : nextWaitingToken
                      ? `Token ${formatTokenNumber(
                          nextWaitingToken.tokenNumber,
                        )} (${nextWaitingToken.patientName}) is next in line according to priority and queue order.`
                      : "The waiting queue is currently clear."}
                </p>
                {!onBreak && nextWaitingToken && (
                  <Button
                    icon={PhoneCall}
                    onClick={handleCallNext}
                    className="mt-5"
                  >
                    Call Next Patient ({formatTokenNumber(nextWaitingToken.tokenNumber)})
                  </Button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* RIGHT: QUICK ACTIONS + EXPANDABLE MEDICAL HISTORY */}
        <section
          aria-label="Patient history and quick actions"
          className="flex flex-col gap-4 xl:col-span-4"
        >
          {/* Patient Quick Actions */}
          <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
            <h2 className="text-[13.5px] font-semibold text-[#162123]">
              Patient Quick Actions
            </h2>
            {activeToken ? (
              <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {quickActions.map((act) => {
                  const Icon = act.icon;
                  return (
                    <Link
                      key={act.label}
                      href={act.href}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#e5e9ec] bg-[#fafbfb] px-3 py-2 text-[12px] font-medium text-[#2c383b] transition-colors hover:border-[#b9d4c9] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                    >
                      <Icon className="size-3.5 shrink-0 text-[#046c4b]" aria-hidden="true" />
                      <span className="truncate">{act.label}</span>
                    </Link>
                  );
                })}
                <button
                  type="button"
                  onClick={() =>
                    openBookAppointment({ initialPatientId: activeToken.patientId })
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#e5e9ec] bg-[#fafbfb] px-3 py-2 text-left text-[12px] font-medium text-[#2c383b] transition-colors hover:border-[#b9d4c9] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                >
                  <CalendarPlus
                    className="size-3.5 shrink-0 text-[#046c4b]"
                    aria-hidden="true"
                  />
                  <span className="truncate">Schedule Follow-up</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openQuickBilling({
                      initialPatientId: activeToken.patientId,
                      initialAppointmentId: activeToken.appointmentId,
                    })
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#cde3d9] bg-[#edf6f2] px-3 py-2 text-left text-[12px] font-semibold text-[#046c4b] transition-colors hover:bg-[#e1f1ea]"
                >
                  <Receipt className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Generate Bill</span>
                </button>
              </div>
            ) : (
              <p className="mt-2 text-[12.5px] text-[#6d7a7d]">
                Call a patient to unlock direct shortcuts for their profile, vitals,
                notes, follow-ups, and billing.
              </p>
            )}
          </div>

          {/* Expandable Previous Medical History */}
          <div className="flex-1 rounded-[14px] border border-[#e5e9ec] bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-[13.5px] font-semibold text-[#162123]">
                Previous Medical History
              </h2>
              {activeToken && (
                <Link
                  href={`${patientBaseHref}?tab=timeline`}
                  className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#046c4b] hover:underline"
                >
                  <span>Timeline</span>
                  <ExternalLink className="size-3" aria-hidden="true" />
                </Link>
              )}
            </div>

            {!activeToken || !currentPatientData ? (
              <EmptyState
                icon={History}
                title="No patient selected"
                description="History cards display strictly isolated records for the active patient."
                className="border-dashed py-8"
              />
            ) : (
              <div className="space-y-2">
                {/* Last Consultation Summary */}
                <HistoryCard
                  icon={FileText}
                  title="Last Consultation Summary"
                  open={expandedSections.summary}
                  onToggle={() => toggleSection("summary")}
                >
                  {currentPatientData.latestCase ? (
                    <div className="space-y-1 text-[12px] text-[#475458]">
                      <p className="font-semibold text-[#162123]">
                        {formatDate(currentPatientData.latestCase.date)} ·{" "}
                        {currentPatientData.latestCase.diagnosis}
                      </p>
                      <p>{currentPatientData.latestCase.chiefComplaint}</p>
                    </div>
                  ) : (
                    <p className="text-[12px] text-[#7a878a]">
                      No previous case papers recorded for this patient.
                    </p>
                  )}
                </HistoryCard>

                {/* Previous Prescriptions */}
                <HistoryCard
                  icon={Pill}
                  title={`Previous Prescriptions (${currentPatientData.prescriptions.length})`}
                  open={expandedSections.prescriptions}
                  onToggle={() => toggleSection("prescriptions")}
                >
                  {currentPatientData.prescriptions.length > 0 ? (
                    <ul className="space-y-1.5 text-[12px]">
                      {currentPatientData.prescriptions.slice(0, 3).map((rx) => (
                        <li
                          key={rx.id}
                          className="rounded-lg bg-[#fafbfb] px-2.5 py-1.5 text-[#2c383b] transition hover:bg-[#edf6f2]"
                        >
                          <Link
                            href={`/admin/prescriptions/${encodeURIComponent(rx.id)}`}
                            className="block"
                          >
                            <span className="font-semibold text-[#046c4b]">
                              {formatDate(rx.date)}
                            </span>{" "}
                            ·{" "}
                            {rx.items.map((m) => m.medicineName).join(", ") ||
                              rx.instructions ||
                              rx.id}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[12px] text-[#7a878a]">
                      No previous prescriptions found.
                    </p>
                  )}
                </HistoryCard>

                {/* Known Allergies */}
                <HistoryCard
                  icon={AlertTriangle}
                  title="Known Allergies"
                  open={expandedSections.allergies}
                  onToggle={() => toggleSection("allergies")}
                >
                  <p
                    className={`text-[12px] font-medium ${
                      hasKnownAllergy(currentPatientData.patient?.allergies)
                        ? "text-[#b42318]"
                        : "text-[#475458]"
                    }`}
                  >
                    {currentPatientData.patient?.allergies || "None known"}
                  </p>
                </HistoryCard>

                {/* Existing Medical Conditions */}
                <HistoryCard
                  icon={Activity}
                  title="Existing Medical Conditions"
                  open={expandedSections.conditions}
                  onToggle={() => toggleSection("conditions")}
                >
                  {currentPatientData.patient?.conditions?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {currentPatientData.patient.conditions.map((c) => (
                        <span
                          key={c}
                          className="rounded-md border border-[#e5e9ec] bg-[#fafbfb] px-2 py-0.5 text-[11.5px] font-medium text-[#2c383b]"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[12px] text-[#7a878a]">
                      No chronic conditions documented.
                    </p>
                  )}
                </HistoryCard>

                {/* Latest Vitals */}
                <HistoryCard
                  icon={HeartPulse}
                  title="Latest Vitals"
                  open={expandedSections.vitals}
                  onToggle={() => toggleSection("vitals")}
                >
                  {currentPatientData.latestVitals ? (
                    <div className="grid grid-cols-2 gap-1.5 text-[11.5px] text-[#2c383b] tabular-nums">
                      <span>
                        BP:{" "}
                        <strong>
                          {currentPatientData.latestVitals.bpSystolic ?? "—"}/
                          {currentPatientData.latestVitals.bpDiastolic ?? "—"}
                        </strong>
                      </span>
                      <span>
                        Pulse:{" "}
                        <strong>
                          {currentPatientData.latestVitals.pulse ?? "—"} bpm
                        </strong>
                      </span>
                      <span>
                        Temp:{" "}
                        <strong>
                          {currentPatientData.latestVitals.temperatureF ?? "—"} °F
                        </strong>
                      </span>
                      <span>
                        SpO₂:{" "}
                        <strong>
                          {currentPatientData.latestVitals.spo2 ?? "—"}%
                        </strong>
                      </span>
                    </div>
                  ) : (
                    <p className="text-[12px] text-[#7a878a]">
                      No vitals recorded yet.
                    </p>
                  )}
                </HistoryCard>

                {/* Recent Investigation Reports */}
                <HistoryCard
                  icon={FlaskConical}
                  title={`Recent Investigation Reports (${currentPatientData.labReports.length})`}
                  open={expandedSections.labs}
                  onToggle={() => toggleSection("labs")}
                >
                  {currentPatientData.labReports.length > 0 ? (
                    <ul className="space-y-1 text-[12px] text-[#2c383b]">
                      {currentPatientData.labReports.slice(0, 3).map((doc) => (
                        <li key={doc.id} className="truncate">
                          <span className="font-medium text-[#162123]">
                            {doc.name}
                          </span>{" "}
                          <span className="text-[#7a878a]">
                            · {formatDate(doc.date)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[12px] text-[#7a878a]">
                      No lab reports uploaded for this patient.
                    </p>
                  )}
                </HistoryCard>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Skip Patient Confirmation */}
      <ConfirmDialog
        open={Boolean(skipTarget)}
        title={
          skipTarget
            ? `Skip Token ${formatTokenNumber(skipTarget.tokenNumber)}?`
            : "Skip Patient"
        }
        description={
          skipTarget
            ? `${skipTarget.patientName} will be moved to the Skipped tab. You can recall them later without issuing a new token.`
            : ""
        }
        confirmLabel="Skip Patient"
        tone="danger"
        onCancel={() => {
          setSkipTarget(null);
          setSkipReason("");
        }}
        onConfirm={handleConfirmSkip}
      />

      {/* Complete Consultation Modal */}
      {completeOpen && activeToken && (
        <CompleteConsultationModal
          open={completeOpen}
          token={activeToken}
          elapsedSeconds={consultationElapsedSeconds}
          todayISO={todayISO}
          hasWaitingNext={Boolean(nextWaitingToken)}
          onBreak={onBreak}
          onClose={() => setCompleteOpen(false)}
          onConfirm={handleCompleteConfirm}
        />
      )}

      {/* Take Break Modal */}
      <Modal
        open={breakModalOpen}
        onClose={() => setBreakModalOpen(false)}
        title="Take Break"
        description="Automatic calling will pause until you resume availability. The waiting queue remains intact."
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setBreakModalOpen(false)}
            >
              Cancel
            </Button>
            <Button size="sm" icon={Coffee} onClick={handleConfirmBreak}>
              Start Break
            </Button>
          </>
        }
      >
        <FormField label="Break Reason (optional)" htmlFor="break-reason">
          <Textarea
            id="break-reason"
            rows={2}
            value={breakReason}
            onChange={(e) => setBreakReason(e.target.value)}
            placeholder="e.g., Tea break, emergency phone call..."
          />
        </FormField>
      </Modal>
    </div>
  );
}

function HistoryCard({
  icon: Icon,
  title,
  open,
  onToggle,
  children,
}: {
  icon: typeof FileText;
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-[#e5e9ec]">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-2 bg-[#fafbfb] px-3 py-2.5 text-left text-[12.5px] font-semibold text-[#162123] hover:bg-[#f2f6f4]"
      >
        <span className="flex min-w-0 items-center gap-2">
          <Icon className="size-3.5 shrink-0 text-[#046c4b]" aria-hidden="true" />
          <span className="truncate">{title}</span>
        </span>
        {open ? (
          <ChevronDown className="size-3.5 shrink-0 text-[#647175]" aria-hidden="true" />
        ) : (
          <ChevronRight className="size-3.5 shrink-0 text-[#647175]" aria-hidden="true" />
        )}
      </button>
      {open && <div className="border-t border-[#eef1f3] bg-white p-3">{children}</div>}
    </div>
  );
}
