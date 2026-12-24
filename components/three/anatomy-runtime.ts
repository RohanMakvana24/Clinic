import { createAnatomyInput, type AnatomyInput } from "@/hooks/useAnatomyInteraction";
import type { Service } from "@/lib/services-data";

/**
 * One mutable object the DOM side writes and every scene component reads in
 * its frame loop. Keeping it outside React state means service changes, drag
 * and the GSAP-driven entrance never re-render the canvas tree.
 */
export type AnatomyRuntime = {
  service: Service;
  reduced: boolean;
  /** Entrance progress 0→1, tweened by the section's ScrollTrigger timeline. */
  reveal: { v: number };
  input: AnatomyInput;
  /** Set by any scene component that still needs frames this tick. */
  busy: boolean;
  /** True while only the slow idle motion is running (rendered at ~30 fps). */
  idle: boolean;
};

export const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/** Damp `value` toward `target`; flags the runtime busy until converged. */
export function track(rt: AnatomyRuntime, value: number, target: number, lambda: number, dt: number) {
  if (Math.abs(value - target) < 1e-4) return target;
  rt.busy = true;
  return target + (value - target) * Math.exp(-lambda * dt);
}

export function createRuntime(service: Service): AnatomyRuntime {
  return {
    service,
    reduced: false,
    reveal: { v: 0 },
    input: createAnatomyInput(),
    busy: false,
    idle: false,
  };
}
