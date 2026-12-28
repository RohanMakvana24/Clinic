"use client";

import { useState } from "react";
import { Crosshair, Hand, Layers, Map, MapPin, Navigation } from "lucide-react";
import { clinic } from "@/lib/clinic-data";
import { directions } from "@/lib/doctor-chapters";

// Coordinates derived from Google Plus Code 7QFP+VR6 (Backbone Shopping Center, Mayani Chowk, Rajkot)
const CLINIC_COORDS = "22.27468,70.78706";

const ORIGINS = [
  {
    id: "north",
    label: "From North",
    steps: [
      "Head south toward Mayani Chowk",
      "Turn onto Chandreshnagar Main Road",
      "Find Backbone Shopping Center",
    ],
  },
  {
    id: "west",
    label: "From West",
    steps: [
      "Follow Chandreshnagar Main Road east",
      "Cross Mayani Chowk junction",
      "Look for Backbone Shopping Center",
    ],
  },
  {
    id: "south",
    label: "From South",
    steps: [
      "Drive north toward Mayani Chowk",
      "Merge onto Chandreshnagar Main Road",
      "Find Backbone Shopping Center",
    ],
  },
  {
    id: "east",
    label: "From East",
    steps: [
      "Take Chandreshnagar Main Road west",
      "Approach Mayani Chowk landmark",
      "Look for Backbone Shopping Center",
    ],
  },
] as const;

type OriginId = (typeof ORIGINS)[number]["id"];
type MapMode = "map" | "satellite";

export default function PulseMap() {
  const [origin, setOrigin] = useState<OriginId>("north");
  const [mode, setMode] = useState<MapMode>("map");
  const [interactive, setInteractive] = useState(false);
  const [centerVersion, setCenterVersion] = useState(0);

  const currentOrigin = ORIGINS.find((o) => o.id === origin) ?? ORIGINS[0];
  const mapSrc = `https://maps.google.com/maps?q=${CLINIC_COORDS}&hl=en&t=${
    mode === "satellite" ? "k" : "m"
  }&z=17&ie=UTF8&iwloc=&output=embed`;

  function handleResetPin() {
    setInteractive(false);
    setCenterVersion((v) => v + 1);
  }

  return (
    <div className="loc-card">
      {/* Real embedded interactive Google Map with crisp hairline frame */}
      <div className="loc-map-wrap" data-interactive={interactive}>
        <iframe
          key={`${mode}-${centerVersion}`}
          className="loc-iframe"
          title="Map showing Aastha Clinic at Backbone Shopping Center near Mayani Chowk, Rajkot"
          src={mapSrc}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />

        {/* Pinned preview shield keeps the emerald pointer aligned to exact coordinates until user explores */}
        {!interactive && (
          <button
            type="button"
            className="loc-pin-layer"
            onClick={() => setInteractive(true)}
            aria-label="Unlock map to pan and zoom around Aastha Clinic"
          >
            <span className="loc-pin-anchor" aria-hidden="true">
              <span className="loc-pin-pulse" />
              <span className="loc-pin-pulse loc-pin-pulse--delay" />
              <span className="loc-pin-dot" />
              <span className="loc-pin-marker">
                <span className="loc-pin-callout">
                  <strong>Aastha Clinic</strong>
                  <span>Backbone Shopping Center</span>
                </span>
                <span className="loc-pin-head">
                  <MapPin aria-hidden />
                </span>
                <span className="loc-pin-tip" />
              </span>
            </span>
          </button>
        )}

        {/* Map interaction control */}
        <button
          type="button"
          className="loc-interact-btn"
          onClick={interactive ? handleResetPin : () => setInteractive(true)}
        >
          {interactive ? (
            <>
              <Crosshair aria-hidden />
              <span>Re-center pin</span>
            </>
          ) : (
            <>
              <Hand aria-hidden />
              <span>Pan &amp; zoom</span>
            </>
          )}
        </button>

        {/* Clean view switcher (Standard Map / Satellite) */}
        <div className="loc-mode-toggle" role="group" aria-label="Map view">
          <button
            type="button"
            aria-pressed={mode === "map"}
            onClick={() => setMode("map")}
          >
            <Map aria-hidden />
            <span>Map</span>
          </button>
          <button
            type="button"
            aria-pressed={mode === "satellite"}
            onClick={() => setMode("satellite")}
          >
            <Layers aria-hidden />
            <span>Satellite</span>
          </button>
        </div>
      </div>

      {/* Interactive direction guide strip */}
      <div className="loc-guide">
        <div className="loc-guide-top">
          <div
            className="loc-origins"
            role="tablist"
            aria-label="Arrival direction"
          >
            {ORIGINS.map((o) => (
              <button
                key={o.id}
                type="button"
                role="tab"
                aria-selected={origin === o.id}
                onClick={() => setOrigin(o.id)}
                className="loc-origin-btn"
              >
                {o.label}
              </button>
            ))}
          </div>

          <a
            href={directions}
            target="_blank"
            rel="noopener noreferrer"
            className="loc-directions-btn"
          >
            <Navigation aria-hidden />
            <span>Get directions</span>
          </a>
        </div>

        <ol className="loc-steps" aria-live="polite">
          {currentOrigin.steps.map((text, idx) => (
            <li key={`${origin}-${idx}`}>
              <span className="loc-step-num">0{idx + 1}</span>
              <span>{text}</span>
            </li>
          ))}
        </ol>

        <p className="loc-footnote">{clinic.address}</p>
      </div>
    </div>
  );
}
