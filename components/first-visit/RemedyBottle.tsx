import { forwardRef } from "react";
import { clinic } from "@/lib/clinic-data";

// Globules packed in the bottle body, bottom row first, so filling in index
// order stacks them from the bottom up. Deterministic: same on server and client.
function pack() {
  const out: { x: number; y: number; r: number }[] = [];
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let row = 0; row < 17; row++) {
    const y = 462 - row * 15.2;
    const shift = row % 2 ? 9 : 0;
    for (let x = 80 + shift; x <= 222; x += 18)
      out.push({
        x: x + (rand() - 0.5) * 3,
        y: y + (rand() - 0.5) * 3,
        r: 8.2 + rand() * 1.4,
      });
  }
  return out;
}
export const globules = pack();

const body =
  "M60 196 Q60 152 104 142 V104 H196 V142 Q240 152 240 196 V444 Q240 482 204 482 H96 Q60 482 60 444 Z";

/** Stage: 0 empty · 1 filling · 2 corked · 3 labelled · 4 follow-up tag.
 *  The fill level itself is the CSS variable --n (globules shown). */
const RemedyBottle = forwardRef<
  SVGSVGElement,
  { stage: number; filling: boolean }
>(function RemedyBottle({ stage, filling }, ref) {
  return (
    <svg
      ref={ref}
      className="rb"
      viewBox="0 0 300 540"
      data-stage={stage}
      data-filling={filling}
      aria-hidden
    >
      <defs>
        <clipPath id="rb-body">
          <path d={body} />
        </clipPath>
        <linearGradient id="rb-glass" x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.18" stopColor="#f3eee2" stopOpacity="0.25" />
          <stop offset="0.75" stopColor="#e9e1cf" stopOpacity="0.15" />
          <stop offset="1" stopColor="#cdbf9f" stopOpacity="0.45" />
        </linearGradient>
        <radialGradient id="rb-pill" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.6" stopColor="#f8f3e8" />
          <stop offset="1" stopColor="#ddd2bb" />
        </radialGradient>
        <linearGradient id="rb-cork" x1="0" x2="1">
          <stop offset="0" stopColor="#b5834c" />
          <stop offset="0.45" stopColor="#d9ac72" />
          <stop offset="1" stopColor="#a8773f" />
        </linearGradient>
      </defs>

      <ellipse cx="150" cy="496" rx="118" ry="16" fill="#4a3a2022" />
      {/* A stream of globules falling into the neck while it fills. */}
      <g className="rb-stream">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <circle
            key={i}
            cx={142 + ((i * 7) % 17)}
            cy={-30}
            r={8.5}
            fill="url(#rb-pill)"
            stroke="#d9ceb6"
            strokeWidth="0.8"
            style={{ animationDelay: i * 0.13 + "s" }}
          />
        ))}
      </g>
      <g clipPath="url(#rb-body)">
        <rect x="60" y="100" width="180" height="390" fill="#f6f1e6" />
        {globules.map((g, i) => (
          <circle
            key={i}
            className="rb-pill"
            cx={g.x}
            cy={g.y}
            r={g.r}
            style={{ "--i": i } as React.CSSProperties}
          />
        ))}
      </g>
      <path d={body} fill="url(#rb-glass)" stroke="#c9b893" strokeWidth="3" />
      <path
        d="M78 210 Q76 180 96 166 M78 236 V430"
        stroke="#fff"
        strokeWidth="9"
        strokeLinecap="round"
        opacity="0.6"
        fill="none"
      />
      <rect
        x="96"
        y="96"
        width="108"
        height="16"
        rx="7"
        fill="#efe7d6"
        stroke="#c9b893"
        strokeWidth="3"
      />

      <g className="rb-label">
        <rect
          x="74"
          y="262"
          width="152"
          height="132"
          rx="10"
          fill="#fffaf0"
          stroke="#d9c7a6"
          strokeWidth="2"
        />
        <rect x="74" y="262" width="152" height="12" rx="6" fill="#046c4b" />
        <text x="150" y="312" className="rb-l1">
          Aastha Clinic
        </text>
        <text x="150" y="336" className="rb-l2">
          {clinic.doctor}
        </text>
        <path d="M100 356h100" stroke="#a98348" strokeWidth="1.5" />
        <text x="150" y="378" className="rb-l3">
          Take as directed
        </text>
      </g>

      <g className="rb-cork">
        <rect
          x="108"
          y="40"
          width="84"
          height="66"
          rx="11"
          fill="url(#rb-cork)"
        />
        <path
          d="M120 58h8M146 52h6M168 64h9M128 84h7M160 90h8M178 78h5"
          stroke="#8a5f2e"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.5"
        />
        <rect x="108" y="40" width="84" height="12" rx="6" fill="#e3b97f" />
      </g>

      <g className="rb-tag">
        <path
          d="M196 112 Q236 128 246 168"
          fill="none"
          stroke="#a98348"
          strokeWidth="2"
        />
        <g transform="rotate(14 262 196)">
          <path
            d="M232 170 h52 a6 6 0 0 1 6 6 v46 a6 6 0 0 1 -6 6 h-52 a6 6 0 0 1 -6 -6 v-46 a6 6 0 0 1 6 -6Z"
            fill="#046c4b"
          />
          <circle cx="258" cy="180" r="4" fill="#f6f1e6" />
          <text x="258" y="204" className="rb-t">
            FOLLOW
          </text>
          <text x="258" y="218" className="rb-t">
            UP
          </text>
        </g>
      </g>
    </svg>
  );
});
export default RemedyBottle;
