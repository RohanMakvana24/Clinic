/**
 * Intro mode is decided before first paint by an inline <head> script and
 * written to <html data-intro="…">:
 *  - "full"    first visit in this browser session → cinematic intro
 *  - "short"   already seen this session → quick navbar reveal, no overlay
 *  - "reduced" prefers-reduced-motion → static brand, gentle fade only
 */
export type IntroMode = "full" | "short" | "reduced";

export const INTRO_STORAGE_KEY = "aastha:intro-seen";

/** Hard ceiling: the overlay can never block the site longer than this. */
export const INTRO_FAILSAFE_MS = 7000;

export const introModeScript = `(function(){var d=document.documentElement;try{if(location.pathname.indexOf("/admin")===0){d.setAttribute("data-intro","admin");return}}catch(e){}var m="full";try{if(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches)m="reduced";else if(sessionStorage.getItem("${INTRO_STORAGE_KEY}"))m="short"}catch(e){}d.setAttribute("data-intro",m)})()`;

export function readIntroMode(): IntroMode {
  const v = document.documentElement.getAttribute("data-intro");
  return v === "short" || v === "reduced" ? v : "full";
}

export function markIntroSeen() {
  try {
    sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
  } catch {
    /* storage unavailable (private mode) — intro simply replays */
  }
}
