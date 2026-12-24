import localFont from "next/font/local";

/**
 * Figtree (OFL, variable wght) — closest measured match to the reference
 * English wordmark: height-matched, tracking solved to the reference width,
 * then glyph-overlap scored against 25+ geometric sans families/weights.
 * AASTHA ≈ wght 760, CLINIC ≈ wght 670. Also used for UI text.
 */
export const figtree = localFont({
  src: "./fonts/figtree-latin-variable.woff2",
  weight: "300 900",
  variable: "--font-figtree",
  display: "swap",
});

/**
 * Anek Gujarati (OFL, no Reserved Font Name) — closest measured match to the
 * reference Gujarati wordmark among Anek, Noto Sans, Hind Vadodara, Mukta
 * Vaani and Baloo Bhai 2. Instanced at wght 650 / wdth 105 and subset to the
 * glyphs of "આસ્થા ક્લીનીક" with every OpenType layout feature retained, so
 * conjuncts and vowel signs shape exactly as in the full font (~3.5 KB).
 */
export const anekGujaratiBrand = localFont({
  src: "./fonts/anek-gujarati-brand-650-w105.woff2",
  weight: "650",
  variable: "--font-gujarati-brand",
  display: "block",
  fallback: ["Noto Sans Gujarati", "sans-serif"],
  adjustFontFallback: false,
});

export const manrope = localFont({
  src: "./fonts/manrope-latin-variable.woff2",
  weight: "200 800",
  variable: "--font-manrope",
  display: "swap",
});

export const editorial = localFont({
  src: "./fonts/dm-serif-display-latin-400-normal.woff2",
  display: "swap",
});
