"use client";

import {
  Clock,
  Coffee,
  Maximize2,
  Minimize2,
  Repeat,
  Settings2,
  Stethoscope,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  buildPublicDisplaySnapshot,
  getAnnouncementEventKey,
  getDisplayPrefsServerSnapshot,
  playNotificationChime,
  readDisplayPrefs,
  speakTokenAnnouncement,
  subscribeDisplayPrefs,
  unlockDisplayAudio,
  writeDisplayPrefs,
  type AnnouncementLanguage,
} from "@/lib/admin-display";
import {
  formatDurationLabel,
  getBaseConsultDurationMins,
  getKolkataDateISO,
  isTokenOnDate,
} from "@/lib/admin-queue";
import {
  getClinicStoreServerSnapshot,
  getClinicStoreSnapshot,
  subscribeClinicStore,
} from "@/lib/admin-store";
import {
  getAvailabilityConfigServerSnapshot,
  getEffectiveSessionsForDate,
  getKolkataTodayInfo,
  readAvailabilityConfig,
  subscribeAvailabilityConfig,
} from "@/lib/clinic-availability";
import { clinic } from "@/lib/clinic-data";
import { TvDisplaySettingsDrawer } from "./TvDisplaySettingsDrawer";

function formatClockIST(ms: number): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  })
    .format(new Date(ms))
    .toUpperCase();
}

function formatDateIST(ms: number): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(ms));
}

type SpecialState =
  | "calling"
  | "in-consultation"
  | "on-break"
  | "unavailable"
  | "closed"
  | "waiting-first"
  | "no-waiting";

/**
 * Standalone fullscreen hospital-grade TV waiting room display.
 * STRICT PRIVACY: Renders ONLY token numbers, statuses, and public clinic notices.
 * Zero patient names, phone numbers, photos, IDs, complaints, or medical notes.
 */
export function TvDisplayClient() {
  const store = useSyncExternalStore(
    subscribeClinicStore,
    getClinicStoreSnapshot,
    getClinicStoreServerSnapshot,
  );
  const prefs = useSyncExternalStore(
    subscribeDisplayPrefs,
    readDisplayPrefs,
    getDisplayPrefsServerSnapshot,
  );
  const availability = useSyncExternalStore(
    subscribeAvailabilityConfig,
    readAvailabilityConfig,
    getAvailabilityConfigServerSnapshot,
  );

  // Client-safe live clock
  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    const boot = window.setTimeout(() => setNowMs(Date.now()), 0);
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearTimeout(boot);
      window.clearInterval(id);
    };
  }, []);

  const [soundEnabled, setSoundEnabled] = useState(false);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [highlightPulseKey, setHighlightPulseKey] = useState<string | null>(null);

  // Suppress duplicate announcements on initial load, refresh, or unrelated syncs
  const initializedAnnouncementRef = useRef(false);
  const lastAnnouncedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // ignore fullscreen restrictions
    }
  };

  const todayISO = useMemo(
    () => (nowMs !== null ? getKolkataDateISO(nowMs) : ""),
    [nowMs],
  );

  const todaysTokens = useMemo(() => {
    if (!store || !todayISO) return [];
    return store.queueTokens.filter((t) => isTokenOnDate(t, todayISO));
  }, [store, todayISO]);

  const baseConsult = useMemo(
    () =>
      getBaseConsultDurationMins(
        store?.queueTokens ?? [],
        availability.slotSettings.slotDurationMins,
      ),
    [store, availability.slotSettings.slotDurationMins],
  );

  const snapshot = useMemo(
    () =>
      buildPublicDisplaySnapshot(
        todaysTokens,
        baseConsult.mins,
        prefs.upcomingCount,
      ),
    [todaysTokens, baseConsult.mins, prefs.upcomingCount],
  );

  const activeRawToken = useMemo(
    () =>
      todaysTokens.find((t) => t.status === "Called") ??
      todaysTokens.find((t) => t.status === "In Consultation") ??
      null,
    [todaysTokens],
  );

  const announcementEventKey = useMemo(
    () => getAnnouncementEventKey(activeRawToken),
    [activeRawToken],
  );

  // Play chime + SpeechSynthesis ONLY on genuinely new Call Next / Recall events
  useEffect(() => {
    if (!initializedAnnouncementRef.current) {
      // On first mount/refresh, record whatever is currently called WITHOUT replaying it
      if (store !== null && nowMs !== null) {
        initializedAnnouncementRef.current = true;
        lastAnnouncedKeyRef.current = announcementEventKey;
      }
      return;
    }

    if (!announcementEventKey || announcementEventKey === lastAnnouncedKeyRef.current) {
      return;
    }
    lastAnnouncedKeyRef.current = announcementEventKey;

    const timer = window.setTimeout(() => {
      setHighlightPulseKey(announcementEventKey);
    }, 0);

    if (soundEnabled && !muted && activeRawToken) {
      void (async () => {
        if (prefs.chimeEnabled) {
          await playNotificationChime(prefs.volume);
        }
        if (prefs.voiceEnabled) {
          window.setTimeout(() => {
            speakTokenAnnouncement(
              activeRawToken.tokenNumber,
              prefs.language,
              prefs.volume,
              prefs.roomLabel,
            );
          }, 480);
        }
      })();
    }

    return () => window.clearTimeout(timer);
  }, [
    announcementEventKey,
    store,
    nowMs,
    soundEnabled,
    muted,
    activeRawToken,
    prefs.chimeEnabled,
    prefs.voiceEnabled,
    prefs.volume,
    prefs.language,
    prefs.roomLabel,
  ]);

  const handleEnableSound = () => {
    unlockDisplayAudio();
    setSoundEnabled(true);
    setMuted(false);
    void playNotificationChime(prefs.volume);
  };

  const handleRepeatAnnouncement = () => {
    if (!snapshot.activeToken) return;
    unlockDisplayAudio();
    if (!soundEnabled) setSoundEnabled(true);
    if (muted) setMuted(false);
    void (async () => {
      if (prefs.chimeEnabled) {
        await playNotificationChime(prefs.volume);
      }
      if (prefs.voiceEnabled) {
        window.setTimeout(() => {
          speakTokenAnnouncement(
            snapshot.activeToken!.tokenNumber,
            prefs.language,
            prefs.volume,
            prefs.roomLabel,
          );
        }, 420);
      }
    })();
  };

  const isDark = prefs.theme === "dark";
  const onBreak = Boolean(store?.doctorBreak?.onBreak);

  const clinicStatus = useMemo<{
    state: SpecialState;
    label: string;
    dotColor: string;
    badgeCls: string;
  }>(() => {
    if (availability.temporary.emergencyLeave) {
      return {
        state: "unavailable",
        label: "Doctor Unavailable",
        dotColor: "#ef4444",
        badgeCls: isDark
          ? "border-red-400/40 bg-red-500/20 text-red-100"
          : "border-red-200 bg-red-50 text-red-800",
      };
    }
    if (onBreak) {
      return {
        state: "on-break",
        label: "Doctor On Break",
        dotColor: "#f59e0b",
        badgeCls: isDark
          ? "border-amber-300/40 bg-amber-400/20 text-amber-100"
          : "border-amber-200 bg-amber-50 text-amber-900",
      };
    }
    if (snapshot.activeToken?.status === "Called") {
      return {
        state: "calling",
        label: "Calling Next Token",
        dotColor: "#38bdf8",
        badgeCls: isDark
          ? "border-sky-300/40 bg-sky-400/20 text-sky-100"
          : "border-sky-200 bg-sky-50 text-sky-900",
      };
    }
    if (snapshot.activeToken?.status === "In Consultation") {
      return {
        state: "in-consultation",
        label: "In Consultation",
        dotColor: "#10b981",
        badgeCls: isDark
          ? "border-emerald-300/40 bg-emerald-400/20 text-emerald-100"
          : "border-emerald-200 bg-emerald-50 text-emerald-900",
      };
    }
    if (todayISO && nowMs !== null) {
      if (availability.temporary.closedTodayDate === todayISO) {
        return {
          state: "closed",
          label: "Clinic Closed",
          dotColor: "#94a3b8",
          badgeCls: isDark
            ? "border-white/25 bg-white/10 text-white/90"
            : "border-slate-200 bg-slate-100 text-slate-700",
        };
      }
      const sessions = getEffectiveSessionsForDate(todayISO, availability);
      const info = getKolkataTodayInfo(nowMs);
      const inHours = sessions.some(
        (s) => info.minute >= s.start && info.minute < s.end,
      );
      if (!inHours && snapshot.totalWaiting === 0) {
        return {
          state: "closed",
          label: "Clinic Closed",
          dotColor: "#94a3b8",
          badgeCls: isDark
            ? "border-white/25 bg-white/10 text-white/90"
            : "border-slate-200 bg-slate-100 text-slate-700",
        };
      }
    }
    if (!snapshot.hasAnyTokenToday) {
      return {
        state: "waiting-first",
        label: "Available",
        dotColor: "#10b981",
        badgeCls: isDark
          ? "border-emerald-300/40 bg-emerald-400/20 text-emerald-100"
          : "border-emerald-200 bg-emerald-50 text-emerald-900",
      };
    }
    return {
      state: "no-waiting",
      label: "Available",
      dotColor: "#10b981",
      badgeCls: isDark
        ? "border-emerald-300/40 bg-emerald-400/20 text-emerald-100"
        : "border-emerald-200 bg-emerald-50 text-emerald-900",
    };
  }, [availability, onBreak, snapshot, todayISO, nowMs, isDark]);

  const footerItems =
    prefs.footerMessages.length > 0
      ? prefs.footerMessages
      : ["Welcome to Aastha Clinic"];
  const marqueeLoop = [...footerItems, ...footerItems];

  return (
    <div
      className={`fixed inset-0 flex h-screen w-screen flex-col overflow-hidden select-none ${
        isDark
          ? "bg-[#022c1f] text-white"
          : "bg-[#f3f7f5] text-[#0f241d]"
      }`}
    >
      {/* 1. TOP HEADER */}
      <header
        className={`flex shrink-0 items-center justify-between gap-4 border-b px-[clamp(1.25rem,3vw,3.5rem)] py-[clamp(0.75rem,1.6vh,1.5rem)] ${
          isDark
            ? "border-emerald-800/70 bg-[#011f16]"
            : "border-[#035a3e] bg-[#023b29] text-white"
        }`}
      >
        {/* Clinic Brand */}
        <div className="flex min-w-0 items-center gap-[clamp(0.75rem,1.4vw,1.5rem)]">
          <div className="grid shrink-0 place-items-center rounded-2xl bg-white p-1.5 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/aastha-clinic-icon.png"
              alt="Aastha Clinic"
              className="size-[clamp(2.4rem,4.5vh,4.25rem)] object-contain"
            />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-[clamp(1.35rem,2.6vw,2.75rem)] font-bold leading-tight tracking-[-0.02em] text-white">
              Aastha Clinic
              <span
                className="ml-3 font-semibold text-emerald-200"
                style={{ fontFamily: "var(--font-anek-gujarati-brand), sans-serif" }}
              >
                આસ્થા ક્લીનીક
              </span>
            </h1>
            <p className="truncate text-[clamp(0.85rem,1.35vw,1.4rem)] font-medium text-emerald-100/90">
              {clinic.doctor} – {clinic.degree}
            </p>
          </div>
        </div>

        {/* Status + Live Digital Clock */}
        <div className="flex shrink-0 items-center gap-[clamp(1rem,2vw,2.5rem)]">
          <span
            className={`hidden items-center gap-2 rounded-full border px-4 py-1.5 text-[clamp(0.8rem,1.15vw,1.15rem)] font-semibold sm:inline-flex ${
              isDark
                ? clinicStatus.badgeCls
                : "border-white/25 bg-white/15 text-white"
            }`}
          >
            <span
              className="size-2.5 rounded-full"
              style={{ backgroundColor: clinicStatus.dotColor }}
              aria-hidden="true"
            />
            {clinicStatus.label}
          </span>

          <div className="text-right tabular-nums">
            <p className="flex items-center justify-end gap-2 font-mono text-[clamp(1.25rem,2.4vw,2.5rem)] font-bold leading-none text-white">
              <Clock className="size-[clamp(1rem,1.8vw,1.85rem)] text-emerald-300" aria-hidden="true" />
              {nowMs !== null ? formatClockIST(nowMs) : "--:--:--"}
            </p>
            <p className="mt-1 text-[clamp(0.75rem,1.05vw,1.05rem)] font-medium text-emerald-100/85">
              {nowMs !== null ? formatDateIST(nowMs) : "Loading date..."}
            </p>
          </div>
        </div>
      </header>

      {/* 2. SUBTLE UTILITY & AUDIO CONTROL BAR */}
      <div
        className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-[clamp(1.25rem,3vw,3.5rem)] py-2 text-[clamp(0.75rem,0.95vw,0.95rem)] ${
          isDark
            ? "border-emerald-900 bg-[#02241a] text-emerald-100/80"
            : "border-[#dce7e2] bg-white text-[#475458]"
        }`}
      >
        <div className="flex items-center gap-2 font-medium">
          <span>Waiting Room Live Display</span>
          <span aria-hidden="true" className="opacity-40">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#10b981]">
            <span className="size-2 animate-pulse rounded-full bg-[#10b981]" />
            Live Sync Active
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!soundEnabled ? (
            <button
              type="button"
              onClick={handleEnableSound}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#046c4b] px-3 py-1 font-semibold text-white transition-colors hover:bg-[#035a3e]"
            >
              <Volume2 className="size-3.5" aria-hidden="true" />
              Enable Sound
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium transition-colors ${
                muted
                  ? "border-amber-400/50 bg-amber-500/15 text-amber-700 dark:text-amber-200"
                  : isDark
                    ? "border-emerald-700 bg-emerald-900/50 text-emerald-100 hover:bg-emerald-800/60"
                    : "border-[#d5dcdf] bg-white text-[#2c383b] hover:bg-[#f4f7f6]"
              }`}
            >
              {muted ? (
                <VolumeX className="size-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="size-3.5" aria-hidden="true" />
              )}
              {muted ? "Muted" : "Sound On"}
            </button>
          )}

          {snapshot.activeToken && (
            <button
              type="button"
              onClick={handleRepeatAnnouncement}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium transition-colors ${
                isDark
                  ? "border-emerald-700 bg-emerald-900/50 text-emerald-100 hover:bg-emerald-800/60"
                  : "border-[#d5dcdf] bg-white text-[#2c383b] hover:bg-[#f4f7f6]"
              }`}
            >
              <Repeat className="size-3.5" aria-hidden="true" />
              Repeat
            </button>
          )}

          <select
            aria-label="Announcement language"
            value={prefs.language}
            onChange={(e) =>
              writeDisplayPrefs({
                ...prefs,
                language: e.target.value as AnnouncementLanguage,
              })
            }
            className={`cursor-pointer rounded-lg border px-2 py-1 font-medium focus:outline-none ${
              isDark
                ? "border-emerald-700 bg-[#023b29] text-white"
                : "border-[#d5dcdf] bg-white text-[#2c383b]"
            }`}
          >
            <option value="en">EN</option>
            <option value="gu">GU</option>
            <option value="hi">HI</option>
          </select>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Display settings"
            className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 font-medium transition-colors ${
              isDark
                ? "border-emerald-700 bg-emerald-900/50 text-emerald-100 hover:bg-emerald-800/60"
                : "border-[#d5dcdf] bg-white text-[#2c383b] hover:bg-[#f4f7f6]"
            }`}
          >
            <Settings2 className="size-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Settings</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Toggle fullscreen"
            className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 font-medium transition-colors ${
              isDark
                ? "border-emerald-700 bg-emerald-900/50 text-emerald-100 hover:bg-emerald-800/60"
                : "border-[#d5dcdf] bg-white text-[#2c383b] hover:bg-[#f4f7f6]"
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="size-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="size-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* 3. MAIN 16:9 STAGE: NOW SERVING (Left 58%) + UPCOMING TOKENS (Right 42%) */}
      <main className="grid min-h-0 flex-1 grid-cols-1 gap-[clamp(1rem,2.2vw,2.75rem)] p-[clamp(1rem,2.5vw,3rem)] lg:grid-cols-12">
        {/* NOW SERVING DOMINANT PANEL */}
        <section
          aria-label="Now serving"
          className={`relative flex flex-col items-center justify-center rounded-3xl border-2 p-[clamp(1.5rem,3vw,3.5rem)] text-center shadow-lg lg:col-span-7 ${
            snapshot.activeToken?.status === "Called" &&
            highlightPulseKey === announcementEventKey
              ? "tv-token-highlight"
              : ""
          } ${
            isDark
              ? "border-emerald-500/40 bg-gradient-to-b from-[#043d2b] to-[#022a1e]"
              : "border-[#046c4b]/25 bg-white"
          }`}
        >
          {clinicStatus.state === "unavailable" ||
          clinicStatus.state === "closed" ||
          clinicStatus.state === "on-break" ? (
            <div className="max-w-2xl space-y-[clamp(0.85rem,2vh,1.75rem)]">
              <div
                className={`mx-auto grid size-[clamp(4.5rem,10vh,7.5rem)] place-items-center rounded-3xl ${
                  clinicStatus.state === "on-break"
                    ? isDark
                      ? "bg-amber-400/20 text-amber-200"
                      : "bg-amber-50 text-amber-600"
                    : isDark
                      ? "bg-white/10 text-emerald-100"
                      : "bg-[#edf6f2] text-[#046c4b]"
                }`}
              >
                {clinicStatus.state === "on-break" ? (
                  <Coffee className="size-[clamp(2.2rem,5vh,3.75rem)]" aria-hidden="true" />
                ) : (
                  <Stethoscope className="size-[clamp(2.2rem,5vh,3.75rem)]" aria-hidden="true" />
                )}
              </div>
              <h2 className="text-[clamp(2rem,4.2vw,4.5rem)] font-bold tracking-[-0.025em]">
                {clinicStatus.state === "on-break"
                  ? "Doctor is on a Short Break"
                  : clinicStatus.state === "unavailable"
                    ? "Doctor Temporarily Unavailable"
                    : "Clinic Closed"}
              </h2>
              <p
                className={`text-[clamp(1rem,1.8vw,1.85rem)] font-medium ${
                  isDark ? "text-emerald-100/80" : "text-[#4a6159]"
                }`}
              >
                {clinicStatus.state === "on-break"
                  ? "Consultations will resume shortly. Please remain seated in the waiting area."
                  : clinicStatus.state === "unavailable"
                    ? "Please contact the reception desk for updated consultation timings."
                    : `${clinic.weekdays} · ${clinic.sunday}`}
              </p>
            </div>
          ) : snapshot.activeToken ? (
            <>
              <p
                className={`text-[clamp(1.25rem,2.4vw,2.6rem)] font-bold uppercase tracking-[0.22em] ${
                  isDark ? "text-emerald-300" : "text-[#046c4b]"
                }`}
              >
                Now Serving
              </p>

              <p
                className={`my-[clamp(0.4rem,1.5vh,1.25rem)] font-mono text-[clamp(6.5rem,17vw,17rem)] font-black leading-[0.95] tracking-[0.04em] tabular-nums ${
                  isDark ? "text-white" : "text-[#023b29]"
                }`}
              >
                {snapshot.activeToken.label}
              </p>

              <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
                <span
                  className={`inline-flex items-center gap-2 rounded-full border-2 px-[clamp(1rem,2vw,2rem)] py-2 text-[clamp(0.95rem,1.6vw,1.65rem)] font-bold uppercase tracking-wide ${
                    snapshot.activeToken.status === "Called"
                      ? isDark
                        ? "border-sky-300 bg-sky-400/20 text-sky-100"
                        : "border-sky-500 bg-sky-50 text-sky-900"
                      : isDark
                        ? "border-emerald-300 bg-emerald-400/20 text-emerald-100"
                        : "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                  }`}
                >
                  <span
                    className={`size-3 rounded-full ${
                      snapshot.activeToken.status === "Called"
                        ? "animate-ping bg-sky-500"
                        : "bg-[#10b981]"
                    }`}
                  />
                  {snapshot.activeToken.status === "Called"
                    ? "Calling Now"
                    : "In Consultation"}
                </span>

                <span
                  className={`rounded-full border px-[clamp(1rem,1.8vw,1.75rem)] py-2 text-[clamp(0.95rem,1.5vw,1.55rem)] font-semibold ${
                    isDark
                      ? "border-emerald-600/60 bg-[#022c1f] text-emerald-100"
                      : "border-[#d5e4de] bg-[#f4f9f7] text-[#1f3d33]"
                  }`}
                >
                  {prefs.roomLabel}
                </span>
              </div>

              <p
                className={`mt-[clamp(0.85rem,2vh,1.75rem)] text-[clamp(0.95rem,1.5vw,1.5rem)] font-medium ${
                  isDark ? "text-emerald-100/80" : "text-[#4a6159]"
                }`}
              >
                {snapshot.activeToken.status === "Called"
                  ? "Please proceed to the consultation room"
                  : "Consultation in progress — thank you for waiting"}
              </p>
            </>
          ) : (
            <div className="max-w-2xl space-y-[clamp(0.75rem,1.8vh,1.5rem)]">
              <div
                className={`mx-auto grid size-[clamp(4.5rem,10vh,7.5rem)] place-items-center rounded-3xl ${
                  isDark
                    ? "bg-emerald-500/20 text-emerald-200"
                    : "bg-[#edf6f2] text-[#046c4b]"
                }`}
              >
                <Stethoscope className="size-[clamp(2.2rem,5vh,3.75rem)]" aria-hidden="true" />
              </div>
              <h2 className="text-[clamp(2rem,4vw,4rem)] font-bold tracking-[-0.02em]">
                {snapshot.hasAnyTokenToday
                  ? snapshot.totalWaiting === 0
                    ? "No Patients Waiting"
                    : "Ready for Next Token"
                  : "Waiting for First Patient"}
              </h2>
              <p
                className={`text-[clamp(1rem,1.7vw,1.75rem)] font-medium ${
                  isDark ? "text-emerald-100/80" : "text-[#4a6159]"
                }`}
              >
                {snapshot.totalWaiting > 0
                  ? `${snapshot.totalWaiting} token${snapshot.totalWaiting === 1 ? "" : "s"} waiting in queue.`
                  : "Please collect a queue token from the reception desk."}
              </p>
            </div>
          )}
        </section>

        {/* UPCOMING TOKENS COLUMN */}
        <section
          aria-label="Upcoming tokens"
          className={`flex flex-col rounded-3xl border p-[clamp(1.25rem,2.4vw,2.5rem)] lg:col-span-5 ${
            isDark
              ? "border-emerald-700/60 bg-[#012217]"
              : "border-[#d4e3dc] bg-white shadow-sm"
          }`}
        >
          <div className="mb-[clamp(0.75rem,1.8vh,1.5rem)] flex items-baseline justify-between gap-2 border-b pb-3 border-current/10">
            <h2
              className={`text-[clamp(1.2rem,2.1vw,2.2rem)] font-bold tracking-[-0.015em] ${
                isDark ? "text-emerald-200" : "text-[#023b29]"
              }`}
            >
              Upcoming Tokens
            </h2>
            <span
              className={`text-[clamp(0.9rem,1.3vw,1.3rem)] font-semibold tabular-nums ${
                isDark ? "text-emerald-100/80" : "text-[#4a6159]"
              }`}
            >
              Total Waiting: <strong>{snapshot.totalWaiting}</strong>
            </span>
          </div>

          {snapshot.upcomingTokens.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-current/15 p-8 text-center">
              <p
                className={`text-[clamp(1.1rem,1.8vw,1.85rem)] font-semibold ${
                  isDark ? "text-emerald-100/85" : "text-[#475458]"
                }`}
              >
                No tokens waiting
              </p>
              <p
                className={`mt-1 text-[clamp(0.85rem,1.2vw,1.2rem)] ${
                  isDark ? "text-emerald-100/60" : "text-[#7a878a]"
                }`}
              >
                New tokens will appear here automatically.
              </p>
            </div>
          ) : (
            <ul className="grid flex-1 content-start gap-[clamp(0.55rem,1.3vh,1.1rem)]">
              {snapshot.upcomingTokens.map((tok, idx) => {
                const isNext = idx === 0;
                return (
                  <li
                    key={tok.id}
                    className={`flex items-center justify-between gap-4 rounded-2xl border-2 px-[clamp(1rem,2vw,2rem)] py-[clamp(0.65rem,1.5vh,1.3rem)] ${
                      isNext
                        ? isDark
                          ? "border-emerald-400 bg-emerald-500/20 text-white"
                          : "border-[#046c4b] bg-[#edf6f2] text-[#023b29]"
                        : isDark
                          ? "border-emerald-800/80 bg-[#023022] text-emerald-50"
                          : "border-[#e2eae6] bg-[#f9fbfa] text-[#162123]"
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <span
                        className={`font-mono text-[clamp(1.85rem,3.6vw,3.75rem)] font-extrabold leading-none tabular-nums ${
                          isNext
                            ? isDark
                              ? "text-emerald-200"
                              : "text-[#046c4b]"
                            : ""
                        }`}
                      >
                        {tok.label}
                      </span>
                      {isNext && (
                        <span
                          className={`rounded-md px-2.5 py-1 text-[clamp(0.7rem,0.95vw,0.95rem)] font-bold uppercase tracking-wider ${
                            isDark
                              ? "bg-emerald-400 text-[#022c1f]"
                              : "bg-[#046c4b] text-white"
                          }`}
                        >
                          Next
                        </span>
                      )}
                      {tok.isPriority && !isNext && (
                        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[clamp(0.65rem,0.85vw,0.85rem)] font-bold uppercase text-amber-800">
                          Priority
                        </span>
                      )}
                    </div>

                    {prefs.showWaitEstimates && (
                      <span
                        className={`text-right text-[clamp(0.85rem,1.3vw,1.35rem)] font-semibold tabular-nums ${
                          isDark ? "text-emerald-100/80" : "text-[#4a6159]"
                        }`}
                      >
                        ~{formatDurationLabel(tok.estimatedWaitMins)} est.
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>

      {/* 4. FOOTER SCROLLING ANNOUNCEMENT BAR */}
      <footer
        className={`shrink-0 overflow-hidden border-t py-[clamp(0.6rem,1.3vh,1.1rem)] ${
          isDark
            ? "border-emerald-800 bg-[#011b13] text-emerald-100"
            : "border-[#035a3e] bg-[#023b29] text-white"
        }`}
      >
        <div className="tv-marquee-track flex w-max items-center whitespace-nowrap">
          {marqueeLoop.map((msg, i) => (
            <span
              key={`${msg}-${i}`}
              className="inline-flex items-center gap-[clamp(1.25rem,2.5vw,2.75rem)] px-[clamp(1.25rem,2.5vw,2.75rem)] text-[clamp(0.95rem,1.5vw,1.55rem)] font-medium"
            >
              <span>{msg}</span>
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-emerald-400/70"
              />
            </span>
          ))}
        </div>
      </footer>

      {/* Display Settings Drawer */}
      <TvDisplaySettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onRequestFullscreen={toggleFullscreen}
        hideOpenLink
      />
    </div>
  );
}
