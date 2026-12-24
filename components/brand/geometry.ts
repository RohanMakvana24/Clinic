/**
 * Brand geometry, measured from the approved horizontal reference logo
 * (2172 × 724 px artwork). Every value is expressed in "reference units"
 * (1 unit = 1 px of the reference artwork), relative to the top-left of the
 * medical icon's ink box. The logo root exposes `--u` (the CSS size of one
 * unit), so the whole composition scales from a single variable.
 *
 * Text offsets compensate for each font's side bearings / ascent so that the
 * rendered ink lands where the reference ink is (calibrated in Chromium).
 */

/** Composition box (icon left → end of "CLINIC", icon top → icon bottom). */
export const LOGO_W = 1885;
export const LOGO_H = 556;

/** `calc(n * var(--u))` — size in reference units. */
export const u = (n: number) => `calc(${n} * var(--u))`;

export const ICON = {
  // Supplied 590 × 580 PNG placed at scale 1.061 — solved by maximising
  // silhouette overlap with the reference composition (IoU 0.983).
  left: -33,
  top: -33,
  width: 626,
  height: 615.4,
  naturalWidth: 590,
  naturalHeight: 580,
} as const;

export const DIVIDER = { left: 610, top: 124, width: 4, height: 295 } as const;

/** Figtree wght 760, ink box 661→1328 × 162→283. */
export const AASTHA = {
  left: 659.7,
  top: 138.9,
  fontSize: 168.3,
  fontWeight: 760,
  letterGap: -4.66,
} as const;

/** Figtree wght 670 (the reference CLINIC is visibly lighter), ink 1369→1885 × 163→285. */
export const CLINIC = {
  left: 1362.6,
  top: 139.7,
  fontSize: 169.7,
  fontWeight: 670,
  letterGap: -7.5,
} as const;

/** Anek Gujarati (static instance wght 650 / wdth 105), ink 934→1608 × 379→482. */
export const GUJARATI = {
  left: 932.9,
  top: 398.5,
  fontSize: 111.5,
  wordGap: 38.9,
} as const;

/** Decorative rules beside the Gujarati name. */
export const RULES = {
  top: 443,
  height: 3.6,
  left: { left: 711, width: 169 },
  right: { left: 1654, width: 173 },
} as const;

/**
 * ECG heartbeat. SVG viewBox origin sits at reference-artwork (1023, 370);
 * the element is placed at composition (831, 279).
 */
export const ECG = {
  left: 831,
  top: 279,
  width: 930,
  height: 110,
  strokeWidth: 8.4,
  /** Centre-line vertices in viewBox coordinates. */
  points: [
    [0, 63.5],
    [385, 64],
    [403, 48.5],
    [422, 101],
    [439.5, 11],
    [459, 79],
    [478.5, 47],
    [496, 66.5],
    [930, 67],
  ] as ReadonlyArray<readonly [number, number]>,
  /** Index of the tallest peak in `points`. */
  peakIndex: 4,
  /**
   * The reference stroke tapers to a hairline at both ends. This mask keeps
   * the drawn stroke inside that tapered silhouette while leaving the spike
   * region untouched, so the dash-offset draw still works.
   */
  taperMask:
    "M0 63.5 L277 59.6 L277 0 L537 0 L537 62.6 L930 67 L537 71.4 L537 110 L277 110 L277 68.4 Z",
} as const;

export const ecgPath = (pts: ReadonlyArray<readonly [number, number]>) =>
  pts.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");

/** Cumulative polyline length up to each vertex. */
export const ecgLengths = (pts: ReadonlyArray<readonly [number, number]>) => {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    acc.push(acc[i - 1] + Math.hypot(x1 - x0, y1 - y0));
  }
  return acc;
};

export const BRAND_COLORS = {
  charcoal: "#1f282a",
  emerald: "#046c4b",
  emeraldTop: "#047752",
  emeraldBottom: "#036542",
} as const;
