"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useBrandAnimation } from "@/hooks/useBrandAnimation";

type BrandTransitionState = { introDone: boolean; pageLocked: boolean };

const BrandTransitionContext = createContext<BrandTransitionState>({
  introDone: false,
  pageLocked: false,
});

/**
 * Owns the intro lifecycle. Presentation components only expose data
 * attributes; all choreography lives in `useBrandAnimation`. React state
 * changes only at the intro's start (lock the page behind the overlay) and
 * at its end (unlock + unmount the loader's temporary layers) — never during
 * animation frames.
 */
export function BrandTransitionProvider({ children }: { children: ReactNode }) {
  const [introDone, setIntroDone] = useState(false);
  const [pageLocked, setPageLocked] = useState(false);

  useBrandAnimation({
    onLock: () => setPageLocked(true),
    onComplete: () => {
      setPageLocked(false);
      setIntroDone(true);
    },
  });

  return (
    <BrandTransitionContext value={{ introDone, pageLocked }}>{children}</BrandTransitionContext>
  );
}

export function useBrandTransition() {
  return useContext(BrandTransitionContext);
}

/**
 * Wraps page content: inert (unfocusable, hidden from AT) only while the
 * cinematic overlay covers it. Server-rendered as interactive, so the page
 * stays fully usable if JavaScript never runs.
 */
export function IntroContent({ children }: { children: ReactNode }) {
  const { pageLocked } = useBrandTransition();
  return (
    <div inert={pageLocked} className="contents">
      {children}
    </div>
  );
}
