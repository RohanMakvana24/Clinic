"use client";

import { useState } from "react";
import { Baby, Users } from "lucide-react";
import type { Hotspot, Service } from "@/lib/services-data";

/**
 * One region marker. Its screen position is written every frame by
 * AnatomyHotspots (data-h / data-x are resolved onto the real mesh); its
 * visibility follows the surface it sits on, so a marker on the front of the
 * body hides when the visitor turns the model around.
 */
export function ServiceHotspot({ spot, primary }: { spot: Hotspot; primary: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      className="svc-hotspot"
      data-h={spot.h}
      data-x={spot.x}
      data-side={spot.side}
      data-primary={primary}
      data-visible="false"
      data-open={open}
      aria-expanded={open}
      onClick={() => setOpen((o) => !o)}
      onBlur={() => setOpen(false)}
    >
      <span className="hs-dot" aria-hidden />
      <span className="hs-label">
        <strong>{spot.label}</strong>
        <small>{spot.note}</small>
      </span>
    </button>
  );
}

/** Scene-anchored symbols for services the anatomy model cannot depict. */
const SYMBOLS = {
  child: { icon: Baby, label: "Child health", at: "-0.74,1.3,0.1" },
  family: { icon: Users, label: "Family care", at: "-0.74,1.3,0.1" },
} as const;

export function ServiceOverlay({ service }: { service: Service }) {
  const symbol =
    service.effect === "child" || service.effect === "family" ? SYMBOLS[service.effect] : null;
  return (
    <>
      {service.hotspots.map((spot, i) => (
        <ServiceHotspot key={`${service.id}-${spot.id}`} spot={spot} primary={i === 0} />
      ))}
      {symbol && (
        <div
          key={service.effect}
          className="svc-symbol"
          data-world={symbol.at}
          data-visible="false"
          aria-hidden
        >
          <span className="sym-disc">
            <symbol.icon />
          </span>
          <span className="sym-label">{symbol.label}</span>
        </div>
      )}
    </>
  );
}
