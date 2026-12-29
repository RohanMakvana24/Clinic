"use client";

import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  PauseCircle,
  PlayCircle,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  ConfirmDialog,
  DatePicker,
  EmptyState,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  Skeleton,
  Tabs,
  Textarea,
} from "@/components/admin/ui";
import {
  getMonthGridDates,
  isoToUtcDate,
} from "@/lib/admin-calendar";
import {
  DOCTOR_AVAILABILITY_OPTIONS,
  type DoctorAvailabilityId,
} from "@/lib/admin-demo-data";
import { formatDate, formatTime } from "@/lib/admin-format";
import {
  BLOCK_CATEGORIES,
  BUFFER_TIME_OPTIONS,
  createDefaultAvailabilityConfig,
  findScheduleConflicts,
  generateDailySchedulePreview,
  getAvailabilityConfigServerSnapshot,
  getHolidayMatchesForDate,
  getKolkataTodayInfo,
  hhmmToMinutes,
  minutesToHHMM,
  readAvailabilityConfig,
  SLOT_DURATION_OPTIONS,
  subscribeAvailabilityConfig,
  updateTemporaryAvailability,
  validateDaySessions,
  validateWeeklySchedule,
  writeAvailabilityConfig,
  type BlockCategory,
  type BlockedTimeSlot,
  type ClinicAvailabilityConfig,
  type HolidayRecord,
  type PreviewSlotState,
  type RecurrenceKind,
  type ScheduleConflict,
} from "@/lib/clinic-availability";
import { timeLabel } from "@/lib/clinic-schedule";

type SectionTab = "weekly" | "slots" | "holidays" | "blocked" | "preview";

const PREVIEW_BADGE_CLASS: Record<PreviewSlotState, string> = {
  available: "border-[#6ee7b7] bg-[#ecfdf5] text-[#065f46]",
  booked: "border-[#93c5fd] bg-[#eff6ff] text-[#1e40af]",
  pending: "border-[#fcd34d] bg-[#fffbeb] text-[#92400e]",
  blocked: "border-[#d1d5db] bg-[#f3f4f6] text-[#374151]",
  holiday: "border-[#fca5a5] bg-[#fef2f2] text-[#991b1b]",
  past: "border-[#e5e9ec] bg-[#f8f9fa] text-[#98a3a6]",
};

function cloneConfig(cfg: ClinicAvailabilityConfig): ClinicAvailabilityConfig {
  return JSON.parse(JSON.stringify(cfg)) as ClinicAvailabilityConfig;
}

export function AvailabilitySettingsClient() {
  const { state } = useClinicStore();
  const { openRescheduleAppointment, notify } = useAdminActions();

  const persisted = useSyncExternalStore(
    subscribeAvailabilityConfig,
    readAvailabilityConfig,
    getAvailabilityConfigServerSnapshot,
  );

  const [draft, setDraft] = useState<ClinicAvailabilityConfig>(() =>
    cloneConfig(persisted),
  );
  const [isDirty, setIsDirty] = useState(false);
  const [activeTab, setActiveTab] = useState<SectionTab>("weekly");
  const kolkataToday = useMemo(() => getKolkataTodayInfo(), []);
  const [previewDate, setPreviewDate] = useState(kolkataToday.dateISO);

  // Holiday management state
  const [holidayView, setHolidayView] = useState<"list" | "calendar">("list");
  const [holidayCalAnchor, setHolidayCalAnchor] = useState(kolkataToday.dateISO);
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [editingHolidayId, setEditingHolidayId] = useState<string | null>(null);
  const [holTitle, setHolTitle] = useState("");
  const [holStartDate, setHolStartDate] = useState(kolkataToday.dateISO);
  const [holEndDate, setHolEndDate] = useState(kolkataToday.dateISO);
  const [holFullDay, setHolFullDay] = useState(true);
  const [holStartTime, setHolStartTime] = useState("10:00");
  const [holEndTime, setHolEndTime] = useState("13:00");
  const [holReason, setHolReason] = useState("");
  const [holNotice, setHolNotice] = useState("");
  const [holError, setHolError] = useState("");

  // Block time slot state
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [blkTitle, setBlkTitle] = useState("");
  const [blkCategory, setBlkCategory] = useState<BlockCategory>("Personal work");
  const [blkDate, setBlkDate] = useState(kolkataToday.dateISO);
  const [blkStart, setBlkStart] = useState("11:00");
  const [blkEnd, setBlkEnd] = useState("12:00");
  const [blkRecurring, setBlkRecurring] = useState<RecurrenceKind>("none");
  const [blkReason, setBlkReason] = useState("");
  const [blkError, setBlkError] = useState("");

  // Copy timings modal
  const [copyFromDayIdx, setCopyFromDayIdx] = useState<number | null>(null);
  const [copyTargetDays, setCopyTargetDays] = useState<number[]>([]);

  // Conflict review & confirmations
  const [conflicts, setConflicts] = useState<ScheduleConflict[] | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  // Sync draft when persisted changes externally AND we have no unsaved edits
  const applyDraftMutation = (
    updater: (prev: ClinicAvailabilityConfig) => ClinicAvailabilityConfig,
  ) => {
    setDraft((prev) => updater(prev));
    setIsDirty(true);
  };

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const appointments = useMemo(() => state?.appointments ?? [], [state]);

  const todayPreview = useMemo(
    () =>
      generateDailySchedulePreview(
        kolkataToday.dateISO,
        appointments,
        isDirty ? draft : persisted,
        kolkataToday,
      ),
    [appointments, draft, isDirty, kolkataToday, persisted],
  );

  const selectedPreview = useMemo(
    () =>
      generateDailySchedulePreview(
        previewDate,
        appointments,
        draft,
        kolkataToday,
      ),
    [previewDate, appointments, draft, kolkataToday],
  );

  const upcomingHolidays = useMemo(
    () =>
      [...draft.holidays]
        .filter((h) => h.endDate >= kolkataToday.dateISO)
        .sort((a, b) => a.startDate.localeCompare(b.startDate)),
    [draft.holidays, kolkataToday.dateISO],
  );

  const pastHolidays = useMemo(
    () =>
      [...draft.holidays]
        .filter((h) => h.endDate < kolkataToday.dateISO)
        .sort((a, b) => b.startDate.localeCompare(a.startDate)),
    [draft.holidays, kolkataToday.dateISO],
  );

  // Temporary availability updates apply immediately (separate from permanent schedule!)
  const handleTempUpdate = (
    patch: Partial<ClinicAvailabilityConfig["temporary"]>,
    toastMsg: string,
  ) => {
    const updated = updateTemporaryAvailability(patch);
    setDraft((prev) => ({ ...prev, temporary: updated.temporary }));
    notify(toastMsg);
  };

  const commitSave = (cfgToSave: ClinicAvailabilityConfig, keepNotice?: string) => {
    writeAvailabilityConfig(cfgToSave);
    setDraft(cloneConfig(cfgToSave));
    setIsDirty(false);
    setConflicts(null);
    notify(
      keepNotice ??
        "Availability schedule saved and synced across clinic tabs.",
    );
  };

  const handleSaveChanges = () => {
    const weeklyErr = validateWeeklySchedule(draft.weekly);
    if (weeklyErr) {
      setActiveTab("weekly");
      notify(weeklyErr, "error");
      return;
    }
    const found = findScheduleConflicts(draft, appointments, kolkataToday.dateISO);
    if (found.length > 0) {
      setConflicts(found);
      return;
    }
    commitSave(draft);
  };

  const handleCancelChanges = () => {
    if (isDirty) setConfirmDiscard(true);
  };

  const handleOpenAddHoliday = () => {
    setEditingHolidayId(null);
    setHolTitle("");
    setHolStartDate(kolkataToday.dateISO);
    setHolEndDate(kolkataToday.dateISO);
    setHolFullDay(true);
    setHolStartTime("10:00");
    setHolEndTime("13:00");
    setHolReason("");
    setHolNotice("");
    setHolError("");
    setHolidayModalOpen(true);
  };

  const handleOpenEditHoliday = (h: HolidayRecord) => {
    setEditingHolidayId(h.id);
    setHolTitle(h.title);
    setHolStartDate(h.startDate);
    setHolEndDate(h.endDate);
    setHolFullDay(h.isFullDay);
    setHolStartTime(h.startTime ?? "10:00");
    setHolEndTime(h.endTime ?? "13:00");
    setHolReason(h.internalReason ?? "");
    setHolNotice(h.publicNotice ?? "");
    setHolError("");
    setHolidayModalOpen(true);
  };

  const handleSaveHoliday = () => {
    if (!holTitle.trim()) {
      setHolError("Enter a holiday or leave title.");
      return;
    }
    if (!holStartDate || !holEndDate || holEndDate < holStartDate) {
      setHolError("End date must be on or after start date.");
      return;
    }
    if (!holFullDay && hhmmToMinutes(holStartTime) >= hhmmToMinutes(holEndTime)) {
      setHolError("Partial-day leave end time must be after start time.");
      return;
    }

    const record: HolidayRecord = {
      id: editingHolidayId ?? `HOL-${Date.now()}`,
      title: holTitle.trim(),
      startDate: holStartDate,
      endDate: holEndDate,
      isFullDay: holFullDay,
      startTime: holFullDay ? undefined : holStartTime,
      endTime: holFullDay ? undefined : holEndTime,
      internalReason: holReason.trim() || undefined,
      publicNotice: holNotice.trim() || undefined,
    };

    applyDraftMutation((prev) => ({
      ...prev,
      holidays: editingHolidayId
        ? prev.holidays.map((h) => (h.id === editingHolidayId ? record : h))
        : [...prev.holidays, record],
    }));
    setHolidayModalOpen(false);
    notify(
      editingHolidayId
        ? `Updated "${record.title}" (click Save Changes to apply)`
        : `Added "${record.title}" (click Save Changes to apply)`,
      "info",
    );
  };

  const handleSaveBlock = () => {
    if (!blkTitle.trim()) {
      setBlkError("Enter a title for this blocked time slot.");
      return;
    }
    const startMin = hhmmToMinutes(blkStart);
    const endMin = hhmmToMinutes(blkEnd);
    if (!blkDate || endMin <= startMin) {
      setBlkError("End time must be after start time.");
      return;
    }
    const block: BlockedTimeSlot = {
      id: `BLK-${Date.now()}`,
      title: blkTitle.trim(),
      category: blkCategory,
      date: blkDate,
      start: startMin,
      end: endMin,
      recurring: blkRecurring,
      reason: blkReason.trim() || undefined,
    };
    applyDraftMutation((prev) => ({
      ...prev,
      blockedSlots: [...prev.blockedSlots, block],
    }));
    setBlockModalOpen(false);
    setBlkTitle("");
    setBlkReason("");
    setBlkError("");
    notify(`Blocked "${block.title}" (click Save Changes to apply)`, "info");
  };

  const handleConfirmCopyTimings = () => {
    if (copyFromDayIdx === null || copyTargetDays.length === 0) {
      setCopyFromDayIdx(null);
      return;
    }
    const source = draft.weekly[copyFromDayIdx];
    applyDraftMutation((prev) => ({
      ...prev,
      weekly: prev.weekly.map((day) =>
        copyTargetDays.includes(day.dayIndex)
          ? {
              ...day,
              enabled: source.enabled,
              sessions: source.sessions.map((s, idx) => ({
                ...s,
                id: `d${day.dayIndex}-s${idx}-${Date.now()}`,
              })),
            }
          : day,
      ),
    }));
    notify(`Copied ${source.dayName}'s timings to ${copyTargetDays.length} day(s)`, "info");
    setCopyFromDayIdx(null);
    setCopyTargetDays([]);
  };

  const currentDoctorStatus =
    DOCTOR_AVAILABILITY_OPTIONS.find(
      (opt) => opt.id === persisted.temporary.status,
    ) ?? DOCTOR_AVAILABILITY_OPTIONS[0];

  if (!state) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-20 rounded-xl" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  const holidayCal = getMonthGridDates(holidayCalAnchor);

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={["System", "Settings", "Availability"]}
        icon={CalendarClock}
        title="Doctor Availability & Time Slots"
        description="Configure weekly clinic hours, slot durations, holidays, blocked times, and temporary availability."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isDirty && (
              <span className="rounded-md border border-[#fcd34d] bg-[#fffbeb] px-2.5 py-1 text-[11.5px] font-semibold text-[#92400e]">
                Unsaved Changes
              </span>
            )}
            <Button
              variant="outline"
              size="sm"
              icon={RotateCcw}
              onClick={() => setConfirmReset(true)}
            >
              Reset Default
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={Undo2}
              disabled={!isDirty}
              onClick={handleCancelChanges}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              icon={Save}
              disabled={!isDirty}
              onClick={handleSaveChanges}
            >
              Save Changes
            </Button>
          </div>
        }
      />

      {/* 4 Overview Summary Cards */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          <p className="text-[12px] font-medium text-[#5c696d]">
            Current Doctor Status
          </p>
          <div className="mt-2 flex items-center gap-2">
            <span
              className="size-3 rounded-full"
              style={{ backgroundColor: currentDoctorStatus.dotColor }}
            />
            <span className="text-[19px] font-semibold text-[#162123]">
              {currentDoctorStatus.label}
            </span>
          </div>
          <p className="mt-1.5 text-[11.5px] text-[#6d7a7d]">
            {persisted.temporary.emergencyLeave
              ? "Emergency leave active"
              : persisted.temporary.onlineBookingPaused
                ? "Online booking paused"
                : persisted.temporary.closedTodayDate === kolkataToday.dateISO
                  ? "Closed for today"
                  : currentDoctorStatus.description}
          </p>
        </div>

        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          <p className="text-[12px] font-medium text-[#5c696d]">
            Today&apos;s Working Hours
          </p>
          <p className="mt-2 text-[14.5px] font-semibold leading-snug text-[#162123]">
            {todayPreview.hoursSummary}
          </p>
          <p className="mt-1 text-[11.5px] text-[#6d7a7d]">
            Asia/Kolkata (IST · 12-hour)
          </p>
        </div>

        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          <p className="text-[12px] font-medium text-[#5c696d]">
            Available Slots Today
          </p>
          <p className="mt-2 text-[24px] font-semibold leading-none text-[#046c4b] tabular-nums">
            {todayPreview.counts.available}{" "}
            <span className="text-[13px] font-normal text-[#6d7a7d]">
              / {todayPreview.counts.total}
            </span>
          </p>
          <p className="mt-1.5 text-[11.5px] text-[#526063]">
            Next slot:{" "}
            <strong className="font-mono text-[#046c4b]">
              {todayPreview.nextAvailableSlot
                ? todayPreview.nextAvailableSlot.label
                : "None today"}
            </strong>
          </p>
        </div>

        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          <p className="text-[12px] font-medium text-[#5c696d]">
            Upcoming Holidays
          </p>
          <p className="mt-2 text-[24px] font-semibold leading-none text-[#162123] tabular-nums">
            {upcomingHolidays.length}
          </p>
          <p className="mt-1.5 truncate text-[11.5px] text-[#6d7a7d]">
            {upcomingHolidays[0]
              ? `${upcomingHolidays[0].title} (${formatDate(upcomingHolidays[0].startDate)})`
              : "No upcoming holidays"}
          </p>
        </div>
      </section>

      {/* Temporary Doctor Availability Controls (Instant, separate from permanent weekly schedule) */}
      <section className="space-y-3 rounded-[14px] border border-[#e5e9ec] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-[14.5px] font-semibold text-[#162123]">
              <ShieldAlert className="size-4 text-[#046c4b]" aria-hidden="true" />
              <span>Temporary Availability Controls</span>
            </h2>
            <p className="text-[12px] text-[#5c696d]">
              Applies immediately without changing your permanent weekly schedule.
              Synced with the topbar status menu and public booking page.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {DOCTOR_AVAILABILITY_OPTIONS.map((opt) => {
              const active = persisted.temporary.status === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    handleTempUpdate(
                      { status: opt.id as DoctorAvailabilityId },
                      `Doctor status changed to ${opt.label}`,
                    )
                  }
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors ${
                    active
                      ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                      : "border-[#dce3e1] bg-white text-[#475458] hover:bg-[#f6f8fa]"
                  }`}
                >
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: opt.dotColor }}
                  />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[#eef1f3] pt-3">
          <Button
            size="sm"
            variant={persisted.temporary.onlineBookingPaused ? "primary" : "outline"}
            icon={persisted.temporary.onlineBookingPaused ? PlayCircle : PauseCircle}
            onClick={() =>
              handleTempUpdate(
                { onlineBookingPaused: !persisted.temporary.onlineBookingPaused },
                persisted.temporary.onlineBookingPaused
                  ? "Resumed online appointment booking"
                  : "Paused online appointment booking",
              )
            }
          >
            {persisted.temporary.onlineBookingPaused
              ? "Resume Online Booking"
              : "Pause Online Booking"}
          </Button>

          <Button
            size="sm"
            variant={
              persisted.temporary.closedTodayDate === kolkataToday.dateISO
                ? "primary"
                : "outline"
            }
            icon={CalendarOff}
            onClick={() => {
              const isClosed =
                persisted.temporary.closedTodayDate === kolkataToday.dateISO;
              handleTempUpdate(
                { closedTodayDate: isClosed ? null : kolkataToday.dateISO },
                isClosed
                  ? "Clinic reopened for today"
                  : "Clinic marked closed for today",
              );
            }}
          >
            {persisted.temporary.closedTodayDate === kolkataToday.dateISO
              ? "Reopen Clinic Today"
              : "Close Clinic for Today"}
          </Button>

          <Button
            size="sm"
            variant={persisted.temporary.emergencyLeave ? "danger" : "outline"}
            icon={AlertTriangle}
            onClick={() =>
              handleTempUpdate(
                { emergencyLeave: !persisted.temporary.emergencyLeave },
                persisted.temporary.emergencyLeave
                  ? "Emergency leave ended"
                  : "Emergency leave activated",
              )
            }
          >
            {persisted.temporary.emergencyLeave
              ? "End Emergency Leave"
              : "Emergency Leave"}
          </Button>

          <div className="ml-auto flex items-center gap-2">
            <label
              htmlFor="temp-unavailable-until"
              className="text-[12px] font-medium text-[#5c696d]"
            >
              Unavailable until:
            </label>
            <input
              id="temp-unavailable-until"
              type="time"
              value={persisted.temporary.unavailableUntil ?? ""}
              onChange={(e) =>
                handleTempUpdate(
                  { unavailableUntil: e.target.value || null },
                  e.target.value
                    ? `Marked unavailable until ${formatTime(e.target.value)} today`
                    : "Cleared unavailable-until timer",
                )
              }
              className="admin-input h-8 rounded-lg border border-[#cfd8d5] bg-white px-2 text-[12px]"
            />
          </div>
        </div>
      </section>

      {/* Main Section Tabs */}
      <section className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
        <div className="border-b border-[#eef1f3] px-4 pt-3 sm:px-5">
          <Tabs
            items={[
              { id: "weekly", label: "Weekly Schedule", icon: CalendarDays },
              { id: "slots", label: "Slot Settings", icon: SlidersHorizontal },
              {
                id: "holidays",
                label: "Holidays & Leave",
                icon: CalendarOff,
                count: upcomingHolidays.length,
              },
              {
                id: "blocked",
                label: "Blocked Slots",
                icon: Ban,
                count: draft.blockedSlots.length,
              },
              { id: "preview", label: "Live Preview", icon: Clock },
            ]}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as SectionTab)}
          />
        </div>

        <div className="p-4 sm:p-6">
          {/* 1. WEEKLY SCHEDULE */}
          {activeTab === "weekly" && (
            <div className="space-y-4">
              {draft.weekly.map((day) => {
                const dayErr = day.enabled
                  ? validateDaySessions(day.sessions)
                  : null;
                return (
                  <div
                    key={day.dayIndex}
                    className={`rounded-xl border p-4 transition-colors ${
                      dayErr
                        ? "border-[#fca5a5] bg-[#fef2f2]/40"
                        : day.enabled
                          ? "border-[#e5e9ec] bg-white"
                          : "border-[#eef1f3] bg-[#fafbfb]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={day.enabled}
                          onChange={(e) =>
                            applyDraftMutation((prev) => ({
                              ...prev,
                              weekly: prev.weekly.map((d) =>
                                d.dayIndex === day.dayIndex
                                  ? { ...d, enabled: e.target.checked }
                                  : d,
                              ),
                            }))
                          }
                          className="size-4 rounded border-[#cfd8d5] accent-[#046c4b]"
                        />
                        <span className="text-[14px] font-semibold text-[#162123]">
                          {day.dayName}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10.5px] font-semibold ${
                            day.enabled
                              ? "bg-[#edf6f2] text-[#046c4b]"
                              : "bg-[#f3f4f6] text-[#6b7280]"
                          }`}
                        >
                          {day.enabled ? "Open" : "Closed"}
                        </span>
                      </label>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Copy}
                          onClick={() => {
                            setCopyFromDayIdx(day.dayIndex);
                            setCopyTargetDays([]);
                          }}
                        >
                          Copy to Days
                        </Button>
                        {day.enabled && (
                          <Button
                            variant="outline"
                            size="sm"
                            icon={Plus}
                            onClick={() =>
                              applyDraftMutation((prev) => ({
                                ...prev,
                                weekly: prev.weekly.map((d) =>
                                  d.dayIndex === day.dayIndex
                                    ? {
                                        ...d,
                                        sessions: [
                                          ...d.sessions,
                                          {
                                            id: `d${d.dayIndex}-s${Date.now()}`,
                                            name: "Additional",
                                            start: 900, // 3:00 PM
                                            end: 990, // 4:30 PM
                                          },
                                        ],
                                      }
                                    : d,
                                ),
                              }))
                            }
                          >
                            Add Session
                          </Button>
                        )}
                      </div>
                    </div>

                    {day.enabled && (
                      <div className="mt-3 space-y-2.5">
                        {day.sessions.map((s) => (
                          <div
                            key={s.id}
                            className="grid grid-cols-1 gap-2.5 rounded-lg bg-[#fafbfb] p-2.5 sm:grid-cols-[160px_140px_140px_auto] sm:items-center"
                          >
                            <Input
                              aria-label={`${day.dayName} session name`}
                              value={s.name}
                              onChange={(e) =>
                                applyDraftMutation((prev) => ({
                                  ...prev,
                                  weekly: prev.weekly.map((d) =>
                                    d.dayIndex === day.dayIndex
                                      ? {
                                          ...d,
                                          sessions: d.sessions.map((item) =>
                                            item.id === s.id
                                              ? { ...item, name: e.target.value }
                                              : item,
                                          ),
                                        }
                                      : d,
                                  ),
                                }))
                              }
                              className="!h-9 !text-[12.5px]"
                            />
                            <input
                              type="time"
                              aria-label={`${s.name} start time`}
                              value={minutesToHHMM(s.start)}
                              onChange={(e) =>
                                applyDraftMutation((prev) => ({
                                  ...prev,
                                  weekly: prev.weekly.map((d) =>
                                    d.dayIndex === day.dayIndex
                                      ? {
                                          ...d,
                                          sessions: d.sessions.map((item) =>
                                            item.id === s.id
                                              ? {
                                                  ...item,
                                                  start: hhmmToMinutes(e.target.value),
                                                }
                                              : item,
                                          ),
                                        }
                                      : d,
                                  ),
                                }))
                              }
                              className="admin-input h-9 rounded-lg border border-[#cfd8d5] bg-white px-2.5 text-[12.5px]"
                            />
                            <input
                              type="time"
                              aria-label={`${s.name} end time`}
                              value={minutesToHHMM(s.end)}
                              onChange={(e) =>
                                applyDraftMutation((prev) => ({
                                  ...prev,
                                  weekly: prev.weekly.map((d) =>
                                    d.dayIndex === day.dayIndex
                                      ? {
                                          ...d,
                                          sessions: d.sessions.map((item) =>
                                            item.id === s.id
                                              ? {
                                                  ...item,
                                                  end: hhmmToMinutes(e.target.value),
                                                }
                                              : item,
                                          ),
                                        }
                                      : d,
                                  ),
                                }))
                              }
                              className="admin-input h-9 rounded-lg border border-[#cfd8d5] bg-white px-2.5 text-[12.5px]"
                            />
                            <div className="flex items-center justify-between gap-2 sm:justify-end">
                              <span className="text-[11.5px] text-[#647175] tabular-nums">
                                {timeLabel(s.start)} – {timeLabel(s.end)}
                              </span>
                              <button
                                type="button"
                                aria-label={`Remove ${s.name} session`}
                                onClick={() =>
                                  applyDraftMutation((prev) => ({
                                    ...prev,
                                    weekly: prev.weekly.map((d) =>
                                      d.dayIndex === day.dayIndex
                                        ? {
                                            ...d,
                                            sessions: d.sessions.filter(
                                              (item) => item.id !== s.id,
                                            ),
                                          }
                                        : d,
                                    ),
                                  }))
                                }
                                className="grid size-8 cursor-pointer place-items-center rounded-lg text-[#7a878a] hover:bg-[#fef2f2] hover:text-[#b42318]"
                              >
                                <Trash2 className="size-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {dayErr && (
                      <p
                        role="alert"
                        className="mt-2 text-[12px] font-medium text-[#b42318]"
                      >
                        {dayErr}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 2. SLOT SETTINGS */}
          {activeTab === "slots" && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Slot Duration (minutes)" htmlFor="set-duration">
                  <Select
                    id="set-duration"
                    value={String(draft.slotSettings.slotDurationMins)}
                    onChange={(e) =>
                      applyDraftMutation((prev) => ({
                        ...prev,
                        slotSettings: {
                          ...prev.slotSettings,
                          slotDurationMins: Number(e.target.value),
                        },
                      }))
                    }
                    options={SLOT_DURATION_OPTIONS.map((v) => ({
                      value: String(v),
                      label: `${v} minutes`,
                    }))}
                  />
                </FormField>

                <FormField label="Buffer Between Slots" htmlFor="set-buffer">
                  <Select
                    id="set-buffer"
                    value={String(draft.slotSettings.bufferMins)}
                    onChange={(e) =>
                      applyDraftMutation((prev) => ({
                        ...prev,
                        slotSettings: {
                          ...prev.slotSettings,
                          bufferMins: Number(e.target.value),
                        },
                      }))
                    }
                    options={BUFFER_TIME_OPTIONS.map((v) => ({
                      value: String(v),
                      label: v === 0 ? "No buffer" : `${v} minutes`,
                    }))}
                  />
                </FormField>

                <FormField
                  label="Max Appointments / Day"
                  htmlFor="set-max-day"
                >
                  <Input
                    id="set-max-day"
                    type="number"
                    min={1}
                    max={200}
                    value={draft.slotSettings.maxAppointmentsPerDay}
                    onChange={(e) =>
                      applyDraftMutation((prev) => ({
                        ...prev,
                        slotSettings: {
                          ...prev.slotSettings,
                          maxAppointmentsPerDay: Math.max(
                            1,
                            Number(e.target.value) || 1,
                          ),
                        },
                      }))
                    }
                  />
                </FormField>

                <FormField
                  label="Advance Booking Window (days)"
                  htmlFor="set-window"
                >
                  <Input
                    id="set-window"
                    type="number"
                    min={1}
                    max={90}
                    value={draft.slotSettings.advanceBookingDays}
                    onChange={(e) =>
                      applyDraftMutation((prev) => ({
                        ...prev,
                        slotSettings: {
                          ...prev.slotSettings,
                          advanceBookingDays: Math.max(
                            1,
                            Math.min(90, Number(e.target.value) || 14),
                          ),
                        },
                      }))
                    }
                  />
                </FormField>

                <FormField
                  label="Minimum Booking Notice (minutes)"
                  htmlFor="set-notice"
                >
                  <Input
                    id="set-notice"
                    type="number"
                    min={0}
                    max={1440}
                    value={draft.slotSettings.minBookingNoticeMins}
                    onChange={(e) =>
                      applyDraftMutation((prev) => ({
                        ...prev,
                        slotSettings: {
                          ...prev.slotSettings,
                          minBookingNoticeMins: Math.max(
                            0,
                            Number(e.target.value) || 0,
                          ),
                        },
                      }))
                    }
                  />
                </FormField>

                <div className="space-y-2.5 sm:col-span-2">
                  {[
                    {
                      key: "sameDayBookingEnabled" as const,
                      label: "Allow same-day bookings",
                      desc: "Patients can request or book open slots on today's date.",
                    },
                    {
                      key: "onlineBookingEnabled" as const,
                      label: "Allow online appointment booking",
                      desc: "Show active slot booking on the public /appointment page.",
                    },
                    {
                      key: "walkInBookingEnabled" as const,
                      label: "Allow walk-in appointments",
                      desc: "Front desk can register and queue walk-in visits.",
                    },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3"
                    >
                      <input
                        type="checkbox"
                        checked={draft.slotSettings[item.key]}
                        onChange={(e) =>
                          applyDraftMutation((prev) => ({
                            ...prev,
                            slotSettings: {
                              ...prev.slotSettings,
                              [item.key]: e.target.checked,
                            },
                          }))
                        }
                        className="mt-0.5 size-4 accent-[#046c4b]"
                      />
                      <span>
                        <span className="block text-[13px] font-semibold text-[#162123]">
                          {item.label}
                        </span>
                        <span className="block text-[12px] text-[#647175]">
                          {item.desc}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <aside className="rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-4">
                <h3 className="text-[13px] font-semibold text-[#162123]">
                  Generated Slots Sample ({formatDate(previewDate)})
                </h3>
                <p className="mt-0.5 text-[11.5px] text-[#647175]">
                  {draft.slotSettings.slotDurationMins} min slot ·{" "}
                  {draft.slotSettings.bufferMins} min buffer ·{" "}
                  {selectedPreview.counts.total} total slots
                </p>
                <div className="mt-3 grid max-h-[300px] grid-cols-3 gap-1.5 overflow-y-auto pr-1">
                  {selectedPreview.slots.slice(0, 36).map((s) => (
                    <span
                      key={s.time}
                      className={`rounded-md border px-1.5 py-1 text-center font-mono text-[11px] tabular-nums ${PREVIEW_BADGE_CLASS[s.state]}`}
                    >
                      {s.label}
                    </span>
                  ))}
                </div>
              </aside>
            </div>
          )}

          {/* 3. HOLIDAYS & LEAVE */}
          {activeTab === "holidays" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-[#e5e9ec] bg-[#f3f6f5] p-1">
                  {(["list", "calendar"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setHolidayView(mode)}
                      className={`h-8 cursor-pointer rounded-md px-3 text-[12px] font-medium capitalize ${
                        holidayView === mode
                          ? "bg-white text-[#046c4b] shadow-xs"
                          : "text-[#5c696d]"
                      }`}
                    >
                      {mode} View
                    </button>
                  ))}
                </div>
                <Button size="sm" icon={Plus} onClick={handleOpenAddHoliday}>
                  Add Holiday / Leave
                </Button>
              </div>

              {holidayView === "list" ? (
                <div className="space-y-5">
                  <div>
                    <h3 className="mb-2 text-[13px] font-semibold text-[#162123]">
                      Upcoming Holidays &amp; Leave ({upcomingHolidays.length})
                    </h3>
                    {upcomingHolidays.length === 0 ? (
                      <EmptyState
                        icon={CalendarOff}
                        title="No upcoming holidays"
                        description="Add clinic holidays or doctor leave dates here."
                      />
                    ) : (
                      <div className="divide-y divide-[#eef1f3] rounded-xl border border-[#e5e9ec]">
                        {upcomingHolidays.map((h) => (
                          <div
                            key={h.id}
                            className="flex flex-wrap items-center justify-between gap-3 p-3.5"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[#162123]">
                                {h.title}{" "}
                                <span
                                  className={`ml-1.5 rounded px-1.5 py-0.5 text-[10.5px] font-medium ${
                                    h.isFullDay
                                      ? "bg-[#fef2f2] text-[#991b1b]"
                                      : "bg-[#fffbeb] text-[#92400e]"
                                  }`}
                                >
                                  {h.isFullDay
                                    ? "Full Day"
                                    : `${formatTime(h.startTime ?? "10:00")} – ${formatTime(h.endTime ?? "13:00")}`}
                                </span>
                              </p>
                              <p className="text-[12px] text-[#5c696d] tabular-nums">
                                {formatDate(h.startDate)}
                                {h.endDate !== h.startDate
                                  ? ` → ${formatDate(h.endDate)}`
                                  : ""}
                                {h.internalReason ? ` · ${h.internalReason}` : ""}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                icon={Edit3}
                                onClick={() => handleOpenEditHoliday(h)}
                              >
                                Edit
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                icon={Trash2}
                                onClick={() =>
                                  applyDraftMutation((prev) => ({
                                    ...prev,
                                    holidays: prev.holidays.filter(
                                      (item) => item.id !== h.id,
                                    ),
                                  }))
                                }
                              >
                                Delete
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {pastHolidays.length > 0 && (
                    <div>
                      <h3 className="mb-2 text-[13px] font-semibold text-[#6d7a7d]">
                        Past Holidays &amp; Leave ({pastHolidays.length})
                      </h3>
                      <div className="divide-y divide-[#eef1f3] rounded-xl border border-[#eef1f3] bg-[#fafbfb]">
                        {pastHolidays.map((h) => (
                          <div
                            key={h.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-[12.5px] text-[#6d7a7d]"
                          >
                            <span>
                              <strong className="text-[#475458]">{h.title}</strong> ·{" "}
                              {formatDate(h.startDate)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                applyDraftMutation((prev) => ({
                                  ...prev,
                                  holidays: prev.holidays.filter(
                                    (item) => item.id !== h.id,
                                  ),
                                }))
                              }
                              className="cursor-pointer text-[11.5px] font-medium text-[#b42318] hover:underline"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[14px] font-semibold text-[#162123]">
                      {new Intl.DateTimeFormat("en-IN", {
                        timeZone: "Asia/Kolkata",
                        month: "long",
                        year: "numeric",
                      }).format(isoToUtcDate(holidayCalAnchor))}
                    </h3>
                    <div className="flex gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setHolidayCalAnchor(
                            new Date(
                              Date.UTC(holidayCal.year, holidayCal.monthIndex - 1, 1),
                            )
                              .toISOString()
                              .slice(0, 10),
                          )
                        }
                      >
                        Prev
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setHolidayCalAnchor(
                            new Date(
                              Date.UTC(holidayCal.year, holidayCal.monthIndex + 1, 1),
                            )
                              .toISOString()
                              .slice(0, 10),
                          )
                        }
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-7 overflow-hidden rounded-xl border border-[#e5e9ec]">
                    {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                      <div
                        key={d}
                        className="border-b border-r border-[#eef1f3] bg-[#fafbfb] py-2 text-center text-[11px] font-semibold text-[#647175] last:border-r-0"
                      >
                        {d}
                      </div>
                    ))}
                    {holidayCal.dates.map((iso, idx) => {
                      const dt = isoToUtcDate(iso);
                      const inMonth = dt.getUTCMonth() === holidayCal.monthIndex;
                      const matches = getHolidayMatchesForDate(iso, draft);
                      return (
                        <div
                          key={iso}
                          className={`min-h-[68px] border-b border-r border-[#eef1f3] p-1.5 text-[11.5px] ${
                            idx % 7 === 6 ? "border-r-0" : ""
                          } ${
                            matches.length > 0
                              ? "bg-[#fef2f2]"
                              : inMonth
                                ? "bg-white"
                                : "bg-[#fafbfb] text-[#98a3a6]"
                          }`}
                        >
                          <span className="font-semibold tabular-nums">
                            {dt.getUTCDate()}
                          </span>
                          {matches.map((m) => (
                            <p
                              key={m.id}
                              className="mt-1 truncate rounded bg-[#fee2e2] px-1 py-0.5 text-[10px] font-medium text-[#991b1b]"
                            >
                              {m.title}
                            </p>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. BLOCK TIME SLOTS */}
          {activeTab === "blocked" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] text-[#5c696d]">
                  Block specific dates or recurring windows for meetings, breaks,
                  or personal errands. Blocked slots appear in gray across the
                  appointment calendar.
                </p>
                <Button
                  size="sm"
                  icon={Plus}
                  onClick={() => {
                    setBlkError("");
                    setBlockModalOpen(true);
                  }}
                >
                  Block Time Slot
                </Button>
              </div>

              {draft.blockedSlots.length === 0 ? (
                <EmptyState
                  icon={Ban}
                  title="No blocked time slots"
                  description="Add single or recurring time blocks to prevent patient bookings during meetings or emergencies."
                />
              ) : (
                <div className="divide-y divide-[#eef1f3] rounded-xl border border-[#e5e9ec]">
                  {draft.blockedSlots.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-3.5"
                    >
                      <div>
                        <p className="font-semibold text-[#162123]">
                          {b.title}{" "}
                          <span className="ml-1.5 rounded bg-[#f3f4f6] px-1.5 py-0.5 text-[10.5px] font-medium text-[#4b5563]">
                            {b.category}
                          </span>
                          {b.recurring !== "none" && (
                            <span className="ml-1 rounded bg-[#eff6ff] px-1.5 py-0.5 text-[10.5px] font-medium capitalize text-[#1d4ed8]">
                              {b.recurring}
                            </span>
                          )}
                        </p>
                        <p className="text-[12px] text-[#5c696d] tabular-nums">
                          {formatDate(b.date)} · {timeLabel(b.start)} –{" "}
                          {timeLabel(b.end)}
                          {b.reason ? ` · ${b.reason}` : ""}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={Trash2}
                        onClick={() =>
                          applyDraftMutation((prev) => ({
                            ...prev,
                            blockedSlots: prev.blockedSlots.filter(
                              (item) => item.id !== b.id,
                            ),
                          }))
                        }
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 5. LIVE SCHEDULE PREVIEW */}
          {activeTab === "preview" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="w-[180px]">
                  <FormField label="Preview Date" htmlFor="avail-preview-date">
                    <DatePicker
                      id="avail-preview-date"
                      value={previewDate}
                      onChange={(e) => {
                        if (e.target.value) setPreviewDate(e.target.value);
                      }}
                    />
                  </FormField>
                </div>

                <div className="flex flex-wrap gap-2 text-[12px]">
                  {[
                    { label: "Total", count: selectedPreview.counts.total, cls: "bg-[#f3f6f5] text-[#162123]" },
                    { label: "Available", count: selectedPreview.counts.available, cls: "bg-[#ecfdf5] text-[#065f46]" },
                    { label: "Booked", count: selectedPreview.counts.booked, cls: "bg-[#eff6ff] text-[#1e40af]" },
                    { label: "Pending", count: selectedPreview.counts.pending, cls: "bg-[#fffbeb] text-[#92400e]" },
                    { label: "Blocked", count: selectedPreview.counts.blocked, cls: "bg-[#f3f4f6] text-[#374151]" },
                  ].map((c) => (
                    <span
                      key={c.label}
                      className={`rounded-lg px-2.5 py-1.5 font-semibold tabular-nums ${c.cls}`}
                    >
                      {c.label}: {c.count}
                    </span>
                  ))}
                </div>
              </div>

              <p className="text-[12.5px] font-medium text-[#475458]">
                {selectedPreview.hoursSummary}
              </p>

              {selectedPreview.slots.length === 0 ? (
                <EmptyState
                  icon={CalendarOff}
                  title="No consultation slots on this date"
                  description="This date is marked closed or falls on a full-day holiday."
                />
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                  {selectedPreview.slots.map((slot) => (
                    <div
                      key={slot.time}
                      title={slot.detail || slot.state}
                      className={`rounded-xl border px-2.5 py-2 text-center ${PREVIEW_BADGE_CLASS[slot.state]}`}
                    >
                      <p className="font-mono text-[12px] font-semibold tabular-nums">
                        {slot.label}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] font-medium capitalize opacity-90">
                        {slot.detail ? slot.detail : slot.state}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-3 border-t border-[#eef1f3] pt-3 text-[11.5px] text-[#5c696d]">
                <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded bg-[#059669]" /> Available</span>
                <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded bg-[#2563eb]" /> Booked</span>
                <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded bg-[#f59e0b]" /> Pending</span>
                <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded bg-[#6b7280]" /> Blocked</span>
                <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded bg-[#dc2626]" /> Holiday</span>
                <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded bg-[#cbd5e1]" /> Past</span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Add / Edit Holiday Modal */}
      <Modal
        open={holidayModalOpen}
        onClose={() => setHolidayModalOpen(false)}
        title={editingHolidayId ? "Edit Holiday / Leave" : "Add Holiday or Leave"}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setHolidayModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" icon={CheckCircle2} onClick={handleSaveHoliday}>
              {editingHolidayId ? "Update Holiday" : "Add Holiday"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <FormField label="Holiday / Leave Title" htmlFor="hol-title" required error={holError}>
            <Input
              id="hol-title"
              value={holTitle}
              onChange={(e) => {
                setHolTitle(e.target.value);
                if (holError) setHolError("");
              }}
              placeholder="e.g. Diwali Vacation, Conference Leave"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Start Date" htmlFor="hol-start">
              <DatePicker
                id="hol-start"
                value={holStartDate}
                onChange={(e) => {
                  setHolStartDate(e.target.value);
                  if (holEndDate < e.target.value) setHolEndDate(e.target.value);
                }}
              />
            </FormField>
            <FormField label="End Date" htmlFor="hol-end">
              <DatePicker
                id="hol-end"
                value={holEndDate}
                min={holStartDate}
                onChange={(e) => setHolEndDate(e.target.value)}
              />
            </FormField>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-[#162123]">
            <input
              type="checkbox"
              checked={holFullDay}
              onChange={(e) => setHolFullDay(e.target.checked)}
              className="size-4 accent-[#046c4b]"
            />
            <span>Full day holiday (clinic closed all day)</span>
          </label>
          {!holFullDay && (
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Start Time" htmlFor="hol-stime">
                <input
                  id="hol-stime"
                  type="time"
                  value={holStartTime}
                  onChange={(e) => setHolStartTime(e.target.value)}
                  className="admin-input h-10 w-full rounded-lg border border-[#cfd8d5] bg-white px-3 text-[13px]"
                />
              </FormField>
              <FormField label="End Time" htmlFor="hol-etime">
                <input
                  id="hol-etime"
                  type="time"
                  value={holEndTime}
                  onChange={(e) => setHolEndTime(e.target.value)}
                  className="admin-input h-10 w-full rounded-lg border border-[#cfd8d5] bg-white px-3 text-[13px]"
                />
              </FormField>
            </div>
          )}
          <FormField label="Internal Reason" htmlFor="hol-reason">
            <Input
              id="hol-reason"
              value={holReason}
              onChange={(e) => setHolReason(e.target.value)}
              placeholder="Visible to staff only"
            />
          </FormField>
          <FormField label="Optional Public Notice" htmlFor="hol-notice">
            <Textarea
              id="hol-notice"
              rows={2}
              value={holNotice}
              onChange={(e) => setHolNotice(e.target.value)}
              placeholder="Shown to patients on booking page"
            />
          </FormField>
        </div>
      </Modal>

      {/* Block Time Slot Modal */}
      <Modal
        open={blockModalOpen}
        onClose={() => setBlockModalOpen(false)}
        title="Block Time Slot"
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setBlockModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" icon={Ban} onClick={handleSaveBlock}>
              Add Block
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <FormField label="Title" htmlFor="blk-title" required error={blkError}>
            <Input
              id="blk-title"
              value={blkTitle}
              onChange={(e) => {
                setBlkTitle(e.target.value);
                if (blkError) setBlkError("");
              }}
              placeholder="e.g. Staff Meeting, Emergency Visit"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Category" htmlFor="blk-cat">
              <Select
                id="blk-cat"
                value={blkCategory}
                onChange={(e) => setBlkCategory(e.target.value as BlockCategory)}
                options={BLOCK_CATEGORIES.map((c) => ({ value: c, label: c }))}
              />
            </FormField>
            <FormField label="Recurring" htmlFor="blk-rec">
              <Select
                id="blk-rec"
                value={blkRecurring}
                onChange={(e) => setBlkRecurring(e.target.value as RecurrenceKind)}
                options={[
                  { value: "none", label: "Single Date" },
                  { value: "daily", label: "Daily" },
                  { value: "weekly", label: "Weekly (same weekday)" },
                ]}
              />
            </FormField>
          </div>
          <FormField label="Date" htmlFor="blk-date">
            <DatePicker
              id="blk-date"
              value={blkDate}
              onChange={(e) => setBlkDate(e.target.value)}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Start Time" htmlFor="blk-start">
              <input
                id="blk-start"
                type="time"
                value={blkStart}
                onChange={(e) => setBlkStart(e.target.value)}
                className="admin-input h-10 w-full rounded-lg border border-[#cfd8d5] bg-white px-3 text-[13px]"
              />
            </FormField>
            <FormField label="End Time" htmlFor="blk-end">
              <input
                id="blk-end"
                type="time"
                value={blkEnd}
                onChange={(e) => setBlkEnd(e.target.value)}
                className="admin-input h-10 w-full rounded-lg border border-[#cfd8d5] bg-white px-3 text-[13px]"
              />
            </FormField>
          </div>
          <FormField label="Reason (optional)" htmlFor="blk-reason">
            <Input
              id="blk-reason"
              value={blkReason}
              onChange={(e) => setBlkReason(e.target.value)}
              placeholder="Optional internal note"
            />
          </FormField>
        </div>
      </Modal>

      {/* Copy Timings Modal */}
      <Modal
        open={copyFromDayIdx !== null}
        onClose={() => setCopyFromDayIdx(null)}
        title={
          copyFromDayIdx !== null
            ? `Copy ${draft.weekly[copyFromDayIdx].dayName}'s Timings`
            : "Copy Timings"
        }
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCopyFromDayIdx(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={copyTargetDays.length === 0}
              onClick={handleConfirmCopyTimings}
            >
              Copy to Selected
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          {draft.weekly
            .filter((d) => d.dayIndex !== copyFromDayIdx)
            .map((day) => {
              const checked = copyTargetDays.includes(day.dayIndex);
              return (
                <label
                  key={day.dayIndex}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[#e5e9ec] px-3 py-2 text-[13px] hover:bg-[#f6f8fa]"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setCopyTargetDays((prev) =>
                        e.target.checked
                          ? [...prev, day.dayIndex]
                          : prev.filter((id) => id !== day.dayIndex),
                      )
                    }
                    className="size-4 accent-[#046c4b]"
                  />
                  <span>{day.dayName}</span>
                </label>
              );
            })}
        </div>
      </Modal>

      {/* Booking Conflict Review Modal */}
      <Modal
        open={Boolean(conflicts)}
        onClose={() => setConflicts(null)}
        title="Schedule Conflicts Detected"
        description="The following upcoming appointments conflict with your proposed schedule, holiday, or blocked slots. Existing appointments are never cancelled automatically."
        size="lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setConflicts(null)}>
              Go Back &amp; Edit
            </Button>
            <Button
              size="sm"
              onClick={() =>
                commitSave(
                  draft,
                  "Schedule saved. Conflicting appointments were kept as exceptions.",
                )
              }
            >
              Keep Existing as Exception &amp; Save
            </Button>
          </>
        }
      >
        <div className="divide-y divide-[#eef1f3] rounded-xl border border-[#fcd34d]">
          {(conflicts ?? []).map((c) => (
            <div
              key={c.appointment.id}
              className="flex flex-wrap items-center justify-between gap-3 bg-[#fffdf7] p-3.5 text-[12.5px]"
            >
              <div className="min-w-0">
                <p className="font-semibold text-[#162123]">
                  {c.appointment.patientName}{" "}
                  <span className="font-mono text-[#046c4b]">
                    ({c.appointment.id})
                  </span>
                </p>
                <p className="text-[#5c696d] tabular-nums">
                  {formatDate(c.appointment.date)} at {formatTime(c.appointment.time)}
                </p>
                <p className="mt-0.5 font-medium text-[#b45309]">{c.reason}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                icon={CalendarClock}
                onClick={() => {
                  setConflicts(null);
                  openRescheduleAppointment(c.appointment.id);
                }}
              >
                Reschedule
              </Button>
            </div>
          ))}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDiscard}
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setDraft(cloneConfig(persisted));
          setIsDirty(false);
          setConfirmDiscard(false);
          notify("Discarded unsaved availability changes", "info");
        }}
        title="Discard unsaved changes?"
        description="Your edits to clinic hours, slot rules, holidays, or blocked slots will be reverted."
        confirmLabel="Discard Changes"
        cancelLabel="Keep Editing"
      />

      <ConfirmDialog
        open={confirmReset}
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          const fresh = createDefaultAvailabilityConfig();
          setDraft(fresh);
          setIsDirty(true);
          setConfirmReset(false);
          notify("Reset draft to default clinic schedule (click Save Changes to apply)", "info");
        }}
        title="Reset to default clinic schedule?"
        description="Restores Monday–Saturday morning & evening hours, Sunday morning only, 30-minute slots, and standard holidays in your draft."
        confirmLabel="Reset Draft"
        cancelLabel="Cancel"
        tone="primary"
      />
    </div>
  );
}
