import { getKolkataTodayInfo, hhmmToMinutes, minutesToHHMM } from "./clinic-availability";
import type { QueuePriority, QueueStatus, QueueToken } from "./admin-types";

export function formatTokenNumber(num: number): string {
  return String(Math.max(1, Math.round(num))).padStart(3, "0");
}

export function getKolkataDateISO(timestamp = Date.now()): string {
  return getKolkataTodayInfo(timestamp).dateISO;
}

export function getKolkataHHMM(timestamp = Date.now()): string {
  return minutesToHHMM(getKolkataTodayInfo(timestamp).minute);
}

/**
 * Legacy seeded tokens don't carry `dateISO`, so they belong to the active
 * clinic day to preserve prior demo records seamlessly.
 */
export function isTokenOnDate(token: QueueToken, dateISO: string): boolean {
  if (!token.dateISO) return true;
  return token.dateISO === dateISO;
}

export function getPriorityRank(priority: QueuePriority): number {
  if (priority === "Urgent" || priority === "Priority") return 0;
  if (priority === "Follow-up") return 1;
  return 2;
}

export function isHighPriority(priority: QueuePriority): boolean {
  return priority === "Priority" || priority === "Urgent";
}

export function sortQueueTokens(tokens: QueueToken[]): QueueToken[] {
  return [...tokens].sort((a, b) => {
    const pDiff = getPriorityRank(a.priority) - getPriorityRank(b.priority);
    if (pDiff !== 0) return pDiff;
    const oA = a.queueOrder ?? a.tokenNumber * 10;
    const oB = b.queueOrder ?? b.tokenNumber * 10;
    if (oA !== oB) return oA - oB;
    const tDiff = hhmmToMinutes(a.checkedInAt) - hhmmToMinutes(b.checkedInAt);
    if (tDiff !== 0) return tDiff;
    return a.tokenNumber - b.tokenNumber;
  });
}

/**
 * Computes the next sequential token number strictly for the given Asia/Kolkata
 * clinic day across ALL tokens (including Cancelled and Skipped) so cancelled
 * token numbers are NEVER reused and historical records remain intact.
 */
export function getNextDailyTokenNumber(
  allTokens: QueueToken[],
  dateISO: string,
): number {
  let maxNum = 0;
  for (const t of allTokens) {
    if (!isTokenOnDate(t, dateISO)) continue;
    if (t.tokenNumber > maxNum) maxNum = t.tokenNumber;
  }
  return maxNum + 1;
}

export function findDuplicateActiveToken(
  allTokens: QueueToken[],
  dateISO: string,
  check: { appointmentId?: string; patientId?: string },
): QueueToken | null {
  for (const t of allTokens) {
    if (!isTokenOnDate(t, dateISO)) continue;
    if (
      t.status !== "Waiting" &&
      t.status !== "Called" &&
      t.status !== "In Consultation"
    ) {
      continue;
    }
    if (check.appointmentId && t.appointmentId === check.appointmentId) {
      return t;
    }
    if (
      !check.appointmentId &&
      check.patientId &&
      t.patientId === check.patientId
    ) {
      return t;
    }
  }
  return null;
}

/**
 * Estimates elapsed minutes since a token checked in (using Asia/Kolkata clock
 * when only HH:mm is stored, or exact ISO timestamp when available).
 */
export function getTokenElapsedMinutes(
  token: QueueToken,
  nowMs: number,
  startIsoOverride?: string,
): number {
  const iso = startIsoOverride ?? token.checkedInAtIso;
  if (iso) {
    const startMs = new Date(iso).getTime();
    if (Number.isFinite(startMs)) {
      return Math.max(0, Math.floor((nowMs - startMs) / 60000));
    }
  }
  const nowInfo = getKolkataTodayInfo(nowMs);
  const checkInMin = hhmmToMinutes(token.checkedInAt);
  if (token.dateISO && token.dateISO < nowInfo.dateISO) {
    return 0;
  }
  return Math.max(0, nowInfo.minute - checkInMin);
}

export function formatDurationLabel(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
}

/**
 * Derives base consultation duration (mins) from historical completed token
 * timestamps when at least 3 samples exist; otherwise falls back to the
 * clinic's configured slot duration (default 12–15 mins).
 */
export function getBaseConsultDurationMins(
  allTokens: QueueToken[],
  configuredSlotMins = 15,
): { mins: number; source: "historical" | "configured" } {
  const durations: number[] = [];
  for (const t of allTokens) {
    if (t.status !== "Completed" || !t.consultationStartedAt || !t.completedAt) {
      continue;
    }
    const start = new Date(t.consultationStartedAt).getTime();
    const end = new Date(t.completedAt).getTime();
    if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
      const diff = (end - start) / 60000;
      if (diff >= 1 && diff <= 120) durations.push(diff);
    }
  }
  if (durations.length >= 3) {
    const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
    return { mins: Math.max(5, Math.round(avg)), source: "historical" };
  }
  return {
    mins: Math.max(5, Math.min(30, configuredSlotMins || 15)),
    source: "configured",
  };
}

export type QueuePositionMeta = {
  position: number;
  estimatedWaitMins: number;
};

export function computeWaitingPositions(
  todaysTokens: QueueToken[],
  baseConsultMins: number,
): Map<string, QueuePositionMeta> {
  const activeConsult = todaysTokens.some((t) => t.status === "In Consultation");
  const waitingSorted = sortQueueTokens(
    todaysTokens.filter((t) => t.status === "Waiting"),
  );
  const map = new Map<string, QueuePositionMeta>();
  waitingSorted.forEach((t, idx) => {
    const position = idx + 1;
    const estimatedWaitMins =
      (activeConsult ? idx + 1 : idx) * Math.max(5, baseConsultMins);
    map.set(t.id, { position, estimatedWaitMins });
  });
  return map;
}

export function computeQueueStats(
  todaysTokens: QueueToken[],
  baseConsultMins: number,
  nowMs: number,
) {
  const waitingTokens = todaysTokens.filter((t) => t.status === "Waiting");
  const calledTokens = todaysTokens.filter((t) => t.status === "Called");
  const inConsultationTokens = todaysTokens.filter(
    (t) => t.status === "In Consultation",
  );
  const completedTokens = todaysTokens.filter((t) => t.status === "Completed");
  const skippedTokens = todaysTokens.filter((t) => t.status === "Skipped");
  const cancelledTokens = todaysTokens.filter((t) => t.status === "Cancelled");

  const waitSamples: number[] = [];
  for (const t of waitingTokens) {
    const elapsed = getTokenElapsedMinutes(t, nowMs);
    if (elapsed > 0 && elapsed < 720) waitSamples.push(elapsed);
  }
  for (const t of completedTokens) {
    if (t.checkedInAtIso && t.consultationStartedAt) {
      const diff =
        (new Date(t.consultationStartedAt).getTime() -
          new Date(t.checkedInAtIso).getTime()) /
        60000;
      if (diff >= 0 && diff < 720) waitSamples.push(diff);
    }
  }

  const avgWaitMins =
    waitSamples.length > 0
      ? Math.round(waitSamples.reduce((a, b) => a + b, 0) / waitSamples.length)
      : waitingTokens.length > 0
        ? Math.round(baseConsultMins * 0.75)
        : 0;

  return {
    totalTokens: todaysTokens.length,
    waitingCount: waitingTokens.length,
    calledCount: calledTokens.length,
    inConsultationCount: inConsultationTokens.length,
    completedCount: completedTokens.length,
    skippedCount: skippedTokens.length,
    cancelledCount: cancelledTokens.length,
    avgWaitMins,
  };
}

/**
 * Swaps queueOrder with the adjacent waiting token inside the SAME priority group.
 */
export function computeSwapQueueOrderPatches(
  todaysTokens: QueueToken[],
  tokenId: string,
  direction: "up" | "down",
): Array<{ id: string; queueOrder: number }> | null {
  const waiting = sortQueueTokens(
    todaysTokens.filter((t) => t.status === "Waiting"),
  );
  const target = waiting.find((t) => t.id === tokenId);
  if (!target) return null;

  const targetRank = getPriorityRank(target.priority);
  const sameGroup = waiting.filter(
    (t) => getPriorityRank(t.priority) === targetRank,
  );
  const idx = sameGroup.findIndex((t) => t.id === tokenId);
  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  if (idx < 0 || swapIdx < 0 || swapIdx >= sameGroup.length) return null;

  // Assign deterministic sequential order across the group before swapping
  const reordered = [...sameGroup];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(swapIdx, 0, moved);

  return reordered.map((t, i) => ({
    id: t.id,
    queueOrder: (targetRank + 1) * 1000 + (i + 1) * 10,
  }));
}

export function formatElapsedHHMMSS(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

export function getElapsedSeconds(
  startIso: string | undefined,
  nowMs: number,
): number {
  if (!startIso) return 0;
  const start = new Date(startIso).getTime();
  if (!Number.isFinite(start)) return 0;
  return Math.max(0, Math.floor((nowMs - start) / 1000));
}

export function getActiveDoctorToken(
  todaysTokens: QueueToken[],
): QueueToken | null {
  return (
    todaysTokens.find((t) => t.status === "In Consultation") ??
    todaysTokens.find((t) => t.status === "Called") ??
    null
  );
}

export function getNextCallableToken(
  todaysTokens: QueueToken[],
): QueueToken | null {
  const sorted = sortQueueTokens(
    todaysTokens.filter((t) => t.status === "Waiting"),
  );
  return sorted[0] ?? null;
}

const VALID_TRANSITIONS: Record<QueueStatus, ReadonlyArray<QueueStatus>> = {
  Waiting: ["Called", "In Consultation", "Skipped", "Cancelled"],
  Called: ["Called", "In Consultation", "Waiting", "Skipped", "Cancelled"],
  "In Consultation": ["Completed", "Skipped", "Cancelled"],
  Skipped: ["Waiting", "Called", "Cancelled"],
  Completed: [],
  Cancelled: [],
};

export function canTransitionQueueStatus(
  from: QueueStatus,
  to: QueueStatus,
): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}
