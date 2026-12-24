import { useEffect, useRef } from "react";
import {
  angles,
  arc,
  rajkotTime,
  type Session,
  turn,
} from "@/lib/clinic-schedule";

export default function ClockFallback({
  sessions,
  active,
  reduced,
}: {
  sessions: readonly Session[];
  active: boolean;
  reduced: boolean;
}) {
  const hands = useRef<SVGGElement>(null);
  useEffect(() => {
    const nodes = hands.current!.children;
    function sync() {
      const stamp = Date.now(),
        a = angles(rajkotTime(stamp).minute, stamp);
      [a.hour, a.minute, a.second].forEach((r, i) =>
        nodes[i].setAttribute("transform", "rotate(" + (r * 360) / turn + ")"),
      );
    }
    sync();
    if (!active) return;
    const timer = setInterval(sync, reduced ? 1000 : 80);
    return () => clearInterval(timer);
  }, [active, reduced]);
  return (
    <svg className="hours-fallback" viewBox="-250 -250 500 500">
      <defs>
        <filter id="clock-gold">
          <feFlood floodColor="#ffe9b8" />
          <feComposite in2="SourceAlpha" operator="in" />
        </filter>
        <linearGradient id="case">
          <stop stopColor="#7f5b30" />
          <stop offset=".32" stopColor="#ffedbd" />
          <stop offset=".61" stopColor="#ab8245" />
          <stop offset=".9" stopColor="#f9e1aa" />
          <stop offset="1" stopColor="#896535" />
        </linearGradient>
        <radialGradient id="dial">
          <stop stopColor="#14604a" />
          <stop offset="1" stopColor="#052e26" />
        </radialGradient>
      </defs>
      <circle r="227" fill="url(#dial)" stroke="url(#case)" strokeWidth="19" />
      <circle r="211" fill="none" stroke="#cdb283" />
      {Array.from({ length: 60 }, (_, i) => (
        <path
          key={i}
          d={i % 5 ? "M0 -205v7" : "M0 -205v20"}
          strokeWidth={i % 5 ? 1.5 : 5}
          stroke="#f4daa2"
          transform={`rotate(${i * 6})`}
        />
      ))}
      {sessions.map((s) => {
        const a = arc(s),
          am = s.name === "Morning";
        return (
          <circle
            key={s.name}
            r={am ? 175 : 162}
            fill="none"
            stroke={am ? "#5fdaa6" : "#e6bb75"}
            strokeWidth={6}
            transform={`rotate(${(a.start * 360) / turn - 90})`}
            pathLength={1}
            strokeDasharray={a.length / turn + " 1"}
          />
        );
      })}
      <g fill="#f8e7bf" textAnchor="middle" fontSize={13} letterSpacing={1}>
        <image
          filter="url(#clock-gold)"
          href="/images/aastha-clinic-icon.png"
          x="-24"
          y="-121"
          width="48"
          height="47"
        />
        <text y="-51">AASTHA CLINIC</text>
        {sessions.some((s) => s.name === "Morning") && (
          <text x="-102" y="-84">
            AM
          </text>
        )}
        {sessions.some((s) => s.name === "Evening") && (
          <text x="-85" y="115">
            PM
          </text>
        )}
      </g>
      <g ref={hands} strokeLinecap="round">
        <path d="M0 17V-101" stroke="#deb272" strokeWidth={13} />
        <path d="M0 22V-151" stroke="#f9dfac" strokeWidth={8} />
        <path d="M0 35V-185" stroke="#fff8e9" strokeWidth={2} />
      </g>
      <circle r={11} fill="url(#case)" />
    </svg>
  );
}
