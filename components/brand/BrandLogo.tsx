import type { Ref } from "react";
import { BrandTypography } from "./BrandTypography";
import { ECGLine } from "./ECGLine";
import { MedicalIcon } from "./MedicalIcon";
import { DIVIDER, u } from "./geometry";

type BrandLogoProps = {
  ref?: Ref<HTMLDivElement>;
  className?: string;
  /** Set to false for static placements (e.g. footer) so the intro timeline only targets the navbar logo. */
  animated?: boolean;
};

/**
 * The complete horizontal brand composition:
 * Medical icon → divider → AASTHA CLINIC → ECG line → Gujarati name.
 *
 * The animated navbar instance is fitted to the centre of the viewport during
 * the intro and travels home via GSAP Flip; static placements (e.g. footer)
 * render the exact same composition without intro hooks.
 */
export function BrandLogo({ ref, className = "", animated = true }: BrandLogoProps) {
  return (
    <div
      ref={ref}
      {...(animated ? { "data-brand-logo": "" } : {})}
      className={`brand-logo ${className}`}
    >
      <span className="sr-only">Aastha Clinic</span>
      <div aria-hidden="true">
        <MedicalIcon animated={animated} />
        <span
          data-brand="divider"
          {...(animated ? { "data-intro-hide": "" } : {})}
          className="absolute rounded-full bg-emerald"
          style={{
            left: u(DIVIDER.left),
            top: u(DIVIDER.top),
            width: u(DIVIDER.width),
            height: u(DIVIDER.height),
          }}
        />
        <BrandTypography animated={animated} />
        <ECGLine animated={animated} />
      </div>
    </div>
  );
}
