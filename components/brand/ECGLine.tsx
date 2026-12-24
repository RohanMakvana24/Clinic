"use client";

import { useId } from "react";
import { BRAND_COLORS, ECG, ecgPath, u } from "./geometry";

const D = ecgPath(ECG.points);
const PEAK = ECG.points[ECG.peakIndex];

/**
 * Heartbeat line recreated from the reference as a custom polyline.
 * - `ecg-line`  the static brand stroke (drawn with stroke-dashoffset)
 * - `ecg-pulse` a short travelling highlight that rides the drawing head
 * - `ecg-peak`  a soft light that blooms at the tallest spike
 * The taper mask reproduces the hairline ends of the original artwork.
 */
export function ECGLine({ animated = true }: { animated?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const maskId = `ecg-taper-${id}`;
  const glowId = `ecg-glow-${id}`;

  return (
    <svg
      data-brand="ecg"
      aria-hidden="true"
      focusable="false"
      className="absolute overflow-visible"
      viewBox={`0 0 ${ECG.width} ${ECG.height}`}
      preserveAspectRatio="none"
      style={{
        left: u(ECG.left),
        top: u(ECG.top),
        width: u(ECG.width),
        height: u(ECG.height),
      }}
    >
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width={ECG.width} height={ECG.height}>
          <path d={ECG.taperMask} fill="#fff" />
        </mask>
        {animated && (
          <radialGradient id={glowId}>
            <stop offset="0%" stopColor="#3fcf9c" stopOpacity="0.55" />
            <stop offset="45%" stopColor="#1fa577" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#1fa577" stopOpacity="0" />
          </radialGradient>
        )}
      </defs>

      {animated && (
        <circle
          data-brand="ecg-peak"
          cx={PEAK[0]}
          cy={PEAK[1] + 6}
          r="34"
          fill={`url(#${glowId})`}
          opacity="0"
        />
      )}

      <g mask={`url(#${maskId})`}>
        <path
          data-brand="ecg-line"
          {...(animated ? { "data-intro-hide": "" } : {})}
          d={D}
          fill="none"
          stroke={BRAND_COLORS.emerald}
          strokeWidth={ECG.strokeWidth}
          strokeLinejoin="round"
          strokeLinecap="butt"
          vectorEffect="none"
        />
        {animated && (
          <path
            data-brand="ecg-pulse"
            d={D}
            fill="none"
            stroke="#22b07f"
            strokeWidth={ECG.strokeWidth + 0.6}
            strokeLinejoin="round"
            strokeLinecap="round"
            opacity="0"
          />
        )}
      </g>
    </svg>
  );
}
