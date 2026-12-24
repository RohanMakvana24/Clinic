"use client";

import type { RefObject } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { gsap, useGSAP } from "@/lib/gsap";

type Reveal = { v: number };

/**
 * Section entrance, played once when the section approaches — no pinning, no
 * scrubbing, scrolling stays entirely with the visitor.
 *   1 ECG trace continues in from the right edge
 *   2 eyebrow, masked headline, lede
 *   3 architecture (canvas layer) fades in
 *   4 model reveal — `reveal.v` drives the 3D dolly, turn and fade
 *   5 service index staggers in
 *   6 information panel
 * With reduced motion everything is shown immediately.
 */
export function useServiceAnimation(
  section: RefObject<HTMLElement | null>,
  reveal: () => Reveal,
  wake: () => void,
  reduced: boolean,
) {
  useGSAP(
    () => {
      const r = reveal();
      if (reduced) {
        r.v = 1;
        wake();
        return;
      }
      gsap.registerPlugin(ScrollTrigger);
      const q = gsap.utils.selector(section);
      const tl = gsap.timeline({
        paused: true,
        defaults: { ease: "power3.out" },
      });
      tl.fromTo(
        q(".svc-ecg-flat[data-ecg='b']"),
        { scaleX: 0 },
        { scaleX: 1, duration: 0.55, ease: "power2.inOut" },
        0,
      )
        .fromTo(
          q(".svc-ecg .trace"),
          { strokeDashoffset: -1 },
          { strokeDashoffset: 0, duration: 0.5, ease: "none" },
          0.5,
        )
        .fromTo(
          q(".svc-ecg-flat[data-ecg='a']"),
          { scaleX: 0 },
          { scaleX: 1, duration: 0.5, ease: "power2.out" },
          0.95,
        )
        .from(q(".svc-eyebrow p"), { autoAlpha: 0, x: -14, duration: 0.6 }, 0.25)
        .from(q(".svc-line > *"), { yPercent: 115, duration: 1.1, ease: "expo.out", stagger: 0.1 }, 0.35)
        .from(q(".svc-lede"), { autoAlpha: 0, y: 16, duration: 0.8 }, 0.6)
        .from(q(".svc-view"), { autoAlpha: 0, duration: 1 }, 0.7)
        .fromTo(r, { v: 0 }, { v: 1, duration: 2.1, ease: "power2.inOut", onUpdate: wake }, 0.8)
        .from(q(".svc-tab"), { autoAlpha: 0, x: -18, duration: 0.6, stagger: 0.05 }, 1.0)
        .from(q(".svc-nav-note"), { autoAlpha: 0, duration: 0.6 }, 1.5)
        .from(q(".svc-panel"), { autoAlpha: 0, y: 10, duration: 0.9 }, 1.35);

      ScrollTrigger.create({
        trigger: section.current,
        start: "top 72%",
        once: true,
        onEnter: () => tl.play(),
      });
      // Already scrolled past (e.g. a deep link to #treatments): play at once.
      if (section.current && section.current.getBoundingClientRect().top < innerHeight * 0.72) {
        tl.play();
      }
    },
    { scope: section, dependencies: [reduced], revertOnUpdate: true },
  );
}
