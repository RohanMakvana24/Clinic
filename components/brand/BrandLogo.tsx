import type { Ref } from "react";
import { BrandTypography } from "./BrandTypography";
import { ECGLine } from "./ECGLine";
import { MedicalIcon } from "./MedicalIcon";
import { DIVIDER, u } from "./geometry";

type BrandLogoProps = {
  ref?: Ref<HTMLDivElement>;
  className?: string;
};

/**
 * The complete horizontal brand composition:
 * Medical icon → divider → AASTHA CLINIC → ECG line → Gujarati name.
 *
 * One DOM instance exists on the page. It lives in the navbar slot; during
 * the intro it is fitted to the centre of the viewport and then travels home
 * via GSAP Flip, so the loading logo *is* the navigation logo.
 */
export function BrandLogo({ ref, className = "" }: BrandLogoProps) {
  return (
    <div ref={ref} data-brand-logo className={`brand-logo ${className}`}>
      <span className="sr-only">Aastha Clinic</span>
      <div aria-hidden="true">
        <MedicalIcon />
        <span
          data-brand="divider"
          data-intro-hide
          className="absolute rounded-full bg-emerald"
          style={{
            left: u(DIVIDER.left),
            top: u(DIVIDER.top),
            width: u(DIVIDER.width),
            height: u(DIVIDER.height),
          }}
        />
        <BrandTypography />
        <ECGLine />
      </div>
    </div>
  );
}
