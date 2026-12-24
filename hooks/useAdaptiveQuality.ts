"use client";

import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";

/**
 * Steps the canvas pixel ratio down when consecutive rendered frames are
 * slow. The scene renders on demand, so only gaps between back-to-back
 * frames (< 100 ms apart) are measured; idle pauses and throttled idle
 * frames are ignored.
 */
export function useAdaptiveQuality(
  maxDpr: number,
  /** True while frames are intentionally throttled (not a perf signal). */
  throttled: () => boolean,
  minDpr = 1,
) {
  const setDpr = useThree((s) => s.setDpr);
  const stats = useRef({ last: 0, sum: 0, count: 0, dpr: maxDpr });

  useFrame(() => {
    const s = stats.current;
    const now = performance.now();
    const gap = now - s.last;
    s.last = now;
    if (gap > 100 || gap <= 0 || throttled()) return;
    s.sum += gap;
    if (++s.count < 45) return;
    const avg = s.sum / s.count;
    s.sum = s.count = 0;
    if (avg > 24 && s.dpr > minDpr) {
      s.dpr = Math.max(minDpr, s.dpr - 0.25);
      setDpr(s.dpr);
    }
  });
}
