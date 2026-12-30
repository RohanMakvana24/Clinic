"use client";

import { useEffect } from "react";

let openLayers = 0;
let previousOverflow = "";

// Drawers and search can overlap and close in either order.
export function useScrollLock(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const body = document.body;
    if (openLayers === 0) {
      previousOverflow = body.style.overflow;
      body.style.overflow = "hidden";
    }
    openLayers++;
    return () => {
      openLayers--;
      if (openLayers === 0) body.style.overflow = previousOverflow;
    };
  }, [open]);
}
