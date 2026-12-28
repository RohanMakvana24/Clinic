"use client";

import {
  useEffect,
  useMemo,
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
  Clock,
  Copy,
  MapPin,
  MessageCircle,
  Printer,
  RotateCcw,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import { editorial } from "@/app/fonts";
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
  area: string;
  note: string;
  hasReports: boolean;
  takesMedicines: boolean;
  message: string;
  dateIso: string;
  slotMinute: number;
};

type DateOption = {
  iso: string;
  weekdayIndex: number; // 0 = Monday ... 6 = Sunday (matches clinic-schedule.ts)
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
    cachedHistory = Array.isArray(parsed) ? parsed.slice(0, 6) : EMPTY_HISTORY;
    return cachedHistory;
  } catch {
    return EMPTY_HISTORY;
  }
}

function writeHistory(next: SavedRequest[]) {
  const trimmed = next.slice(0, 6);
  const raw = JSON.stringify(trimmed);
  cachedRaw = raw;
  cachedHistory = trimmed;
  try {
    window.localStorage.setItem(HISTORY_KEY, raw);
  } catch {
    // Ignore quota or private-browsing errors.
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

function generateRefId() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `AC-${suffix}`;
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
    "Hello Aastha Clinic, I would like to request an appointment.",
    req.refId ? `Reference: ${req.refId}` : "",
    `Patient: ${req.fullName}${req.age ? ` (${req.age} yrs)` : ""} · ${req.patientGroup}`,
    `Phone: ${req.phone}`,
    `Visit: ${req.visitType === "new" ? "New Consultation" : "Follow-up Visit"} — ${req.concernTitle}`,
    `Preferred slot: ${req.dateLabel}, ${req.slotLabel} (${req.sessionName})`,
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

function downloadIcsFile(item: SavedRequest) {
  const [y, m, d] = item.dateIso.split("-").map(Number);
  const durationMin = item.visitType === "new" ? 45 : 20;
  // Convert IST (UTC+05:30) to UTC for universally safe ICS timestamps.
  const startUtc = new Date(
    Date.UTC(y, m - 1, d, 0, item.slotMinute - 330),
  );
  const endUtc = new Date(startUtc.getTime() + durationMin * 60000);
  const fmt = (date: Date) =>
    date.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Aastha Clinic//Appointment Request//EN",
    "BEGIN:VEVENT",
    `UID:${item.refId}-${item.dateIso}@aastha-clinic`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(startUtc)}`,
    `DTEND:${fmt(endUtc)}`,
    `SUMMARY:Aastha Clinic — ${item.concernTitle} (Pending Confirmation)`,
    `LOCATION:${clinic.address}`,
    `DESCRIPTION:${item.message.replace(/\n/g, "\\n")}\\n\\nNote: Demo reminder — please confirm your slot directly with the clinic.`,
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
    slotMinute: 600, // 10:00 AM
    fullName: "",
    phone: "",
    age: "",
    area: "Rajkot",
    note: "",
    hasReports: false,
    takesMedicines: false,
  });
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState<SavedRequest | null>(null);
  const [copied, setCopied] = useState(false);

  const history = useSyncExternalStore(
    subscribeHistory,
    readHistory,
    () => EMPTY_HISTORY,
  );

  // Build upcoming 14-day schedule strictly on client to stay SSR-deterministic.
  useEffect(() => {
    const opts = buildDateOptions(Date.now());
    const initTimer = window.setTimeout(() => {
      setDateOptions(opts);
      if (opts[0]) {
        const firstSession = opts[0].sessions[0];
        setDraft((prev) => ({
          ...prev,
          dateIso: prev.dateIso || opts[0].iso,
          sessionName: firstSession.name,
          slotMinute: firstSession.start + 60 <= firstSession.end - 30
            ? firstSession.start + 60
            : firstSession.start,
        }));
      }
    }, 0);
    return () => window.clearTimeout(initTimer);
  }, []);

  const selectedDate = useMemo(
    () => dateOptions.find((d) => d.iso === draft.dateIso) ?? dateOptions[0],
    [dateOptions, draft.dateIso],
  );

  const availableSessions = selectedDate?.sessions ?? schedule.weekly[0];
  const selectedSession =
    availableSessions.find((s) => s.name === draft.sessionName) ??
    availableSessions[0];
  const slots = useMemo(
    () => buildSlotsForSession(selectedSession),
    [selectedSession],
  );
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
    const validSlot =
      draft.slotMinute >= matching.start && draft.slotMinute < matching.end
        ? draft.slotMinute
        : matching.start;
    setDraft((prev) => ({
      ...prev,
      dateIso: opt.iso,
      sessionName: matching.name,
      slotMinute: validSlot,
    }));
  };

  const selectSession = (session: Session) => {
    setDraft((prev) => ({
      ...prev,
      sessionName: session.name,
      slotMinute:
        prev.slotMinute >= session.start && prev.slotMinute < session.end
          ? prev.slotMinute
          : session.start,
    }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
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
    setError("");
    const refId = generateRefId();
    const dateLabel = selectedDate
      ? selectedDate.fullLabel
      : "Next available clinic day";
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
      area: draft.area.trim(),
      note: draft.note.trim(),
      hasReports: draft.hasReports,
      takesMedicines: draft.takesMedicines,
      message,
      dateIso: selectedDate?.iso ?? new Date().toISOString().slice(0, 10),
      slotMinute: draft.slotMinute,
    };

    setConfirmed(record);
    writeHistory([record, ...history]);
  };

  const handleCopy = async (text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        copyTextFallback(text);
      }
    } catch {
      copyTextFallback(text);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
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
  };

  const previewDateLabel = selectedDate
    ? `${selectedDate.dayShort}, ${selectedDate.dayNum} ${selectedDate.monthShort}`
    : "Choose a date";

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
                Choose your care area, pick a convenient morning or evening
                slot, and generate a ready-to-send appointment slip for{" "}
                {clinic.doctor}.
              </p>
              <p className="appt-head-meta">
                <span>{clinic.degree}</span>
                <span aria-hidden>·</span>
                <span>Mayani Chowk, Rajkot</span>
                <span aria-hidden>·</span>
                <span>Static request preview</span>
              </p>
            </div>
          </div>
        </header>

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
                      <span className="appt-label">Visit type</span>
                      <div className="appt-toggle-pair">
                        {(
                          [
                            {
                              id: "new",
                              title: "New consultation",
                              sub: "Detailed case-taking · 40–50 min",
                            },
                            {
                              id: "followup",
                              title: "Follow-up visit",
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
                      <span className="appt-label">Primary concern</span>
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
                          {schedule.scheduleVerified
                            ? "Live schedule"
                            : "Indicative timings · IST"}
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
                            aria-pressed={
                              selectedSession.name === session.name
                            }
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
                      <span className="appt-label">Preferred arrival time</span>
                      <div className="appt-slot-grid">
                        {slots.map((min) => (
                          <button
                            key={min}
                            type="button"
                            aria-pressed={draft.slotMinute === min}
                            onClick={() => setField("slotMinute", min)}
                            className="appt-slot-btn"
                          >
                            {timeLabel(min)}
                          </button>
                        ))}
                      </div>
                    </div>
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
                        <span>Age (optional)</span>
                        <input
                          type="number"
                          min={0}
                          max={120}
                          value={draft.age}
                          onChange={(e) => setField("age", e.target.value)}
                          placeholder="e.g. 28"
                        />
                      </label>
                      <label className="appt-field">
                        <span>Area / City</span>
                        <input
                          type="text"
                          value={draft.area}
                          onChange={(e) => setField("area", e.target.value)}
                          placeholder="e.g. Chandreshnagar, Rajkot"
                        />
                      </label>
                    </div>

                    <label className="appt-field">
                      <div className="appt-label-row">
                        <span>Brief symptoms or note (optional)</span>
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
                    <span>Prepare appointment slip</span>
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
                  READY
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

                {/* Live completeness progress */}
                {!confirmed && (
                  <div className="appt-progress">
                    <div className="appt-progress-row">
                      <span>Slip completeness</span>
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
                  <div className="appt-ref-banner" role="status">
                    <ShieldCheck aria-hidden />
                    <div>
                      <strong>Slip {confirmed.refId} prepared</strong>
                      <small>Saved on this device · Ready to send</small>
                    </div>
                  </div>
                )}

                {/* Ticket Key-Value Grid */}
                <dl className="appt-summary">
                  <div>
                    <dt>
                      <User aria-hidden /> Patient
                    </dt>
                    <dd>
                      {(confirmed?.fullName || draft.fullName.trim()) ? (
                        <>
                          {confirmed?.fullName ?? draft.fullName.trim()}
                          {(confirmed?.age || draft.age) && (
                            <span className="appt-muted">
                              {" "}
                              ({confirmed?.age || draft.age} yrs)
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="appt-muted">Enter in step 03</span>
                      )}
                    </dd>
                  </div>

                  <div>
                    <dt>Visit & Care</dt>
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
                      <Calendar aria-hidden /> Preferred Date
                    </dt>
                    <dd>{confirmed?.dateLabel ?? previewDateLabel}</dd>
                  </div>

                  <div>
                    <dt>
                      <Clock aria-hidden /> Preferred Slot
                    </dt>
                    <dd>
                      {confirmed?.slotLabel ?? timeLabel(draft.slotMinute)}
                      <span className="appt-muted">
                        {" "}
                        · {confirmed?.sessionName ?? selectedSession.name} (
                        {durationLabel})
                      </span>
                    </dd>
                  </div>

                  <div>
                    <dt>
                      <MapPin aria-hidden /> Clinic
                    </dt>
                    <dd className="appt-address-line">
                      Near Mayani Chowk, Chandreshnagar Main Rd, Rajkot
                    </dd>
                  </div>
                </dl>

                {/* Confirmed static actions */}
                {confirmed ? (
                  <div className="appt-pass-actions">
                    {clinic.whatsapp ? (
                      <a
                        href={`https://wa.me/${clinic.whatsapp}?text=${encodeURIComponent(confirmed.message)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="appt-btn-primary appt-full"
                      >
                        <MessageCircle aria-hidden />
                        <span>Send via WhatsApp</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleCopy(confirmed.message)}
                        className="appt-btn-primary appt-full"
                      >
                        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                        <span>
                          {copied
                            ? "Request message copied!"
                            : "Copy request message"}
                        </span>
                      </button>
                    )}

                    <div className="appt-util-grid">
                      <button
                        type="button"
                        onClick={() => downloadIcsFile(confirmed)}
                        className="appt-util-btn"
                      >
                        <CalendarPlus aria-hidden />
                        <span>Add to calendar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="appt-util-btn"
                      >
                        <Printer aria-hidden />
                        <span>Print slip</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={resetForm}
                      className="appt-reset-link"
                    >
                      <RotateCcw aria-hidden />
                      <span>Prepare another request</span>
                    </button>

                    <p className="appt-disclaimer">
                      Static preview · No online booking has been submitted.
                      Confirm your slot directly with the clinic.
                    </p>
                  </div>
                ) : (
                  <p className="appt-disclaimer">
                    Live preview updates as you select. Your request stays local
                    in this browser until you choose to copy or send it.
                  </p>
                )}

                <i className="appt-perf" aria-hidden />
              </div>

              {/* Saved recent requests history (localStorage) */}
              {history.length > 0 && (
                <div className="appt-history">
                  <div className="appt-history-head">
                    <span>Recent slips on this device</span>
                    <strong>{history.length}</strong>
                  </div>
                  <ul>
                    {history.map((item) => (
                      <li key={item.refId}>
                        <button
                          type="button"
                          onClick={() => setConfirmed(item)}
                          className="appt-history-item"
                        >
                          <div>
                            <strong>
                              {item.refId} · {item.fullName}
                            </strong>
                            <small>
                              {item.dateLabel} · {item.slotLabel}
                            </small>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeHistoryItem(item.refId)}
                          className="appt-history-del"
                          aria-label={`Remove saved slip ${item.refId}`}
                        >
                          <Trash2 aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>
          </div>
        </div>
      </div>
    </main>
  );
}
