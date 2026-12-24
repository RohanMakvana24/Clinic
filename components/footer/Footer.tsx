"use client";
import { useEffect, useRef } from "react";
import Image from "next/image";
import { ArrowUp, ArrowUpRight, HeartPulse, MapPin, Clock } from "lucide-react";
import { gsap } from "@/lib/gsap";
import { editorial } from "@/app/fonts";
import { clinic } from "@/lib/clinic-data";
import { directions } from "@/lib/doctor-chapters";
import { NAV_ITEMS } from "@/components/navigation/nav-items";
import { OpenStatus } from "@/components/hero/OpenStatus";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useISTTime } from "@/hooks/useISTTime";
import "./footer.css";

// One heartbeat (P wave, QRS spike, T wave) as offsets from its centre.
const beat: [number, number][] = [
  [-46, 0],
  [-34, -7],
  [-24, 0],
  [-12, 0],
  [-6, 10],
  [0, -54],
  [7, 34],
  [13, 0],
  [26, 0],
  [36, -12],
  [48, 0],
];
function trace(x: number, a: number) {
  let d = "M0 60";
  for (const [dx, dy] of beat)
    d += ` L${(x + dx).toFixed(1)} ${(60 + dy * a).toFixed(1)}`;
  return d + " L1000 60";
}

export default function Footer() {
  const root = useRef<HTMLElement>(null),
    stage = useRef<HTMLDivElement>(null),
    line = useRef<SVGPathElement>(null),
    glow = useRef<SVGPathElement>(null);
  const reduced = useReducedMotion();
  // Year from the clinic clock (null during prerender, so nothing unstable).
  const now = useISTTime();

  // The pulse line: a heartbeat sweeps across on its own, and follows the
  // cursor while it is over the wordmark. Renders only while on screen.
  useEffect(() => {
    const el = stage.current!,
      p = line.current!,
      g = glow.current!;
    const s = { x: 500, a: reduced ? 1 : 0 };
    const draw = () => {
      const d = trace(s.x, s.a);
      p.setAttribute("d", d);
      g.setAttribute("d", d);
      el.style.setProperty("--mx", s.x / 10 + "%");
    };
    draw();
    if (reduced) return;
    const sweep = gsap
      .timeline({ repeat: -1, repeatDelay: 0.9, paused: true })
      .fromTo(s, { x: -60 }, { x: 1060, duration: 2.4, ease: "none" }, 0)
      .fromTo(s, { a: 0 }, { a: 1, duration: 0.3 }, 0);
    const toX = gsap.quickTo(s, "x", { duration: 0.35, ease: "power3" }),
      toA = gsap.quickTo(s, "a", { duration: 0.3, ease: "power2" });
    let hovering = false,
      visible = false;
    const tick = () => draw();
    const run = () => {
      gsap.ticker.remove(tick);
      if (!visible) return sweep.pause();
      gsap.ticker.add(tick);
      if (hovering) sweep.pause();
      else sweep.play();
    };
    function move(e: PointerEvent) {
      const r = el.getBoundingClientRect();
      if (!hovering) {
        hovering = true;
        run();
      }
      toX(((e.clientX - r.left) / r.width) * 1000);
      toA(1);
    }
    function leave() {
      hovering = false;
      toA(0);
      gsap.delayedCall(0.35, () => !hovering && run());
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      run();
    });
    io.observe(el);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      io.disconnect();
      gsap.ticker.remove(tick);
      sweep.kill();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [reduced]);

  return (
    <footer ref={root} className="ft" aria-labelledby="ft-title">
      <div className="ft-cta">
        <h2 id="ft-title" className={editorial.className}>
          Your health, <em>in caring hands.</em>
        </h2>
        <a href="#contact" className="ft-book">
          Book Appointment <ArrowUpRight />
        </a>
      </div>

      <div className="ft-pulse" ref={stage} aria-hidden>
        <span className={"ft-word " + editorial.className}>Aastha</span>
        <span className={"ft-word ft-word-lit " + editorial.className}>
          Aastha
        </span>
        <svg viewBox="0 0 1000 120" preserveAspectRatio="none">
          <path ref={glow} className="ft-glow" />
          <path ref={line} className="ft-line" />
        </svg>
      </div>

      <div className="ft-grid">
        <div className="ft-brand">
          <div className="ft-mark">
            <Image
              src="/images/aastha-clinic-icon.png"
              alt=""
              width={52}
              height={52}
            />
            <div>
              <strong>Aastha Clinic</strong>
              <span lang="gu">આસ્થા ક્લીનીક</span>
            </div>
          </div>
          <p>
            Homeopathic care in Rajkot with {clinic.doctor}, {clinic.degree}.
          </p>
          <OpenStatus />
        </div>

        <nav aria-label="Footer">
          <h3>Explore</h3>
          <ul>
            {NAV_ITEMS.map((n) => (
              <li key={n.id}>
                <a href={"#" + n.id}>{n.label}</a>
              </li>
            ))}
            <li>
              <a href="#first-visit">Your First Visit</a>
            </li>
            <li>
              <a href="#faq">Questions</a>
            </li>
          </ul>
        </nav>

        <div>
          <h3>
            <Clock /> Hours
          </h3>
          <p>{clinic.weekdays}</p>
          <p>{clinic.sunday}</p>
        </div>

        <div>
          <h3>
            <MapPin /> Visit
          </h3>
          <address>{clinic.address}</address>
          <a
            className="ft-link"
            href={directions}
            target="_blank"
            rel="noopener noreferrer"
          >
            Get directions <ArrowUpRight />
          </a>
        </div>
      </div>

      <div className="ft-bottom">
        <span>
          © {now ? new Date(now.date).getUTCFullYear() + " " : ""}Aastha Clinic,
          Rajkot.
        </span>
        <span>Demo content · Details await clinic confirmation.</span>
        <button
          className="ft-top"
          onClick={() =>
            window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" })
          }
        >
          <HeartPulse className="ft-heart" />
          Back to top
          <ArrowUp />
        </button>
      </div>
    </footer>
  );
}
