import {
  computeWaitingPositions,
  formatTokenNumber,
  sortQueueTokens,
} from "./admin-queue";
import type { QueueToken } from "./admin-types";

export const TV_DISPLAY_PREFS_KEY = "aastha_tv_display_prefs_v1";
const TV_DISPLAY_EVENT = "aastha-tv-display-prefs-change";
const TV_DISPLAY_CHANNEL = "aastha_tv_display_sync_v1";

export type DisplayTheme = "light" | "dark";
export type AnnouncementLanguage = "en" | "gu" | "hi";

export type TvDisplayPreferences = {
  theme: DisplayTheme;
  language: AnnouncementLanguage;
  voiceEnabled: boolean;
  chimeEnabled: boolean;
  volume: number; // 0..1
  upcomingCount: number; // 3..8
  showWaitEstimates: boolean;
  roomLabel: string;
  footerMessages: string[];
};

export const DEFAULT_FOOTER_MESSAGES: string[] = [
  "Welcome to Aastha Clinic",
  "આસ્થા ક્લીનીકમાં આપનું સ્વાગત છે",
  "Please keep your token slip ready.",
  "કૃપા કરીને તમારી ટોકન સ્લિપ તૈયાર રાખો.",
  "Kindly maintain silence in the waiting area.",
  "Please wait for your token number.",
  "કૃપા કરીને તમારા ટોકન નંબરની રાહ જુઓ.",
];

export const DEFAULT_TV_DISPLAY_PREFS: TvDisplayPreferences = {
  theme: "light",
  language: "en",
  voiceEnabled: true,
  chimeEnabled: true,
  volume: 0.85,
  upcomingCount: 5,
  showWaitEstimates: true,
  roomLabel: "Consultation Room 1",
  footerMessages: [...DEFAULT_FOOTER_MESSAGES],
};

let cachedRaw: string | null = null;
let cachedParsed: TvDisplayPreferences = DEFAULT_TV_DISPLAY_PREFS;

function parseDisplayPrefs(raw: string | null): TvDisplayPreferences {
  if (!raw) return DEFAULT_TV_DISPLAY_PREFS;
  try {
    const p = JSON.parse(raw) as Partial<TvDisplayPreferences>;
    return {
      theme: p.theme === "dark" ? "dark" : "light",
      language:
        p.language === "gu" || p.language === "hi" ? p.language : "en",
      voiceEnabled:
        typeof p.voiceEnabled === "boolean"
          ? p.voiceEnabled
          : DEFAULT_TV_DISPLAY_PREFS.voiceEnabled,
      chimeEnabled:
        typeof p.chimeEnabled === "boolean"
          ? p.chimeEnabled
          : DEFAULT_TV_DISPLAY_PREFS.chimeEnabled,
      volume:
        typeof p.volume === "number" && Number.isFinite(p.volume)
          ? Math.max(0, Math.min(1, p.volume))
          : DEFAULT_TV_DISPLAY_PREFS.volume,
      upcomingCount:
        typeof p.upcomingCount === "number" && Number.isFinite(p.upcomingCount)
          ? Math.max(3, Math.min(8, Math.round(p.upcomingCount)))
          : DEFAULT_TV_DISPLAY_PREFS.upcomingCount,
      showWaitEstimates:
        typeof p.showWaitEstimates === "boolean"
          ? p.showWaitEstimates
          : DEFAULT_TV_DISPLAY_PREFS.showWaitEstimates,
      roomLabel:
        typeof p.roomLabel === "string" && p.roomLabel.trim().length > 0
          ? p.roomLabel.trim().slice(0, 48)
          : DEFAULT_TV_DISPLAY_PREFS.roomLabel,
      footerMessages:
        Array.isArray(p.footerMessages) &&
        p.footerMessages.some((m) => typeof m === "string" && m.trim().length > 0)
          ? p.footerMessages
              .filter((m): m is string => typeof m === "string" && m.trim().length > 0)
              .map((m) => m.trim())
          : [...DEFAULT_FOOTER_MESSAGES],
    };
  } catch {
    return DEFAULT_TV_DISPLAY_PREFS;
  }
}

export function readDisplayPrefs(): TvDisplayPreferences {
  if (typeof window === "undefined") return DEFAULT_TV_DISPLAY_PREFS;
  try {
    const raw = window.localStorage.getItem(TV_DISPLAY_PREFS_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    cachedParsed = parseDisplayPrefs(raw);
    return cachedParsed;
  } catch {
    return DEFAULT_TV_DISPLAY_PREFS;
  }
}

export function getDisplayPrefsServerSnapshot(): TvDisplayPreferences {
  return DEFAULT_TV_DISPLAY_PREFS;
}

export function writeDisplayPrefs(next: TvDisplayPreferences): void {
  if (typeof window === "undefined") return;
  try {
    const normalized = parseDisplayPrefs(JSON.stringify(next));
    const raw = JSON.stringify(normalized);
    window.localStorage.setItem(TV_DISPLAY_PREFS_KEY, raw);
    cachedRaw = raw;
    cachedParsed = normalized;
    window.dispatchEvent(new Event(TV_DISPLAY_EVENT));
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(TV_DISPLAY_CHANNEL);
      ch.postMessage({ type: "prefs-updated", at: Date.now() });
      ch.close();
    }
  } catch {
    // ignore storage quota errors
  }
}

export function subscribeDisplayPrefs(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === TV_DISPLAY_PREFS_KEY) callback();
  };
  let ch: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== "undefined") {
    ch = new BroadcastChannel(TV_DISPLAY_CHANNEL);
    ch.onmessage = () => callback();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(TV_DISPLAY_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(TV_DISPLAY_EVENT, callback);
    ch?.close();
  };
}

// ---------- Privacy-Safe Public Display Snapshot ----------
// STRICTLY excludes patient names, mobile numbers, photos, IDs, complaints, and notes.
export type PublicDisplayToken = {
  id: string;
  tokenNumber: number;
  label: string;
  status: "Waiting" | "Called" | "In Consultation";
  isPriority: boolean;
  estimatedWaitMins: number;
};

export type PublicDisplaySnapshot = {
  activeToken: PublicDisplayToken | null;
  upcomingTokens: PublicDisplayToken[];
  totalWaiting: number;
  hasAnyTokenToday: boolean;
  hasCompletedToday: boolean;
};

export function buildPublicDisplaySnapshot(
  todaysTokens: QueueToken[],
  baseConsultMins: number,
  upcomingLimit = 5,
): PublicDisplaySnapshot {
  const activeRaw =
    todaysTokens.find((t) => t.status === "Called") ??
    todaysTokens.find((t) => t.status === "In Consultation") ??
    null;

  const waitingSorted = sortQueueTokens(
    todaysTokens.filter((t) => t.status === "Waiting"),
  );
  const posMap = computeWaitingPositions(todaysTokens, baseConsultMins);

  const activeToken: PublicDisplayToken | null = activeRaw
    ? {
        id: activeRaw.id,
        tokenNumber: activeRaw.tokenNumber,
        label: formatTokenNumber(activeRaw.tokenNumber),
        status:
          activeRaw.status === "Called" ? "Called" : "In Consultation",
        isPriority:
          activeRaw.priority === "Priority" || activeRaw.priority === "Urgent",
        estimatedWaitMins: 0,
      }
    : null;

  const upcomingTokens: PublicDisplayToken[] = waitingSorted
    .slice(0, Math.max(1, upcomingLimit))
    .map((t) => ({
      id: t.id,
      tokenNumber: t.tokenNumber,
      label: formatTokenNumber(t.tokenNumber),
      status: "Waiting",
      isPriority: t.priority === "Priority" || t.priority === "Urgent",
      estimatedWaitMins: posMap.get(t.id)?.estimatedWaitMins ?? 0,
    }));

  return {
    activeToken,
    upcomingTokens,
    totalWaiting: waitingSorted.length,
    hasAnyTokenToday: todaysTokens.some((t) => t.status !== "Cancelled"),
    hasCompletedToday: todaysTokens.some((t) => t.status === "Completed"),
  };
}

/**
 * Deterministic key used to suppress duplicate announcements on refresh/sync.
 */
export function getAnnouncementEventKey(token: QueueToken | null): string | null {
  if (!token || token.status !== "Called") return null;
  return `${token.id}:${token.tokenNumber}:${token.calledAt ?? ""}:${
    token.recallCount ?? 0
  }:${token.lastRecalledAt ?? ""}`;
}

// ---------- Spoken Number Helpers (EN / GU / HI) ----------
const EN_ONES = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
  "seventeen", "eighteen", "nineteen",
];
const EN_TENS = [
  "", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety",
];

function numberToEnglishWords(n: number): string {
  const num = Math.max(0, Math.floor(n));
  if (num < 20) return EN_ONES[num];
  if (num < 100) {
    const t = Math.floor(num / 10);
    const r = num % 10;
    return r === 0 ? EN_TENS[t] : `${EN_TENS[t]}-${EN_ONES[r]}`;
  }
  const h = Math.floor(num / 100);
  const r = num % 100;
  return r === 0
    ? `${EN_ONES[h]} hundred`
    : `${EN_ONES[h]} hundred ${numberToEnglishWords(r)}`;
}

const GU_WORDS_0_30 = [
  "શૂન્ય", "એક", "બે", "ત્રણ", "ચાર", "પાંચ", "છ", "સાત", "આઠ", "નવ", "દસ",
  "અગિયાર", "બાર", "તેર", "ચૌદ", "પંદર", "સોળ", "સત્તર", "અઢાર", "ઓગણીસ", "વીસ",
  "એકવીસ", "બાવીસ", "તેવીસ", "ચોવીસ", "પચ્ચીસ", "છવ્વીસ", "સત્તાવીસ", "અઠ્ઠાવીસ",
  "ઓગણત્રીસ", "ત્રીસ",
];

const HI_WORDS_0_30 = [
  "शून्य", "एक", "दो", "तीन", "चार", "पांच", "छह", "सात", "आठ", "नौ", "दस",
  "ग्यारह", "बारह", "तेरह", "चौदह", "पंद्रह", "सोलह", "सत्रह", "अठारह", "उन्नीस", "बीस",
  "इक्कीस", "बाईस", "तेईस", "चौबीस", "पच्चीस", "छब्बीस", "सत्ताईस", "अट्ठाईस",
  "उनतीस", "तीस",
];

export function buildTokenAnnouncementText(
  tokenNumber: number,
  language: AnnouncementLanguage,
  roomLabel = "consultation room",
): string {
  const num = Math.max(1, Math.floor(tokenNumber));
  if (language === "gu") {
    const word = num <= 30 ? GU_WORDS_0_30[num] : String(num);
    return `ટોકન નંબર ${word}, કૃપા કરીને ડોક્ટરની કેબિનમાં આવો.`;
  }
  if (language === "hi") {
    const word = num <= 30 ? HI_WORDS_0_30[num] : String(num);
    return `टोकन नंबर ${word}, कृपया परामर्श कक्ष में आएं।`;
  }
  const spokenRoom = roomLabel.trim() || "the consultation room";
  const prefix = spokenRoom.toLowerCase().startsWith("the ") ? "" : "the ";
  return `Token number ${numberToEnglishWords(num)}, please proceed to ${prefix}${spokenRoom.toLowerCase()}.`;
}

// ---------- Web Audio Notification Chime ----------
let sharedAudioCtx: AudioContext | null = null;

export function unlockDisplayAudio(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return false;
    if (!sharedAudioCtx) sharedAudioCtx = new Ctor();
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume();
    }
    return true;
  } catch {
    return false;
  }
}

export async function playNotificationChime(volume = 0.85): Promise<void> {
  if (typeof window === "undefined" || volume <= 0) return;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return;
    if (!sharedAudioCtx) sharedAudioCtx = new Ctor();
    if (sharedAudioCtx.state === "suspended") {
      await sharedAudioCtx.resume();
    }
    const ctx = sharedAudioCtx;
    const now = ctx.currentTime;
    const gainLevel = Math.max(0.02, Math.min(0.32, volume * 0.28));

    // Pleasant two-note hospital chime (C5 -> E5 -> G5 soft harmonic bell)
    const notes = [
      { freq: 523.25, start: 0, dur: 0.42 },
      { freq: 659.25, start: 0.22, dur: 0.52 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(gainLevel, now + n.start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.04);
    }
  } catch {
    // Gracefully ignore if audio blocked or unavailable
  }
}

export function speakTokenAnnouncement(
  tokenNumber: number,
  language: AnnouncementLanguage,
  volume = 0.85,
  roomLabel = "consultation room",
): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return false;
  }
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const text = buildTokenAnnouncementText(tokenNumber, language, roomLabel);
    const utter = new SpeechSynthesisUtterance(text);
    utter.volume = Math.max(0, Math.min(1, volume));
    utter.rate = language === "en" ? 0.94 : 0.9;
    const langTag =
      language === "gu" ? "gu-IN" : language === "hi" ? "hi-IN" : "en-IN";
    utter.lang = langTag;

    const voices = synth.getVoices();
    const exactVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith(langTag.toLowerCase()),
    );
    const prefixVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith(language),
    );
    if (exactVoice || prefixVoice) {
      utter.voice = exactVoice ?? prefixVoice ?? null;
    } else if (language !== "en") {
      // Fall back gracefully to English text when GU/HI voice is missing
      const enVoice = voices.find((v) => v.lang.toLowerCase().startsWith("en"));
      if (enVoice) {
        utter.voice = enVoice;
        utter.lang = enVoice.lang;
        utter.text = buildTokenAnnouncementText(tokenNumber, "en", roomLabel);
      }
    }

    synth.speak(utter);
    return true;
  } catch {
    return false;
  }
}
