import { ICON, LOGO_H, LOGO_W } from "@/components/brand/geometry";

/** Icon centre as a fraction of the composition — rings & ripples sit behind it. */
const ICON_CX = `${((ICON.left + ICON.width / 2) / LOGO_W) * 100}%`;
const ICON_CY = `${((ICON.top + ICON.height / 2) / LOGO_H) * 100}%`;

/** Circle of `pct`% of the composition width (margins % resolve against width). */
const centred = (pct: number) =>
  ({
    left: ICON_CX,
    top: ICON_CY,
    width: `${pct}%`,
    aspectRatio: "1",
    marginLeft: `${-pct / 2}%`,
    marginTop: `${-pct / 2}%`,
  }) as const;

/**
 * Ambient layer of the loader: soft emerald glow behind the composition, two
 * barely-there concentric "medical" rings around the icon, and three ripple
 * rings that expand once in sync with the ECG peak.
 */
export function AmbientPulse() {
  return (
    <>
      <div
        data-loader="glow"
        className="pointer-events-none absolute left-1/2 top-1/2 aspect-[1.6] w-[150%] -translate-x-1/2 -translate-y-1/2 opacity-0"
        style={{
          background:
            "radial-gradient(closest-side, rgb(4 108 75 / 0.085), rgb(4 108 75 / 0.035) 45%, transparent 100%)",
        }}
      />
      <div data-loader="ring" className="ambient-ring pointer-events-none absolute opacity-0" style={centred(44)} />
      <div data-loader="ring" className="ambient-ring pointer-events-none absolute opacity-0" style={centred(64)} />
      {[0, 1, 2].map((i) => (
        <div key={i} data-loader="ripple" className="ripple-ring pointer-events-none absolute" style={centred(40)} />
      ))}
    </>
  );
}
