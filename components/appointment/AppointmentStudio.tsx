"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Hash,
  Home,
  MapPin,
  Printer,
  RotateCcw,
  ShieldCheck,
  Trash2,
  User,
  XCircle,
} from "lucide-react";
import { editorial } from "@/app/fonts";
import {
  formatPublicStatusLabel,
  getOccupiedSlotsForPublicDate,
  getPublicAppointmentSlipRecord,
  getPublicAppointmentSnapshots,
} from "@/lib/admin-online-requests";
import { PublicSlipPrintModal } from "./PublicSlipPrintModal";
import {
  clinicActions,
  getClinicStoreServerSnapshot,
  getClinicStoreSnapshot,
  subscribeClinicStore,
} from "@/lib/admin-store";
import type { AppointmentStatus, Gender } from "@/lib/admin-types";
import {
  getAvailabilityConfigServerSnapshot,
  getBlockedRangesForDate,
  getEffectiveSessionsForDate,
  getOnlineBookingGate,
  readAvailabilityConfig,
  subscribeAvailabilityConfig,
} from "@/lib/clinic-availability";
import { clinic } from "@/lib/clinic-data";
import {
  days,
  rajkotTime,
  schedule,
  sessionLabel,
  timeLabel,
  type Session,
} from "@/lib/clinic-schedule";
import { SERVICES } from "@/lib/services-data";
import "./appointment.css";

type VisitType = "new" | "followup";
type PatientGroup = "Adult" | "Child (0–14)" | "Senior (60+)" | "Family";

type BookingDraft = {
  visitType: VisitType;
  patientGroup: PatientGroup;
  concernId: string;
  dateIso: string;
  sessionName: Session["name"];
  slotMinute: number;
  fullName: string;
  phone: string;
  age: string;
  gender: Gender;
  area: string;
  note: string;
  hasReports: boolean;
  takesMedicines: boolean;
};

type SavedRequest = {
  refId: string;
  createdAt: string;
  visitType: VisitType;
  patientGroup: PatientGroup;
  concernTitle: string;
  dateLabel: string;
  sessionName: Session["name"];
  slotLabel: string;
  fullName: string;
  phone: string;
  age: string;
  gender?: Gender;
  area: string;
  note: string;
  hasReports: boolean;
  takesMedicines: boolean;
  message: string;
  dateIso: string;
  slotMinute: number;
  syncedToAdmin?: boolean;
};

type DateOption = {
  iso: string;
  weekdayIndex: number; // 0 = Monday ... 6 = Sunday
  dayShort: string;
  dayNum: string;
  monthShort: string;
  fullLabel: string;
  sessions: readonly Session[];
  isToday: boolean;
};

const PATIENT_GROUPS: readonly PatientGroup[] = [
  "Adult",
  "Child (0–14)",
  "Senior (60+)",
  "Family",
];

const HISTORY_KEY = "aastha-appointment-requests-v1";
const EMPTY_HISTORY: SavedRequest[] = [];
let cachedRaw: string | null = null;
let cachedHistory: SavedRequest[] = EMPTY_HISTORY;
const historyListeners = new Set<() => void>();

function readHistory(): SavedRequest[] {
  if (typeof window === "undefined") return EMPTY_HISTORY;
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (raw === cachedRaw) return cachedHistory;
    cachedRaw = raw;
    if (!raw) {
      cachedHistory = EMPTY_HISTORY;
      return cachedHistory;
    }
    const parsed = JSON.parse(raw);
    cachedHistory = Array.isArray(parsed) ? parsed.slice(0, 12) : EMPTY_HISTORY;
    return cachedHistory;
  } catch {
    return EMPTY_HISTORY;
  }
}

function writeHistory(next: SavedRequest[]) {
  const trimmed = next.slice(0, 12);
  const raw = JSON.stringify(trimmed);
  cachedRaw = raw;
  cachedHistory = trimmed;
  try {
    window.localStorage.setItem(HISTORY_KEY, raw);
  } catch {
    // Graceful fallback when localStorage is unavailable
  }
  historyListeners.forEach((fn) => fn());
}

function subscribeHistory(listener: () => void) {
  historyListeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === HISTORY_KEY) {
      cachedRaw = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    historyListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function buildDateOptions(baseTimestamp: number): DateOption[] {
  const today = rajkotTime(baseTimestamp);
  const monthFmt = new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    month: "short",
  });
  const fullFmt = new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "short",
  });

  const out: DateOption[] = [];
  for (let i = 0; i < 14; i++) {
    const ms = today.date + i * 86400000;
    const d = new Date(ms);
    const iso = d.toISOString().slice(0, 10);
    const weekdayIndex = (d.getUTCDay() + 6) % 7;
    const sessions = schedule.exceptions[iso] ?? schedule.weekly[weekdayIndex];
    if (!sessions.length) continue;
    out.push({
      iso,
      weekdayIndex,
      dayShort: days[weekdayIndex].slice(0, 3),
      dayNum: String(d.getUTCDate()).padStart(2, "0"),
      monthShort: monthFmt.format(d),
      fullLabel: fullFmt.format(d),
      sessions,
      isToday: i === 0,
    });
  }
  return out;
}

function buildSlotsForSession(session: Session): number[] {
  const slots: number[] = [];
  for (let m = session.start; m < session.end; m += 30) {
    slots.push(m);
  }
  return slots;
}

function minuteToHHMM(min: number): string {
  const hh = Math.floor(min / 60);
  const mm = min % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function hhmmToMinute(hhmm: string): number {
  const [h, m] = hhmm.slice(0, 5).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function formatIsoShortLabel(dateIso: string): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  if (!y || !m || !d) return dateIso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "short",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function buildMessage(req: {
  refId?: string;
  visitType: VisitType;
  patientGroup: PatientGroup;
  concernTitle: string;
  dateLabel: string;
  sessionName: Session["name"];
  slotLabel: string;
  fullName: string;
  phone: string;
  age: string;
  gender?: Gender;
  area: string;
  note: string;
  hasReports: boolean;
  takesMedicines: boolean;
}) {
  const extras = [
    req.hasReports && "Bringing previous reports",
    req.takesMedicines && "Currently taking other medicines",
  ].filter(Boolean);

  return [
    "Aastha Clinic Appointment Request",
    req.refId ? `Reference: ${req.refId}` : "",
    `Patient: ${req.fullName}${req.age ? ` (${req.age} yrs)` : ""}${req.gender ? ` · ${req.gender}` : ""} · ${req.patientGroup}`,
    `Phone: ${req.phone}`,
    `Visit: ${req.visitType === "new" ? "New Consultation" : "Follow-up Visit"} — ${req.concernTitle}`,
    `Requested slot: ${req.dateLabel}, ${req.slotLabel} (${req.sessionName})`,
    req.area.trim() ? `Area: ${req.area.trim()}` : "",
    extras.length ? `Note: ${extras.join(", ")}` : "",
    req.note.trim() ? `Concern details: ${req.note.trim()}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function copyTextFallback(text: string) {
  const el = document.createElement("textarea");
  el.value = text;
  el.setAttribute("readonly", "");
  el.style.position = "fixed";
  el.style.opacity = "0";
  document.body.appendChild(el);
  el.select();
  const ok = document.execCommand("copy");
  el.remove();
  return ok;
}

function downloadIcsFile(item: SavedRequest, dateIso: string, slotMin: number) {
  const [y, m, d] = dateIso.split("-").map(Number);
  const durationMin = item.visitType === "new" ? 45 : 20;
  // Convert IST (UTC+05:30) to UTC for universally safe ICS timestamps.
  const startUtc = new Date(Date.UTC(y, m - 1, d, 0, slotMin - 330));
  const endUtc = new Date(startUtc.getTime() + durationMin * 60000);
  const fmt = (date: Date) =>
    date.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Aastha Clinic//Appointment Request//EN",
    "BEGIN:VEVENT",
    `UID:${item.refId}-${dateIso}@aastha-clinic`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(startUtc)}`,
    `DTEND:${fmt(endUtc)}`,
    `SUMMARY:Aastha Clinic — ${item.concernTitle} (${item.refId})`,
    `LOCATION:${clinic.address}`,
    `DESCRIPTION:${item.message.replace(/\n/g, "\\n")}\\n\\nStatus: Awaiting or subject to clinic confirmation.`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `aastha-clinic-${item.refId.toLowerCase()}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const BOOKING_STEPS = [
  { id: 0, num: "01", label: "Visit & Care" },
  { id: 1, num: "02", label: "Date & Slot" },
  { id: 2, num: "03", label: "Your Details" },
] as const;

export default function AppointmentStudio() {
  const [dateOptions, setDateOptions] = useState<DateOption[]>([]);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [draft, setDraft] = useState<BookingDraft>({
    visitType: "new",
    patientGroup: "Adult",
    concernId: SERVICES[0].id,
    dateIso: "",
    sessionName: "Morning",
    slotMinute: 600,
    fullName: "",
    phone: "",
    age: "",
    gender: "Female",
    area: "Rajkot",
    note: "",
    hasReports: false,
    takesMedicines: false,
  });
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState<SavedRequest | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [confirmCancelRefId, setConfirmCancelRefId] = useState<string | null>(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [printSlipRefId, setPrintSlipRefId] = useState<string | null>(null);
  const [historyFeedback, setHistoryFeedback] = useState("");
  const submittingRef = useRef(false);
  const [clientNowMinute, setClientNowMinute] = useState<number | null>(null);
  const [clientTodayIso, setClientTodayIso] = useState<string>("");

  const history = useSyncExternalStore(
    subscribeHistory,
    readHistory,
    () => EMPTY_HISTORY,
  );

  // Subscribe to shared clinic store & availability config for live cross-tab sync
  const storeSnapshot = useSyncExternalStore(
    subscribeClinicStore,
    getClinicStoreSnapshot,
    getClinicStoreServerSnapshot,
  );
  const availConfig = useSyncExternalStore(
    subscribeAvailabilityConfig,
    readAvailabilityConfig,
    getAvailabilityConfigServerSnapshot,
  );
  const onlineGate = useMemo(
    () =>
      getOnlineBookingGate(
        availConfig,
        clientTodayIso && clientNowMinute !== null
          ? { dateISO: clientTodayIso, minute: clientNowMinute, dayIndex: 0 }
          : { dateISO: "", minute: 0, dayIndex: 0 },
      ),
    [availConfig, clientTodayIso, clientNowMinute],
  );

  // Track Asia/Kolkata today & minute on client for SSR determinism
  useEffect(() => {
    const syncClock = () => {
      const now = rajkotTime(Date.now());
      setClientTodayIso(new Date(now.date).toISOString().slice(0, 10));
      setClientNowMinute(now.minute);
    };
    const opts = buildDateOptions(Date.now());
    const initTimer = window.setTimeout(() => {
      syncClock();
      setDateOptions(opts);
      if (opts[0]) {
        const firstSession = opts[0].sessions[0];
        const occupied = getOccupiedSlotsForPublicDate(opts[0].iso);
        const now = rajkotTime(Date.now());
        const firstTodayIso = new Date(now.date).toISOString().slice(0, 10);
        const candidates = buildSlotsForSession(firstSession);
        const firstOpen = candidates.find((min) => {
          const isPast = opts[0].iso === firstTodayIso && min <= now.minute - 15;
          return !isPast && !occupied.has(minuteToHHMM(min));
        });
        setDraft((prev) => ({
          ...prev,
          dateIso: prev.dateIso || opts[0].iso,
          sessionName: firstSession.name,
          slotMinute: firstOpen ?? firstSession.start,
        }));
      }
    }, 0);
    const interval = window.setInterval(syncClock, 60_000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, []);

  // Privacy-safe live status map strictly for IDs in THIS browser's booking history
  const liveStatusMap = useMemo(() => {
    void storeSnapshot;
    const ids = history.map((h) => h.refId);
    return getPublicAppointmentSnapshots(ids);
  }, [history, storeSnapshot]);

  const selectedDate = useMemo(
    () => dateOptions.find((d) => d.iso === draft.dateIso) ?? dateOptions[0],
    [dateOptions, draft.dateIso],
  );

  // Privacy-safe occupied HH:mm slots for currently selected date (never exposes names)
  const occupiedSlots = useMemo(() => {
    void storeSnapshot;
    if (!selectedDate) return new Set<string>();
    return getOccupiedSlotsForPublicDate(selectedDate.iso);
  }, [selectedDate, storeSnapshot]);

  const availableSessions = useMemo(() => {
    if (!selectedDate) return schedule.weekly[0];
    const eff = getEffectiveSessionsForDate(selectedDate.iso, availConfig);
    return eff.length > 0 ? eff : [];
  }, [selectedDate, availConfig]);

  const selectedSession =
    availableSessions.find((s) => s.name === draft.sessionName) ??
    availableSessions[0] ??
    schedule.weekly[0][0];

  const slots = useMemo(() => {
    if (!selectedDate || availableSessions.length === 0) return [];
    const duration = Math.max(5, availConfig.slotSettings.slotDurationMins || 30);
    const step = duration + Math.max(0, availConfig.slotSettings.bufferMins || 0);
    const out: number[] = [];
    for (let m = selectedSession.start; m + duration <= selectedSession.end; m += step) {
      out.push(m);
    }
    return out;
  }, [selectedDate, availableSessions, selectedSession, availConfig]);

  const isSlotUnavailable = (dateIso: string, min: number) => {
    const duration = Math.max(5, availConfig.slotSettings.slotDurationMins || 30);
    const isPastToday =
      Boolean(clientTodayIso) &&
      dateIso === clientTodayIso &&
      (!availConfig.slotSettings.sameDayBookingEnabled ||
        (clientNowMinute !== null &&
          min <
            clientNowMinute +
              Math.max(0, availConfig.slotSettings.minBookingNoticeMins)));
    const isTaken = occupiedSlots.has(minuteToHHMM(min));
    const isBlocked = getBlockedRangesForDate(dateIso, availConfig).some(
      (b) => min < b.end && b.start < min + duration,
    );
    return {
      isPastToday,
      isTaken,
      isBlocked,
      unavailable: isPastToday || isTaken || isBlocked || !onlineGate.allowed,
    };
  };

  const selectedConcern =
    SERVICES.find((s) => s.id === draft.concernId) ?? SERVICES[0];

  const durationLabel =
    draft.visitType === "new" ? "40–50 min approx." : "15–20 min approx.";

  const phoneDigits = draft.phone.replace(/\D/g, "");
  const isNameValid = draft.fullName.trim().length >= 2;
  const isPhoneValid = phoneDigits.length >= 10;

  const completeness =
    (draft.concernId ? 25 : 0) +
    (selectedDate && draft.slotMinute ? 25 : 0) +
    (isNameValid ? 25 : 0) +
    (isPhoneValid ? 25 : 0);

  const setField = <K extends keyof BookingDraft>(
    key: K,
    value: BookingDraft[K],
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (error) setError("");
  };

  const selectDate = (opt: DateOption) => {
    const matching =
      opt.sessions.find((s) => s.name === draft.sessionName) ?? opt.sessions[0];
    const nextOccupied = getOccupiedSlotsForPublicDate(opt.iso);
    const sessionSlots = buildSlotsForSession(matching);
    const currentValid =
      draft.slotMinute >= matching.start &&
      draft.slotMinute < matching.end &&
      !nextOccupied.has(minuteToHHMM(draft.slotMinute)) &&
      !(opt.iso === clientTodayIso && clientNowMinute !== null && draft.slotMinute <= clientNowMinute - 15);
    const firstOpen = sessionSlots.find(
      (min) =>
        !nextOccupied.has(minuteToHHMM(min)) &&
        !(opt.iso === clientTodayIso && clientNowMinute !== null && min <= clientNowMinute - 15),
    );
    setDraft((prev) => ({
      ...prev,
      dateIso: opt.iso,
      sessionName: matching.name,
      slotMinute: currentValid ? prev.slotMinute : (firstOpen ?? matching.start),
    }));
    if (error) setError("");
  };

  const selectSession = (session: Session) => {
    const sessionSlots = buildSlotsForSession(session);
    const firstOpen = sessionSlots.find((min) =>
      selectedDate ? !isSlotUnavailable(selectedDate.iso, min).unavailable : true,
    );
    setDraft((prev) => ({
      ...prev,
      sessionName: session.name,
      slotMinute:
        prev.slotMinute >= session.start &&
        prev.slotMinute < session.end &&
        (!selectedDate || !isSlotUnavailable(selectedDate.iso, prev.slotMinute).unavailable)
          ? prev.slotMinute
          : (firstOpen ?? session.start),
    }));
    if (error) setError("");
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;

    if (!onlineGate.allowed) {
      setError(onlineGate.notice || "Online booking is currently paused.");
      return;
    }
    if (!selectedDate) {
      setStep(1);
      setError("Please select a preferred appointment date.");
      return;
    }
    if (clientTodayIso && selectedDate.iso < clientTodayIso) {
      setStep(1);
      setError("Past dates cannot be booked. Please pick an upcoming date.");
      return;
    }
    const slotState = isSlotUnavailable(selectedDate.iso, draft.slotMinute);
    if (slotState.unavailable) {
      setStep(1);
      setError(
        slotState.isPastToday
          ? "The selected time has already passed today. Please choose another slot."
          : "This time slot is no longer available. Please pick an open slot.",
      );
      return;
    }
    if (!isNameValid) {
      setStep(2);
      setError("Please enter the patient's full name.");
      return;
    }
    if (!isPhoneValid) {
      setStep(2);
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    const parsedAge = draft.age.trim() ? Number(draft.age) : undefined;
    if (
      parsedAge !== undefined &&
      (!Number.isFinite(parsedAge) || parsedAge < 0 || parsedAge > 120)
    ) {
      setStep(2);
      setError("Please enter a valid age between 0 and 120.");
      return;
    }

    setError("");
    submittingRef.current = true;

    const time24 = minuteToHHMM(draft.slotMinute);
    const clientRequestKey = `${phoneDigits.slice(-10)}|${selectedDate.iso}|${time24}|${draft.fullName.trim().toLowerCase()}`;

    const result = clinicActions.submitPublicOnlineRequest({
      patientName: draft.fullName.trim(),
      phone: draft.phone.trim(),
      age: parsedAge,
      gender: draft.gender,
      area: draft.area.trim() || "Rajkot",
      patientGroup: draft.patientGroup,
      isExistingPatient: draft.visitType === "followup",
      visitType:
        draft.visitType === "followup" ? "Follow-up" : "New Consultation",
      concernTitle: selectedConcern.title,
      date: selectedDate.iso,
      time: time24,
      notes: draft.note.trim() || undefined,
      hasReports: draft.hasReports,
      takesMedicines: draft.takesMedicines,
      clientRequestKey,
    });

    submittingRef.current = false;

    if (!result.ok) {
      setError(result.reason);
      if (result.reason.toLowerCase().includes("slot")) {
        setStep(1);
      }
      return;
    }

    const refId = result.appointment.id;
    const dateLabel = selectedDate.fullLabel;
    const slotLabel = timeLabel(draft.slotMinute);
    const message = buildMessage({
      refId,
      visitType: draft.visitType,
      patientGroup: draft.patientGroup,
      concernTitle: selectedConcern.title,
      dateLabel,
      sessionName: selectedSession.name,
      slotLabel,
      fullName: draft.fullName.trim(),
      phone: draft.phone.trim(),
      age: draft.age.trim(),
      gender: draft.gender,
      area: draft.area.trim(),
      note: draft.note.trim(),
      hasReports: draft.hasReports,
      takesMedicines: draft.takesMedicines,
    });

    const record: SavedRequest = {
      refId,
      createdAt: new Date().toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
      }),
      visitType: draft.visitType,
      patientGroup: draft.patientGroup,
      concernTitle: selectedConcern.title,
      dateLabel,
      sessionName: selectedSession.name,
      slotLabel,
      fullName: draft.fullName.trim(),
      phone: draft.phone.trim(),
      age: draft.age.trim(),
      gender: draft.gender,
      area: draft.area.trim(),
      note: draft.note.trim(),
      hasReports: draft.hasReports,
      takesMedicines: draft.takesMedicines,
      message,
      dateIso: selectedDate.iso,
      slotMinute: draft.slotMinute,
      syncedToAdmin: true,
    };

    setConfirmed(record);
    // Deduplicate history safely by refId
    writeHistory([record, ...history.filter((h) => h.refId !== record.refId)]);
  };

  const handleCopyReference = async (refId: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(refId);
      } else {
        copyTextFallback(refId);
      }
    } catch {
      copyTextFallback(refId);
    }
    setCopiedRef(true);
    window.setTimeout(() => setCopiedRef(false), 2000);
  };

  const resetForm = () => {
    setConfirmed(null);
    setStep(0);
    setError("");
    setDraft((prev) => ({
      ...prev,
      fullName: "",
      phone: "",
      age: "",
      note: "",
      hasReports: false,
      takesMedicines: false,
    }));
  };

  const removeHistoryItem = (refId: string) => {
    writeHistory(history.filter((h) => h.refId !== refId));
    if (confirmed?.refId === refId) setConfirmed(null);
    if (confirmCancelRefId === refId) setConfirmCancelRefId(null);
  };

  const handleCancelOnlineRequest = (refId: string) => {
    const res = clinicActions.cancelPublicOnlineRequest(refId);
    setConfirmCancelRefId(null);
    if (!res.ok) {
      setHistoryFeedback(res.reason);
      return;
    }
    setHistoryFeedback(`Request ${refId} cancelled.`);
    window.setTimeout(() => setHistoryFeedback(""), 3200);
  };

  const previewDateLabel = selectedDate
    ? `${selectedDate.dayShort}, ${selectedDate.dayNum} ${selectedDate.monthShort}`
    : "Choose a date";

  // Live synced status details for the currently displayed receipt card
  const confirmedLive = confirmed ? liveStatusMap.get(confirmed.refId) : undefined;
  const confirmedStatus: AppointmentStatus = confirmedLive?.status ?? "Requested";
  const confirmedStatusMeta = formatPublicStatusLabel(confirmedStatus);
  const confirmedDateIso = confirmedLive?.date ?? confirmed?.dateIso ?? "";
  const confirmedSlotMin = confirmedLive
    ? hhmmToMinute(confirmedLive.time)
    : (confirmed?.slotMinute ?? draft.slotMinute);
  const confirmedDateDisplay = confirmedLive
    ? formatIsoShortLabel(confirmedLive.date)
    : (confirmed?.dateLabel ?? previewDateLabel);
  const confirmedTimeDisplay = confirmedLive
    ? timeLabel(hhmmToMinute(confirmedLive.time))
    : (confirmed?.slotLabel ?? timeLabel(draft.slotMinute));

  const openSlotCount = selectedDate
    ? slots.filter((m) => !isSlotUnavailable(selectedDate.iso, m).unavailable).length
    : slots.length;

  return (
    <main className="appt-page">
      <div className="appt-shell">
        {/* Back link + Editorial Header */}
        <header className="appt-header">
          <Link href="/" className="appt-back">
            <ArrowLeft aria-hidden />
            <span>Back to Aastha Clinic</span>
          </Link>

          <div className="appt-head-grid">
            <div>
              <p className="appt-eyebrow">Appointment Studio</p>
              <h1 className={`appt-title ${editorial.className}`}>
                Request your <em>consultation.</em>
              </h1>
            </div>
            <div className="appt-head-info">
              <p className="appt-lede">
                Choose your care area, pick an available morning or evening
                slot, and submit your appointment request for{" "}
                {clinic.doctor}.
              </p>
              <p className="appt-head-meta">
                <span>{clinic.degree}</span>
                <span aria-hidden>·</span>
                <span>Mayani Chowk, Rajkot</span>
                <span aria-hidden>·</span>
                <span>Live clinic slot availability</span>
              </p>
            </div>
          </div>
        </header>

        {/* Online booking paused / emergency leave notice */}
        {!onlineGate.allowed && (
          <div
            role="alert"
            style={{
              marginBottom: 16,
              padding: "12px 16px",
              borderRadius: 12,
              border: "1px solid #fcd34d",
              background: "#fffbeb",
              color: "#92400e",
              fontSize: 13.5,
              fontWeight: 600,
            }}
          >
            {onlineGate.notice}
          </div>
        )}

        {/* Main 2-column architectural folio */}
        <div className="appt-frame">
          <div className="appt-grid">
            {/* ─── LEFT: Interactive 3-Step Request Builder ─── */}
            <form className="appt-builder" onSubmit={handleSubmit} noValidate>
              {/* Stepper */}
              <div
                className="appt-stepper"
                role="tablist"
                aria-label="Appointment booking steps"
              >
                {BOOKING_STEPS.map((s) => {
                  const isActive = step === s.id && !confirmed;
                  const isComplete =
                    s.id === 0
                      ? Boolean(draft.concernId)
                      : s.id === 1
                        ? Boolean(selectedDate && draft.slotMinute)
                        : isNameValid && isPhoneValid;

                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      data-active={isActive}
                      data-done={isComplete}
                      onClick={() => {
                        setConfirmed(null);
                        setStep(s.id);
                      }}
                      className="appt-step-tab"
                    >
                      <span className="appt-step-num">
                        {isComplete && !isActive ? (
                          <Check aria-hidden />
                        ) : (
                          s.num
                        )}
                      </span>
                      <span className="appt-step-label">{s.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Active step body */}
              <div className="appt-step-body">
                {step === 0 && (
                  <div className="appt-pane" key="step-0">
                    <div className="appt-field-group">
                      <span className="appt-label">Patient / visit type</span>
                      <div className="appt-toggle-pair">
                        {(
                          [
                            {
                              id: "new",
                              title: "New patient / consultation",
                              sub: "Detailed case-taking · 40–50 min",
                            },
                            {
                              id: "followup",
                              title: "Existing patient / follow-up",
                              sub: "Progress review · 15–20 min",
                            },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={draft.visitType === opt.id}
                            onClick={() => setField("visitType", opt.id)}
                            className="appt-option-card"
                          >
                            <strong>{opt.title}</strong>
                            <small>{opt.sub}</small>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="appt-field-group">
                      <span className="appt-label">Who is visiting?</span>
                      <div className="appt-segmented">
                        {PATIENT_GROUPS.map((grp) => (
                          <button
                            key={grp}
                            type="button"
                            aria-pressed={draft.patientGroup === grp}
                            onClick={() => setField("patientGroup", grp)}
                            className="appt-seg-btn"
                          >
                            {grp}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="appt-field-group">
                      <span className="appt-label">Health concern</span>
                      <div className="appt-concern-grid">
                        {SERVICES.map((svc) => {
                          const Icon = svc.icon;
                          const selected = draft.concernId === svc.id;
                          return (
                            <button
                              key={svc.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => setField("concernId", svc.id)}
                              className="appt-concern-tile"
                            >
                              <Icon aria-hidden />
                              <span>{svc.title}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {step === 1 && (
                  <div className="appt-pane" key="step-1">
                    <div className="appt-field-group">
                      <div className="appt-label-row">
                        <span className="appt-label">
                          Select preferred day (next 14 days)
                        </span>
                        <span className="appt-hint">
                          {openSlotCount} slot{openSlotCount === 1 ? "" : "s"} open · IST
                        </span>
                      </div>

                      <div
                        className="appt-date-strip"
                        role="radiogroup"
                        aria-label="Preferred appointment date"
                      >
                        {dateOptions.map((opt) => {
                          const active = selectedDate?.iso === opt.iso;
                          return (
                            <button
                              key={opt.iso}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => selectDate(opt)}
                              className="appt-date-card"
                            >
                              <span className="appt-date-day">
                                {opt.isToday ? "Today" : opt.dayShort}
                              </span>
                              <strong className="appt-date-num">
                                {opt.dayNum}
                              </strong>
                              <span className="appt-date-mon">
                                {opt.monthShort}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="appt-field-group">
                      <span className="appt-label">Consultation session</span>
                      <div className="appt-toggle-pair">
                        {availableSessions.map((session) => (
                          <button
                            key={session.name}
                            type="button"
                            aria-pressed={selectedSession.name === session.name}
                            onClick={() => selectSession(session)}
                            className="appt-option-card"
                          >
                            <strong>{session.name} session</strong>
                            <small>{sessionLabel(session)}</small>
                          </button>
                        ))}
                      </div>
                      {availableSessions.length === 1 && (
                        <p className="appt-sunday-note">
                          Sunday consultations run in the morning session only.
                        </p>
                      )}
                    </div>

                    <div className="appt-field-group">
                      <span className="appt-label">Available arrival times</span>
                      <div className="appt-slot-grid">
                        {slots.map((min) => {
                          const stateInfo = selectedDate
                            ? isSlotUnavailable(selectedDate.iso, min)
                            : {
                                isPastToday: false,
                                isTaken: false,
                                unavailable: false,
                              };
                          return (
                            <button
                              key={min}
                              type="button"
                              disabled={stateInfo.unavailable}
                              title={
                                stateInfo.isTaken
                                  ? "Already booked / requested"
                                  : stateInfo.isPastToday
                                    ? "Time slot has passed today"
                                    : `Request ${timeLabel(min)}`
                              }
                              aria-pressed={draft.slotMinute === min}
                              onClick={() => setField("slotMinute", min)}
                              className="appt-slot-btn"
                            >
                              {timeLabel(min)}
                            </button>
                          );
                        })}
                      </div>
                      <div className="appt-slot-legend">
                        <span>
                          <i className="appt-slot-dot" /> Available
                        </span>
                        <span>
                          <i className="appt-slot-dot" data-kind="selected" /> Selected
                        </span>
                        <span>
                          <i className="appt-slot-dot" data-kind="unavailable" /> Booked / Passed
                        </span>
                      </div>
                    </div>

                    {error && (
                      <p className="appt-error" role="alert">
                        {error}
                      </p>
                    )}
                  </div>
                )}

                {step === 2 && (
                  <div className="appt-pane" key="step-2">
                    <div className="appt-input-row">
                      <label className="appt-field">
                        <span>Full name *</span>
                        <input
                          type="text"
                          value={draft.fullName}
                          onChange={(e) => setField("fullName", e.target.value)}
                          placeholder="Enter patient name"
                          autoComplete="name"
                          required
                        />
                      </label>
                      <label className="appt-field">
                        <span>Mobile number *</span>
                        <input
                          type="tel"
                          inputMode="tel"
                          value={draft.phone}
                          onChange={(e) => setField("phone", e.target.value)}
                          placeholder="10-digit number"
                          autoComplete="tel"
                          required
                        />
                      </label>
                    </div>

                    <div className="appt-input-row">
                      <label className="appt-field">
                        <span>Age</span>
                        <input
                          type="number"
                          min={0}
                          max={120}
                          value={draft.age}
                          onChange={(e) => setField("age", e.target.value)}
                          placeholder="e.g. 28"
                        />
                      </label>
                      <div className="appt-field">
                        <span>Gender</span>
                        <div className="appt-gender-seg">
                          {(["Female", "Male", "Other"] as const).map((g) => (
                            <button
                              key={g}
                              type="button"
                              aria-pressed={draft.gender === g}
                              onClick={() => setField("gender", g)}
                              className="appt-seg-btn"
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <label className="appt-field">
                      <span>Area / City</span>
                      <input
                        type="text"
                        value={draft.area}
                        onChange={(e) => setField("area", e.target.value)}
                        placeholder="e.g. Chandreshnagar, Rajkot"
                      />
                    </label>

                    <label className="appt-field">
                      <div className="appt-label-row">
                        <span>Additional notes (optional)</span>
                        <span className="appt-hint">
                          {draft.note.length}/240
                        </span>
                      </div>
                      <textarea
                        rows={3}
                        maxLength={240}
                        value={draft.note}
                        onChange={(e) => setField("note", e.target.value)}
                        placeholder="Share when symptoms started or anything helpful for the doctor..."
                      />
                    </label>

                    <div className="appt-checks">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={draft.hasReports}
                        onClick={() =>
                          setField("hasReports", !draft.hasReports)
                        }
                        className="appt-check-row"
                      >
                        <span className="appt-checkbox" aria-hidden>
                          <Check />
                        </span>
                        <span>I will bring previous reports / prescriptions</span>
                      </button>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={draft.takesMedicines}
                        onClick={() =>
                          setField("takesMedicines", !draft.takesMedicines)
                        }
                        className="appt-check-row"
                      >
                        <span className="appt-checkbox" aria-hidden>
                          <Check />
                        </span>
                        <span>I am currently taking regular medicines</span>
                      </button>
                    </div>

                    {error && (
                      <p className="appt-error" role="alert">
                        {error}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Navigation Bar */}
              <div className="appt-builder-foot">
                <button
                  type="button"
                  disabled={step === 0}
                  onClick={() =>
                    setStep((s) => (s > 0 ? ((s - 1) as 0 | 1 | 2) : 0))
                  }
                  className="appt-btn-secondary"
                >
                  <ArrowLeft aria-hidden />
                  <span>Back</span>
                </button>

                {step < 2 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setStep((s) => (s < 2 ? ((s + 1) as 0 | 1 | 2) : 2))
                    }
                    className="appt-btn-primary"
                  >
                    <span>
                      Continue to {step === 0 ? "Date & Slot" : "Your Details"}
                    </span>
                    <ArrowRight aria-hidden />
                  </button>
                ) : (
                  <button type="submit" className="appt-btn-primary">
                    <span>Submit Appointment Request</span>
                    <ArrowRight aria-hidden />
                  </button>
                )}
              </div>
            </form>

            {/* ─── RIGHT: Live Interactive Rx Appointment Pass ─── */}
            <aside
              className="appt-pass-col"
              aria-label="Live appointment slip preview"
            >
              <div className="appt-pass" data-confirmed={Boolean(confirmed)}>
                <div
                  className="appt-stamp"
                  data-show={Boolean(confirmed)}
                  aria-hidden
                >
                  {confirmedStatus === "Confirmed"
                    ? "CONFIRMED"
                    : confirmedStatus === "Cancelled"
                      ? "CANCELLED"
                      : "PENDING"}
                </div>

                <div className="appt-pass-head">
                  <div>
                    <p className={`appt-pass-brand ${editorial.className}`}>
                      Aastha Clinic
                    </p>
                    <p className="appt-pass-doc">
                      {clinic.doctor} · {clinic.degree}
                    </p>
                  </div>
                  <span className={`appt-pass-rx ${editorial.className}`}>
                    ℞
                  </span>
                </div>

                {!confirmed && (
                  <div className="appt-progress">
                    <div className="appt-progress-row">
                      <span>Request completeness</span>
                      <strong>{completeness}%</strong>
                    </div>
                    <div className="appt-progress-bar" aria-hidden>
                      <span
                        style={{ transform: `scaleX(${completeness / 100})` }}
                      />
                    </div>
                  </div>
                )}

                {confirmed && (
                  <div
                    className="appt-ref-banner"
                    role="status"
                    data-tone={
                      confirmedStatus === "Confirmed" ||
                      confirmedStatus === "Completed"
                        ? "confirmed"
                        : confirmedStatus === "Cancelled"
                          ? "cancelled"
                          : "pending"
                    }
                  >
                    {confirmedStatus === "Cancelled" ? (
                      <XCircle aria-hidden />
                    ) : confirmedStatus === "Confirmed" ||
                      confirmedStatus === "Completed" ? (
                      <CheckCircle2 aria-hidden />
                    ) : (
                      <ShieldCheck aria-hidden />
                    )}
                    <div>
                      <strong>Appointment Request Received</strong>
                      <small>
                        Ref: {confirmed.refId} ·{" "}
                        {confirmedStatus === "Requested" ||
                        confirmedStatus === "Scheduled"
                          ? "Awaiting clinic approval"
                          : `Current status: ${confirmedStatusMeta.label}`}
                      </small>
                    </div>
                  </div>
                )}

                {confirmed && (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                    <span
                      className="appt-status-pill"
                      data-tone={confirmedStatusMeta.tone}
                    >
                      {confirmedStatusMeta.label}
                    </span>
                    <span
                      style={{
                        fontFamily: "var(--font-mono, monospace)",
                        fontSize: "12px",
                        fontWeight: 700,
                        color: "var(--brand-emerald)",
                      }}
                    >
                      {confirmed.refId}
                    </span>
                  </div>
                )}

                {/* Ticket Key-Value Grid */}
                <dl className="appt-summary">
                  <div>
                    <dt>
                      <User aria-hidden /> Patient
                    </dt>
                    <dd>
                      {confirmed?.fullName || draft.fullName.trim() ? (
                        <>
                          {confirmed?.fullName ?? draft.fullName.trim()}
                          {(confirmed?.age || draft.age) && (
                            <span className="appt-muted">
                              {" "}
                              ({confirmed?.age || draft.age} yrs
                              {(confirmed?.gender || draft.gender) &&
                                ` · ${confirmed?.gender || draft.gender}`}
                              )
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="appt-muted">Enter in step 03</span>
                      )}
                    </dd>
                  </div>

                  <div>
                    <dt>Health Concern</dt>
                    <dd>
                      {confirmed?.concernTitle ?? selectedConcern.title}
                      <span className="appt-muted">
                        {" "}
                        ·{" "}
                        {(confirmed?.visitType ?? draft.visitType) === "new"
                          ? "New"
                          : "Follow-up"}{" "}
                        · {confirmed?.patientGroup ?? draft.patientGroup}
                      </span>
                    </dd>
                  </div>

                  <div>
                    <dt>
                      <Calendar aria-hidden /> Requested Date
                    </dt>
                    <dd>{confirmedDateDisplay}</dd>
                  </div>

                  <div>
                    <dt>
                      <Clock aria-hidden /> Requested Time
                    </dt>
                    <dd>
                      {confirmedTimeDisplay}
                      <span className="appt-muted">
                        {" "}
                        · {confirmed?.sessionName ?? selectedSession.name} (
                        {durationLabel})
                      </span>
                    </dd>
                  </div>

                  {(confirmedLive?.rejectReason || confirmedLive?.cancelReason) && (
                    <div>
                      <dt>Clinic Note / Reason</dt>
                      <dd className="appt-address-line">
                        {confirmedLive.rejectReason ?? confirmedLive.cancelReason}
                      </dd>
                    </div>
                  )}

                  <div>
                    <dt>
                      <MapPin aria-hidden /> Clinic
                    </dt>
                    <dd className="appt-address-line">
                      Near Mayani Chowk, Chandreshnagar Main Rd, Rajkot
                    </dd>
                  </div>
                </dl>

                {/* Confirmed Receipt Actions */}
                {confirmed ? (
                  <div className="appt-pass-actions">
                    <button
                      type="button"
                      onClick={() => handleCopyReference(confirmed.refId)}
                      className="appt-btn-primary appt-full"
                    >
                      {copiedRef ? <Check aria-hidden /> : <Copy aria-hidden />}
                      <span>
                        {copiedRef
                          ? `Copied ${confirmed.refId}!`
                          : "Copy Reference"}
                      </span>
                    </button>

                    <div className="appt-util-grid">
                      <button
                        type="button"
                        onClick={() =>
                          downloadIcsFile(
                            confirmed,
                            confirmedDateIso,
                            confirmedSlotMin,
                          )
                        }
                        className="appt-util-btn"
                      >
                        <CalendarPlus aria-hidden />
                        <span>Add to Calendar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintSlipRefId(confirmed.refId)}
                        className="appt-util-btn"
                      >
                        <Printer aria-hidden />
                        <span>Print Slip</span>
                      </button>
                    </div>

                    <Link href="/" className="appt-home-link">
                      <Home style={{ width: 14, height: 14 }} aria-hidden />
                      <span>Back to Home</span>
                    </Link>

                    <button
                      type="button"
                      onClick={resetForm}
                      className="appt-reset-link"
                    >
                      <RotateCcw aria-hidden />
                      <span>Submit another request</span>
                    </button>

                    <p className="appt-disclaimer">
                      Your request is saved with status{" "}
                      <strong>{confirmedStatusMeta.label}</strong> and sent to
                      the clinic desk for approval. Please wait for confirmation
                      before visiting.
                    </p>
                  </div>
                ) : (
                  <p className="appt-disclaimer">
                    Slot availability updates live from the clinic schedule.
                    Submitting creates a pending request awaiting clinic
                    approval.
                  </p>
                )}

                <i className="appt-perf" aria-hidden />
              </div>

              {/* My Appointments (current browser only — privacy safe) */}
              {history.length > 0 && (
                <div className="appt-history" aria-label="My appointment requests">
                  <div className="appt-history-head">
                    <span>My Appointments</span>
                    <strong>{history.length}</strong>
                  </div>
                  {historyFeedback && (
                    <p
                      role="status"
                      style={{
                        fontSize: "11.5px",
                        fontWeight: 700,
                        color: "var(--brand-emerald)",
                      }}
                    >
                      {historyFeedback}
                    </p>
                  )}
                  <ul>
                    {history.map((item) => {
                      const live = liveStatusMap.get(item.refId);
                      const status: AppointmentStatus = live?.status ?? "Requested";
                      const meta = formatPublicStatusLabel(status);
                      const dateText = live
                        ? formatIsoShortLabel(live.date)
                        : item.dateLabel;
                      const timeText = live
                        ? timeLabel(hhmmToMinute(live.time))
                        : item.slotLabel;
                      const canCancel =
                        Boolean(live) &&
                        (status === "Requested" ||
                          status === "Scheduled" ||
                          status === "Confirmed");
                      const isConfirming = confirmCancelRefId === item.refId;
                      const isExpanded = expandedHistoryId === item.refId;
                      const isCancelled =
                        status === "Cancelled" || status === "No Show";
                      const progressRank =
                        status === "Completed"
                          ? 4
                          : status === "In Consultation" ||
                              status === "Checked In" ||
                              status === "Waiting"
                            ? 3
                            : status === "Confirmed"
                              ? 2
                              : 1;
                      const wasRescheduled = Boolean(
                        live?.originalDate &&
                          live?.originalTime &&
                          (live.originalDate !== live.date ||
                            live.originalTime !== live.time),
                      );
                      const publicSteps = [
                        { id: 1, label: "Requested" },
                        { id: 2, label: "Confirmed" },
                        { id: 3, label: "In Queue" },
                        { id: 4, label: "Completed" },
                      ];

                      return (
                        <li key={item.refId} style={{ alignItems: "flex-start" }}>
                          <div className="appt-history-card">
                            <div className="appt-history-top">
                              <button
                                type="button"
                                onClick={() => setConfirmed(item)}
                                className="appt-history-item"
                              >
                                <strong>
                                  {item.refId} · {item.fullName}
                                </strong>
                                <small>
                                  {dateText} · {timeText}
                                </small>
                              </button>
                              <button
                                type="button"
                                onClick={() => removeHistoryItem(item.refId)}
                                className="appt-history-del"
                                aria-label={`Remove saved request ${item.refId}`}
                              >
                                <Trash2 aria-hidden />
                              </button>
                            </div>

                            <div className="appt-history-top">
                              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                <span
                                  className="appt-status-pill"
                                  data-tone={meta.tone}
                                >
                                  {meta.label}
                                </span>
                                {live?.tokenNumber !== null &&
                                  live?.tokenNumber !== undefined && (
                                    <span className="appt-token-chip">
                                      <Hash style={{ width: 10, height: 10, marginRight: 2 }} aria-hidden />
                                      Token #{String(live.tokenNumber).padStart(2, "0")}
                                    </span>
                                  )}
                              </div>
                            </div>

                            {/* Status Progress Indicator */}
                            <div
                              className="appt-status-track"
                              aria-label={`Appointment status progress: ${meta.label}`}
                            >
                              {publicSteps.map((st) => (
                                <div
                                  key={st.id}
                                  className="appt-status-step"
                                  data-done={!isCancelled && progressRank >= st.id}
                                  data-cancelled={isCancelled && st.id === 1}
                                >
                                  <i className="appt-status-step-bar" aria-hidden />
                                  <span>{isCancelled && st.id === 1 ? meta.label.split(" ")[0] : st.label}</span>
                                </div>
                              ))}
                            </div>

                            {/* Original vs Rescheduled Timing */}
                            {wasRescheduled && live?.originalDate && live?.originalTime && (
                              <small style={{ color: "#3730a3", fontWeight: 600 }}>
                                Originally requested:{" "}
                                <span style={{ textDecoration: "line-through" }}>
                                  {formatIsoShortLabel(live.originalDate)} ·{" "}
                                  {timeLabel(hhmmToMinute(live.originalTime))}
                                </span>{" "}
                                → Updated: {dateText} · {timeText}
                              </small>
                            )}

                            {live?.suggestedDate && live?.suggestedTime && status === "Requested" && (
                              <small style={{ color: "#1e40af", fontWeight: 600 }}>
                                Clinic suggested: {formatIsoShortLabel(live.suggestedDate)} at{" "}
                                {timeLabel(hhmmToMinute(live.suggestedTime))}
                              </small>
                            )}

                            {live?.patientMessage && (
                              <small style={{ color: "#164f38", fontWeight: 600 }}>
                                {live.patientMessage}
                              </small>
                            )}

                            {(live?.rejectReason || live?.cancelReason) && !live?.patientMessage && (
                              <small style={{ color: "#991b1b" }}>
                                {live.rejectReason ?? live.cancelReason}
                              </small>
                            )}

                            {/* Action Row: Print Slip, Add to Calendar, History, Cancel */}
                            <div className="appt-history-actions-row">
                              <button
                                type="button"
                                onClick={() => setPrintSlipRefId(item.refId)}
                                className="appt-history-action-btn"
                              >
                                <Printer style={{ width: 11, height: 11 }} aria-hidden />
                                <span>Print Slip</span>
                              </button>

                              {status === "Confirmed" && live && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    downloadIcsFile(
                                      item,
                                      live.date,
                                      hhmmToMinute(live.time),
                                    )
                                  }
                                  className="appt-history-action-btn"
                                >
                                  <CalendarPlus style={{ width: 11, height: 11 }} aria-hidden />
                                  <span>Add to Calendar</span>
                                </button>
                              )}

                              {live && live.publicHistory.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedHistoryId(isExpanded ? null : item.refId)
                                  }
                                  className="appt-history-action-btn"
                                >
                                  {isExpanded ? (
                                    <ChevronUp style={{ width: 11, height: 11 }} aria-hidden />
                                  ) : (
                                    <ChevronDown style={{ width: 11, height: 11 }} aria-hidden />
                                  )}
                                  <span>Status History</span>
                                </button>
                              )}

                              {canCancel && !isConfirming && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelRefId(item.refId)}
                                  className="appt-history-cancel-btn"
                                >
                                  <XCircle style={{ width: 11, height: 11 }} aria-hidden />
                                  <span>Cancel</span>
                                </button>
                              )}
                            </div>

                            {/* Patient-Visible Status History (No Internal Remarks) */}
                            {isExpanded && live && (
                              <div className="appt-public-timeline">
                                {live.publicHistory.map((ev, idx) => (
                                  <div key={`${ev.at}-${idx}`} className="appt-public-timeline-item">
                                    <strong>{ev.action}</strong>
                                    {ev.previousDate && ev.previousTime && ev.newDate && ev.newTime && (
                                      <span>
                                        {formatIsoShortLabel(ev.previousDate)} {timeLabel(hhmmToMinute(ev.previousTime))} →{" "}
                                        {formatIsoShortLabel(ev.newDate)} {timeLabel(hhmmToMinute(ev.newTime))}
                                      </span>
                                    )}
                                    {ev.message && <span>{ev.message}</span>}
                                    <small>
                                      {new Intl.DateTimeFormat("en-IN", {
                                        timeZone: "Asia/Kolkata",
                                        day: "2-digit",
                                        month: "short",
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      }).format(new Date(ev.at))}
                                    </small>
                                  </div>
                                ))}
                              </div>
                            )}

                            {isConfirming && (
                              <div className="appt-confirm-inline">
                                <span>Cancel {item.refId}?</span>
                                <div className="appt-confirm-inline-actions">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmCancelRefId(null)}
                                    className="appt-util-btn"
                                    style={{ minHeight: 26, fontSize: 11, padding: "2px 8px" }}
                                  >
                                    Keep
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleCancelOnlineRequest(item.refId)}
                                    className="appt-history-cancel-btn"
                                  >
                                    Confirm Cancel
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </aside>
          </div>
        </div>
      </div>

      {/* Privacy-Safe Public Appointment Slip Print Preview */}
      {printSlipRefId && (() => {
        const slipData = getPublicAppointmentSlipRecord(
          history.map((h) => h.refId),
          printSlipRefId,
        );
        if (!slipData) return null;
        return (
          <PublicSlipPrintModal
            appointment={slipData.appointment}
            tokenNumber={slipData.tokenNumber}
            onClose={() => setPrintSlipRefId(null)}
          />
        );
      })()}
    </main>
  );
}
