import { AASTHA, CLINIC, GUJARATI, RULES, u } from "./geometry";

function Letters({ word, gap }: { word: string; gap: number }) {
  const chars = Array.from(word);
  return chars.map((ch, i) => (
    <span
      key={i}
      className="brand-letter-clip"
      style={i < chars.length - 1 ? { marginRight: u(gap) } : undefined}
    >
      <span data-letter className="brand-letter">
        {ch}
      </span>
    </span>
  ));
}

/**
 * "AASTHA CLINIC" + Gujarati name as real text. English letters are split
 * into clip containers for the staggered rise; the Gujarati name is kept as
 * whole shaped words (never split into characters) so conjuncts and vowel
 * signs always render correctly.
 */
export function BrandTypography({ animated = true }: { animated?: boolean }) {
  const hide = animated ? { "data-intro-hide": "" } : {};
  return (
    <>
      <span
        data-brand="aastha"
        {...hide}
        className="absolute flex whitespace-nowrap leading-none text-charcoal"
        style={{
          left: u(AASTHA.left),
          top: u(AASTHA.top),
          fontSize: u(AASTHA.fontSize),
          fontFamily: "var(--font-figtree)",
          fontWeight: AASTHA.fontWeight,
        }}
      >
        <Letters word="AASTHA" gap={AASTHA.letterGap} />
      </span>

      <span
        data-brand="clinic"
        {...hide}
        className="brand-clinic absolute flex whitespace-nowrap leading-none"
        style={{
          left: u(CLINIC.left),
          top: u(CLINIC.top),
          fontSize: u(CLINIC.fontSize),
          fontFamily: "var(--font-figtree)",
          fontWeight: CLINIC.fontWeight,
        }}
      >
        <Letters word="CLINIC" gap={CLINIC.letterGap} />
      </span>

      <span
        data-brand="rule-left"
        {...hide}
        className="absolute rounded-full bg-emerald"
        style={{
          left: u(RULES.left.left),
          top: u(RULES.top),
          width: u(RULES.left.width),
          height: u(RULES.height),
          transformOrigin: "100% 50%",
        }}
      />
      <span
        data-brand="rule-right"
        {...hide}
        className="absolute rounded-full bg-emerald"
        style={{
          left: u(RULES.right.left),
          top: u(RULES.top),
          width: u(RULES.right.width),
          height: u(RULES.height),
          transformOrigin: "0% 50%",
        }}
      />

      {/* Vertical mask: the wrapper clips, the shaped text rises within it. */}
      <span
        data-brand="gujarati-mask"
        className="absolute block"
        lang="gu"
        style={{
          left: u(GUJARATI.left),
          top: u(GUJARATI.top),
          fontSize: u(GUJARATI.fontSize),
          clipPath: "inset(-0.45em -0.2em 0 -0.2em)",
        }}
      >
        <span
          data-brand="gujarati"
          {...hide}
          className="flex whitespace-nowrap leading-none text-charcoal"
          style={{
            fontFamily: "var(--font-gujarati-brand), 'Noto Sans Gujarati', sans-serif",
            fontWeight: 650,
            gap: u(GUJARATI.wordGap),
          }}
        >
          <span>આસ્થા</span>
          <span>ક્લીનીક</span>
        </span>
      </span>
    </>
  );
}
