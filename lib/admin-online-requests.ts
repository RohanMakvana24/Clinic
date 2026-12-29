import { loadClinicStore } from "./admin-store";
import type { Appointment, AppointmentStatus, Patient } from "./admin-types";

export type PublicStatusEvent = {
  action: string;
  status: AppointmentStatus;
  at: string;
  message?: string;
  previousDate?: string;
  previousTime?: string;
  newDate?: string;
  newTime?: string;
};

export type PublicAppointmentSnapshot = {
  id: string;
  status: AppointmentStatus;
  date: string;
  time: string;
  originalDate?: string;
  originalTime?: string;
  cancelReason?: string;
  rejectReason?: string;
  patientMessage?: string;
  suggestedDate?: string;
  suggestedTime?: string;
  tokenNumber: number | null;
  visitType: Appointment["type"];
  patientName: string;
  publicPatientId: string | null;
  publicHistory: PublicStatusEvent[];
};

function sanitizeEventForPublic(
  ev: NonNullable<Appointment["statusHistory"]>[number],
): PublicStatusEvent | null {
  // Never leak staff-only internal events or internal remarks
  if (ev.patientVisible === false) return null;
  if (ev.action?.toLowerCase().includes("patient linked")) return null;
  return {
    action:
      ev.action ??
      (ev.status === "Requested"
        ? "Request Submitted"
        : ev.status === "Confirmed"
          ? "Appointment Confirmed"
          : ev.status === "Cancelled"
            ? "Cancelled"
            : ev.status),
    status: ev.status,
    at: ev.at,
    // Prefer explicit patientMessage; fall back to safe non-internal note only if marked patientVisible
    message: ev.patientMessage || (ev.patientVisible ? ev.note : undefined),
    previousDate: ev.previousDate,
    previousTime: ev.previousTime,
    newDate: ev.newDate,
    newTime: ev.newTime,
  };
}

export function buildPatientVisibleHistory(
  appt: Appointment,
): PublicStatusEvent[] {
  const raw = appt.statusHistory ?? [];
  if (raw.length === 0) {
    return [
      {
        action:
          appt.status === "Requested"
            ? "Request Submitted"
            : "Appointment Scheduled",
        status: appt.status,
        at: appt.submittedAt ?? `${appt.createdAt}T09:00:00.000Z`,
      },
    ];
  }
  return raw
    .map(sanitizeEventForPublic)
    .filter((item): item is PublicStatusEvent => item !== null)
    .sort((a, b) => a.at.localeCompare(b.at));
}

/**
 * Privacy-safe public reader: returns minimal status/timing info ONLY for the
 * exact appointment IDs created in the current browser's public booking history.
 * Never exposes patient directory, internal remarks, medical notes, or unrelated appointments.
 */
export function getPublicAppointmentSnapshots(
  allowedIds: readonly string[],
): Map<string, PublicAppointmentSnapshot> {
  const result = new Map<string, PublicAppointmentSnapshot>();
  if (allowedIds.length === 0) return result;
  const allowSet = new Set(allowedIds);
  try {
    const state = loadClinicStore();
    const tokenByAppt = new Map<string, number>();
    for (const t of state.queueTokens) {
      if (t.appointmentId && t.status !== "Skipped") {
        tokenByAppt.set(t.appointmentId, t.tokenNumber);
      }
    }
    for (const appt of state.appointments) {
      if (!allowSet.has(appt.id)) continue;
      result.set(appt.id, {
        id: appt.id,
        status: appt.status,
        date: appt.date,
        time: appt.time.slice(0, 5),
        originalDate: appt.originalDate,
        originalTime: appt.originalTime?.slice(0, 5),
        cancelReason: appt.cancelReason,
        rejectReason: appt.rejectReason,
        patientMessage: appt.patientMessage,
        suggestedDate: appt.suggestedDate,
        suggestedTime: appt.suggestedTime,
        tokenNumber: tokenByAppt.get(appt.id) ?? null,
        visitType: appt.type,
        patientName: appt.patientName,
        publicPatientId:
          appt.patientId && appt.patientId !== "PENDING" ? appt.patientId : null,
        publicHistory: buildPatientVisibleHistory(appt),
      });
    }
  } catch {
    // Graceful fallback if storage is inaccessible
  }
  return result;
}

/**
 * Returns a sanitized appointment slip record strictly for an appointment ID
 * belonging to the current browser's public booking history (never leaks notes
 * or internal remarks).
 */
export function getPublicAppointmentSlipRecord(
  allowedIds: readonly string[],
  refId: string,
): { appointment: Appointment; tokenNumber: number | null } | null {
  if (!allowedIds.includes(refId)) return null;
  try {
    const state = loadClinicStore();
    const found = state.appointments.find((a) => a.id === refId);
    if (!found) return null;
    const token = state.queueTokens.find(
      (t) => t.appointmentId === refId && t.status !== "Skipped",
    );
    const sanitized: Appointment = {
      id: found.id,
      patientId: found.patientId,
      patientName: found.patientName,
      doctorName: found.doctorName,
      date: found.date,
      time: found.time,
      durationMins: found.durationMins,
      type: found.type,
      status: found.status,
      mode: found.mode,
      source: found.source,
      reason: found.reason,
      fee: found.fee,
      createdAt: found.createdAt,
      originalDate: found.originalDate,
      originalTime: found.originalTime,
      patientMessage: found.patientMessage,
      // Explicitly omit notes, internalRemark, and full history
    };
    return { appointment: sanitized, tokenNumber: token?.tokenNumber ?? null };
  } catch {
    return null;
  }
}

/**
 * Returns a privacy-safe set of occupied HH:mm slot keys for a given ISO date
 * (excluding Cancelled and No Show) so the public booking page dynamically marks
 * taken slots without leaking any patient identity.
 */
export function getOccupiedSlotsForPublicDate(dateISO: string): Set<string> {
  const occupied = new Set<string>();
  try {
    const state = loadClinicStore();
    for (const appt of state.appointments) {
      if (appt.date !== dateISO) continue;
      if (appt.status === "Cancelled" || appt.status === "No Show") continue;
      occupied.add(appt.time.slice(0, 5));
    }
  } catch {
    // Ignore storage read errors
  }
  return occupied;
}

export type PatientMatchCandidate = {
  patient: Patient;
  reasons: string[];
  score: number;
  sharedFamilyPhone: boolean;
};

/**
 * Suggests possible existing patient matches for an online booking request using
 * normalized phone digits and name similarity. Always requires manual staff
 * confirmation — never auto-merges patients sharing a family phone number.
 */
export function findPatientMatchesForRequest(
  appt: Appointment,
  patients: Patient[],
): PatientMatchCandidate[] {
  const reqPhoneDigits = (appt.patientPhoneRaw ?? "").replace(/\D/g, "").slice(-10);
  const reqLast4 = reqPhoneDigits.slice(-4);
  const reqName = appt.patientName.trim().toLowerCase();
  const reqTokens = reqName.split(/\s+/).filter((t) => t.length >= 2);

  // Count how many patients share the same last 4 digits (masked phone format)
  const phoneCount = new Map<string, number>();
  for (const p of patients) {
    const last4 = p.phone.replace(/\D/g, "").slice(-4);
    if (last4.length === 4) {
      phoneCount.set(last4, (phoneCount.get(last4) ?? 0) + 1);
    }
  }

  const candidates: PatientMatchCandidate[] = [];
  for (const p of patients) {
    const reasons: string[] = [];
    let score = 0;

    const pDigits = p.phone.replace(/\D/g, "");
    const pLast4 = pDigits.slice(-4);
    const phoneMatched =
      reqPhoneDigits.length >= 4 &&
      pLast4.length === 4 &&
      (reqPhoneDigits === pDigits.slice(-10) || reqLast4 === pLast4);

    if (phoneMatched) {
      score += 50;
      reasons.push(
        reqPhoneDigits === pDigits.slice(-10)
          ? "Exact mobile match"
          : `Matching phone ending in ${pLast4}`,
      );
    }

    const pName = p.name.trim().toLowerCase();
    if (pName === reqName) {
      score += 60;
      reasons.push("Exact name match");
    } else if (
      reqName.length >= 3 &&
      (pName.includes(reqName) || reqName.includes(pName))
    ) {
      score += 40;
      reasons.push("Strong name similarity");
    } else if (reqTokens.length > 0) {
      const pTokens = new Set(pName.split(/\s+/));
      const overlap = reqTokens.filter((t) => pTokens.has(t));
      if (overlap.length > 0) {
        score += overlap.length * 20;
        reasons.push(`Matching name (${overlap.join(", ")})`);
      }
    }

    if (score >= 20) {
      candidates.push({
        patient: p,
        reasons,
        score,
        sharedFamilyPhone: phoneMatched && (phoneCount.get(pLast4) ?? 0) > 1,
      });
    }
  }

  return candidates.sort((a, b) => b.score - a.score).slice(0, 5);
}

export function formatPublicStatusLabel(
  status: AppointmentStatus,
): { label: string; tone: "amber" | "blue" | "emerald" | "red" | "gray" | "purple" | "cyan" | "orange" } {
  switch (status) {
    case "Requested":
    case "Scheduled":
      return { label: "Pending Confirmation", tone: "amber" };
    case "Confirmed":
      return { label: "Confirmed", tone: "blue" };
    case "Checked In":
      return { label: "Checked In", tone: "cyan" };
    case "Waiting":
      return { label: "Waiting", tone: "orange" };
    case "In Consultation":
      return { label: "In Consultation", tone: "purple" };
    case "Completed":
      return { label: "Completed", tone: "emerald" };
    case "Cancelled":
      return { label: "Cancelled", tone: "red" };
    case "No Show":
    default:
      return { label: "No Show", tone: "gray" };
  }
}

export function formatSubmittedTimestamp(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}
