"use client";
import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { clinic } from "@/lib/clinic-data";
import {
  FAQS,
  PATIENT_REVIEWS_ROW_1,
  PATIENT_REVIEWS_ROW_2,
} from "@/lib/site-copy";
import { SERVICES } from "@/lib/services-data";
import {
  schedule,
  sessionLabel,
  rajkotTime,
  type Schedule,
} from "@/lib/clinic-schedule";
import {
  getEffectiveSessionsForDate,
  getAvailabilityConfigServerSnapshot,
  readAvailabilityConfig,
  subscribeAvailabilityConfig,
  type ClinicAvailabilityConfig,
} from "@/lib/clinic-availability";
import { draftKey, parseDraft, type Draft } from "@/lib/site-draft";
const base = {
  clinic,
  FAQS,
  PATIENT_REVIEWS_ROW_1,
  PATIENT_REVIEWS_ROW_2,
  services: SERVICES,
  hours: schedule,
  announcement: "",
};
const Site = createContext(base);
export const useSite = () => useContext(Site);
export function useSchedule() {
  return useSyncExternalStore(
    subscribeAvailabilityConfig,
    readAvailabilityConfig,
    getAvailabilityConfigServerSnapshot,
  );
}
function preview(d: Draft, config: ClinicAvailabilityConfig) {
  const hours: Schedule = {
    ...schedule,
    weekly: config.weekly.map((day) =>
      day.enabled
        ? day.sessions.map((s) => ({
            ...s,
            name: /evening/i.test(s.name) ? "Evening" : "Morning",
          }))
        : [],
    ),
    exceptions: {},
  };
  const today = rajkotTime(Date.now()).date;
  const exceptions: Record<
    string,
    ReturnType<typeof getEffectiveSessionsForDate>
  > = {};
  for (let i = 0; i < 14; i++) {
    const day = new Date(today + i * 86400000).toISOString().slice(0, 10);
    exceptions[day] = getEffectiveSessionsForDate(day, config);
  }
  hours.exceptions = exceptions;
  const labels = hours.weekly.map(
    (day) => day.map(sessionLabel).join(", ") || "Closed",
  );
  const details = {
    ...clinic,
    doctor: d.doctor || clinic.doctor,
    degree: d.degree || clinic.degree,
    address: d.address || clinic.address,
    weekdays:
      new Set(labels.slice(0, 6)).size === 1
        ? "Mon – Sat: " + labels[0]
        : "Hours vary · See Clinic Timings",
    sunday: "Sun: " + labels[6],
  };
  const reviews = [...PATIENT_REVIEWS_ROW_1, ...PATIENT_REVIEWS_ROW_2].map(
    (r, i) => ({
      ...r,
      authorName: d["review." + i + ".authorName"] || r.authorName,
      quote: d["review." + i + ".quote"] || r.quote,
      verified:
        d["review." + i + ".quote"] || d["review." + i + ".authorName"]
          ? false
          : r.verified,
    }),
  );
  return {
    clinic: details,
    hours,
    announcement: d.announcement,
    services: SERVICES.map((s) => ({
      ...s,
      title: d["service." + s.id + ".title"] || s.title,
      description: d["service." + s.id + ".description"] || s.description,
    })),
    FAQS: FAQS.map((f) => ({
      ...f,
      q: d["faq." + f.id + ".q"] || f.q,
      a: d["faq." + f.id + ".a"] || f.a,
      note:
        f.id === "appointments"
          ? details.weekdays + " · " + details.sunday
          : f.note,
    })),
    PATIENT_REVIEWS_ROW_1: reviews.slice(0, PATIENT_REVIEWS_ROW_1.length),
    PATIENT_REVIEWS_ROW_2: reviews.slice(PATIENT_REVIEWS_ROW_1.length),
  };
}
function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener("popstate", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("popstate", cb);
  };
}
function snapshot() {
  if (new URLSearchParams(location.search).get("preview") !== "clinic")
    return null;
  try {
    return localStorage.getItem(draftKey) ?? "{}";
  } catch {
    return "invalid";
  }
}
export function SitePreview({ children }: { children: ReactNode }) {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  if (raw === null) return children;
  return <Preview raw={raw}>{children}</Preview>;
}
function Preview({ raw, children }: { raw: string; children: ReactNode }) {
  const config = useSchedule();
  const value = useMemo(() => {
    try {
      return preview(parseDraft(raw), config);
    } catch {
      return null;
    }
  }, [raw, config]);
  return (
    <Site.Provider value={value ?? base}>
      {children}
      <aside className="fixed inset-x-3 bottom-3 z-[1000] mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 rounded-xl bg-[#103932] px-5 py-3 text-sm text-white shadow-lg">
        <b>Local preview</b>
        <span className="max-h-24 flex-1 overflow-auto break-words">
          {value
            ? value.announcement
            : "Draft unavailable. Showing original content."}
        </span>
        <button
          type="button"
          className="cursor-pointer underline"
          onClick={() => window.location.replace("/")}
        >
          Exit preview
        </button>
      </aside>
    </Site.Provider>
  );
}
