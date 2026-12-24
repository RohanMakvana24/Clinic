"use client";
import { useEffect, useRef, useState } from "react";
import { Compass, Map, Navigation, X } from "lucide-react";
import { gsap } from "@/lib/gsap";
import { clinic } from "@/lib/clinic-data";
import { directions } from "@/lib/doctor-chapters";

// Illustrative map: viewBox 1000 × 700. Chandreshnagar Main Road runs along
// y = 400, the cross road along x = 440, and Mayani Chowk sits where they meet.
// Every route ends in a heartbeat trace that leads into the clinic door.
const beat = "l10 -10 l10 22 l12 -52 l12 64 l10 -24";
export const origins = [
  {
    id: "north",
    label: "From North",
    d: `M440 -10 V400 H500 ${beat} H600 Q620 400 620 386`,
  },
  {
    id: "west",
    label: "From West",
    d: `M-10 400 H500 ${beat} H600 Q620 400 620 386`,
  },
  {
    id: "south",
    label: "From South",
    d: `M440 710 V400 H500 ${beat} H600 Q620 400 620 386`,
  },
  {
    id: "east",
    label: "From East",
    d: `M1010 400 H760 l-10 10 l-10 -22 l-12 52 l-12 -64 l-10 24 H640 Q620 400 620 386`,
  },
] as const;
export type Origin = (typeof origins)[number]["id"];

// Only facts from the address: the map is illustrative, so no turn-by-turn
// claims about the real streets.
const steps: Record<Origin, string[]> = {
  north: [
    "Head toward Mayani Chowk",
    "Take Chandreshnagar Main Road",
    "Look for Backbone Shopping Center",
  ],
  south: [
    "Head toward Mayani Chowk",
    "Take Chandreshnagar Main Road",
    "Look for Backbone Shopping Center",
  ],
  west: [
    "Follow Chandreshnagar Main Road",
    "Pass Mayani Chowk",
    "Look for Backbone Shopping Center",
  ],
  east: [
    "Follow Chandreshnagar Main Road",
    "The clinic is near Mayani Chowk",
    "Look for Backbone Shopping Center",
  ],
};

function blocks() {
  // Deterministic city blocks that keep clear of the two main roads and the clinic.
  const out: [number, number, number, number][] = [];
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 24; y < 690; y += 92)
    for (let x = 18; x < 990; x += 108) {
      const w = 62 + rand() * 30,
        h = 48 + rand() * 26;
      const nearRoad = (x < 480 && x + w > 400) || (y < 440 && y + h > 360);
      const nearClinic = x < 690 && x + w > 560 && y < 400 && y + h > 300;
      if (!nearRoad && !nearClinic && rand() > 0.12) out.push([x, y, w, h]);
    }
  return out;
}

const city = blocks();

export default function PulseMap({ reduced }: { reduced: boolean }) {
  const stage = useRef<HTMLDivElement>(null),
    plane = useRef<HTMLDivElement>(null),
    route = useRef<SVGPathElement>(null),
    dot = useRef<SVGGElement>(null);
  const [origin, setOrigin] = useState<Origin>("north");
  const [live, setLive] = useState(false);
  const [seen, setSeen] = useState(false);
  const path = origins.find((o) => o.id === origin)!.d;
  // The route that the traveller last reached; a new route resets it.
  const [reached, reach] = useState<string | null>(null);
  const arrived = seen && (reduced || reached === path);

  // Start the first route only once the map is on screen.
  useEffect(() => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(stage.current!);
    return () => io.disconnect();
  }, []);

  // Draw the route and run the traveller along it.
  useEffect(() => {
    if (!seen || live) return;
    const p = route.current!,
      g = dot.current!;
    const length = p.getTotalLength();
    const place = (t: number) => {
      p.style.strokeDashoffset = String(1 - t);
      const pt = p.getPointAtLength(t * length);
      g.setAttribute("transform", `translate(${pt.x} ${pt.y})`);
    };
    if (reduced) {
      place(1);
      return;
    }
    const state = { t: 0 };
    place(0);
    const tween = gsap.to(state, {
      t: 1,
      duration: 2.1,
      ease: "power2.inOut",
      onUpdate: () => place(state.t),
      onComplete: () => reach(path),
    });
    return () => {
      tween.kill();
    };
  }, [path, seen, live, reduced]);

  // Pointer tilt: the plane leans toward the cursor (fine pointers only).
  useEffect(() => {
    if (
      reduced ||
      live ||
      !matchMedia("(hover:hover) and (pointer:fine)").matches
    )
      return;
    const el = stage.current!,
      target = plane.current!;
    const rx = gsap.quickTo(target, "--px", { duration: 0.6, ease: "power3" }),
      rz = gsap.quickTo(target, "--pz", { duration: 0.6, ease: "power3" });
    function move(e: PointerEvent) {
      const r = el.getBoundingClientRect();
      rz(((e.clientX - r.left) / r.width - 0.5) * 10);
      rx(((e.clientY - r.top) / r.height - 0.5) * -8);
    }
    function reset() {
      rx(0);
      rz(0);
    }
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", reset);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", reset);
    };
  }, [reduced, live]);

  function pick(id: Origin) {
    setOrigin(id);
  }

  return (
    <div className="pm" data-arrived={arrived} data-seen={seen}>
      <div className="pm-stage" ref={stage}>
        {live ? (
          <iframe
            className="pm-live"
            title="Live map of Aastha Clinic"
            src={
              "https://www.google.com/maps?output=embed&q=" +
              encodeURIComponent("Aastha Clinic, " + clinic.address)
            }
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        ) : (
          <div className="pm-plane" ref={plane}>
            <svg viewBox="0 0 1000 700" aria-hidden className="pm-svg">
              <rect width="1000" height="700" fill="#f1e7d4" />
              <path
                d="M690 520 C760 470 900 490 960 560 C990 640 860 690 760 660 C690 640 650 580 690 520Z"
                fill="#dfe3cc"
              />
              <g>
                {city.map(([x, y, w, h], i) => (
                  <g key={i}>
                    <rect
                      x={x + 4}
                      y={y + 6}
                      width={w}
                      height={h}
                      rx={7}
                      fill="#dccbab"
                    />
                    <rect
                      x={x}
                      y={y}
                      width={w}
                      height={h}
                      rx={7}
                      fill="#ebdfc8"
                    />
                  </g>
                ))}
              </g>
              <g stroke="#fbf6ec" strokeLinecap="round" fill="none">
                <path d="M0 150 Q300 210 440 400" strokeWidth="14" />
                <path
                  d="M120 700 Q300 560 440 560 T1000 600"
                  strokeWidth="12"
                />
                <path d="M780 0 Q760 220 860 400 T900 700" strokeWidth="12" />
                <path d="M-10 400 H1010" strokeWidth="34" />
                <path d="M440 -10 V710" strokeWidth="30" />
              </g>
              <g
                stroke="#e2d4ba"
                strokeDasharray="14 14"
                strokeWidth="2"
                fill="none"
              >
                <path d="M-10 400 H1010" />
                <path d="M440 -10 V710" />
              </g>
              <circle cx="440" cy="400" r="40" fill="#fbf6ec" />
              <circle
                cx="440"
                cy="400"
                r="20"
                fill="#dfe3cc"
                stroke="#cdbb98"
                strokeWidth="2"
              />
              <text x="860" y="388" className="pm-road">
                Chandreshnagar Main Road
              </text>
              <g className="pm-clinic">
                <rect
                  x="582"
                  y="318"
                  width="78"
                  height="62"
                  rx="9"
                  fill="#cbb58e"
                />
                <rect
                  x="576"
                  y="310"
                  width="78"
                  height="62"
                  rx="9"
                  fill="#f7efe0"
                  stroke="#a98348"
                  strokeWidth="2"
                />
                <path
                  d="M600 330h30M600 342h30M600 354h18"
                  stroke="#d1bf9c"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              </g>
              {origins.map((o) => (
                <path
                  key={o.id}
                  d={o.d}
                  className="pm-ghost"
                  data-on={o.id === origin}
                  pathLength={1}
                />
              ))}
              <path ref={route} d={path} className="pm-route" pathLength={1} />
              <path d={path} className="pm-flow" pathLength={1} />
              <g ref={dot} className="pm-dot">
                <circle r="16" />
                <circle r="7" />
              </g>
            </svg>
            <div className="pm-tag" style={{ left: "44%", top: "63%" }}>
              Mayani Chowk
            </div>
            <div className="pm-pin" style={{ left: "62%", top: "44.5%" }}>
              <span className="pm-ring" />
              <span className="pm-ring" />
              <b>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d="M12 21s-7-6.2-7-11.2A7 7 0 0 1 19 9.8C19 14.8 12 21 12 21Z" />
                  <path
                    d="M8.5 10.3h2l1-2 1.6 4 1-2h1.4"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </b>
              <em>Aastha Clinic</em>
            </div>
            <Compass className="pm-compass" aria-hidden />
          </div>
        )}
        <span className="pm-note">
          {live ? "Google Maps" : "Illustrative map · not to scale"}
        </span>
      </div>

      <div className="pm-bar">
        {!live && (
          <div
            className="pm-origins"
            role="radiogroup"
            aria-label="Where are you coming from?"
          >
            {origins.map((o) => (
              <button
                key={o.id}
                role="radio"
                aria-checked={o.id === origin}
                onClick={() => pick(o.id)}
              >
                {o.label}
              </button>
            ))}
          </div>
        )}
        <div className="pm-actions">
          <button onClick={() => setLive((l) => !l)} aria-pressed={live}>
            {live ? <X /> : <Map />}
            {live ? "Illustrated view" : "Live map"}
          </button>
          <a href={directions} target="_blank" rel="noopener noreferrer">
            <Navigation />
            Get directions
          </a>
        </div>
      </div>
      {!live && (
        <ol className="pm-steps" aria-live="polite">
          {steps[origin].map((s, i) => (
            <li key={origin + i} style={{ animationDelay: i * 0.12 + "s" }}>
              {s}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
