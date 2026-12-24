"use client";

import { useBrandTransition } from "@/components/providers/BrandTransitionProvider";
import { AmbientPulse } from "./AmbientPulse";
import { LoadingProgress } from "./LoadingProgress";

/**
 * Full-viewport first-visit overlay. It never contains the logo itself: the
 * navbar logo is fitted over `data-loader-slot` and later flies home. The
 * overlay is purely decorative, hidden from assistive tech, and removed from
 * the DOM once the intro completes.
 */
export function BrandLoader() {
  const { introDone } = useBrandTransition();
  if (introDone) return null;

  return (
    <div
      data-loader
      aria-hidden="true"
      className="brand-loader fixed inset-0 z-40 overflow-hidden"
    >
      <div data-loader="ambient" className="absolute inset-0">
        <div
          data-loader="light"
          className="pointer-events-none absolute left-1/2 top-1/2 -ml-[35vmax] -mt-[35vmax] size-[70vmax] rounded-full opacity-0"
          style={{
            background:
              "radial-gradient(closest-side, rgb(255 255 255 / 0.9), rgb(255 255 255 / 0.35) 45%, transparent 75%)",
          }}
        />
        <div className="absolute inset-0 grid place-items-center">
          <div data-loader-slot className="loader-slot relative">
            <AmbientPulse />
          </div>
        </div>
      </div>
      <LoadingProgress />
    </div>
  );
}
