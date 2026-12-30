"use client";

import { AppointmentDialog } from "../clinic-hours/AppointmentDialog";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CirclePlay,
  Clock,
  MapPin,
  Rotate3d,
  Stethoscope,
} from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { editorial } from "@/app/fonts";
import {useSite} from "../SitePreview";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useBrandTransition } from "../providers/BrandTransitionProvider";
import { OpenStatus } from "./OpenStatus";
import "./hero.css";

const Scene = dynamic(() => import("../three/HeroScene"), { ssr: false });

function Actions() {
  const modal = useRef<HTMLDialogElement>(null);
  return (
    <>
      <div className="hero-actions">
        <button onClick={() => modal.current?.showModal()}>
          <span className="btn-inner">
            <CalendarDays />
            Book Appointment
            <ArrowRight />
          </span>
        </button>
        <button onClick={() => { window.location.hash = "about-doctor"; }}>
          <span className="btn-inner">
            <CirclePlay />
            Meet The Doctor
          </span>
        </button>
      </div>
      <AppointmentDialog modal={modal} />
    </>
  );
}

function ClinicInfo() {
  const {clinic}=useSite();
  return (
    <div className="clinic-info">
      <a href="#about-doctor">
        <Stethoscope aria-hidden />
        <span>
          <strong>{clinic.doctor}</strong>
          {clinic.degree}
        </span>
        <ArrowUpRight aria-hidden />
      </a>
      <a href="#clinic-timings">
        <Clock aria-hidden />
        <span>
          <strong>Clinic Timings</strong>
          {clinic.weekdays.replace(/ (AM|PM)/g, "\u00a0$1")}
          <br />
          {clinic.sunday.replace(/ (AM|PM)/g, "\u00a0$1")}
        </span>
        <ArrowUpRight aria-hidden />
      </a>
      <a href="#contact">
        <MapPin aria-hidden />
        <span>
          <strong>Our Location</strong>
          {clinic.address}
        </span>
        <ArrowUpRight aria-hidden />
      </a>
    </div>
  );
}

export default function Hero() {
  const root = useRef<HTMLElement>(null);
  const motion = useRef({ x: 0, y: 0, scroll: 0 });
  const reduced = useReducedMotion();
  const { introDone } = useBrandTransition();
  const [revealed, setRevealed] = useState(false);
  const [active, setActive] = useState(true);
  const [live, setLive] = useState(false);
  const [dragged, setDragged] = useState(false);
  const handleLive = useCallback(() => setLive(true), []);
  const handleFirstDrag = useCallback(() => setDragged(true), []);
  useEffect(() => {
    const el = root.current!;
    let visible = true;
    const update = () => setActive(visible && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(el);
    const reveal = () => setRevealed(true);
    window.addEventListener("aastha:reveal", reveal);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("aastha:reveal", reveal);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  useEffect(() => {
    if (reduced) return;
    gsap.registerPlugin(ScrollTrigger);
    const el = root.current!;
    const disposers: Array<() => void> = [];
    const ctx = gsap.context(() => {
      // Scroll: eased scrub (not 1:1) so the hand-off feels weighted.
      gsap
        .timeline({
          scrollTrigger: {
            trigger: el,
            start: "top top",
            end: "bottom top",
            scrub: 0.8,
            onUpdate: (self) => {
              motion.current.scroll = self.progress;
            },
          },
        })
        .to(".hero-copy", { y: 70, opacity: 0.35, ease: "none" }, 0)
        .to(".clinic-info", { y: -28, ease: "none" }, 0);

      if (!matchMedia("(hover:hover) and (pointer:fine)").matches) return;

      // Cursor light: smoothed via a proxy so it glides rather than snaps.
      const spot = { x: 0.62, y: 0.42 };
      const paint = () => {
        el.style.setProperty("--mx", `${spot.x * 100}%`);
        el.style.setProperty("--my", `${spot.y * 100}%`);
      };
      const sx = gsap.quickTo(spot, "x", { duration: 0.9, ease: "power3.out", onUpdate: paint });
      const sy = gsap.quickTo(spot, "y", { duration: 0.9, ease: "power3.out", onUpdate: paint });

      // Restrained magnetic pull on both CTAs (moves the inner label only).
      const magnets = Array.from(el.querySelectorAll<HTMLElement>(".hero-actions button")).map((btn) => {
        const inner = btn.querySelector<HTMLElement>(".btn-inner")!;
        return {
          btn,
          x: gsap.quickTo(inner, "x", { duration: 0.45, ease: "power3.out" }),
          y: gsap.quickTo(inner, "y", { duration: 0.45, ease: "power3.out" }),
        };
      });

      const card = el.querySelector<HTMLElement>(".clinic-info");

      const move = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        const rect = el.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width;
        const ny = (e.clientY - rect.top) / rect.height;
        motion.current.x = 2 * nx - 1;
        motion.current.y = 2 * ny - 1;
        sx(nx);
        sy(ny);
        for (const m of magnets) {
          const b = m.btn.getBoundingClientRect();
          const over = m.btn.contains(e.target as Node);
          m.x(over ? (e.clientX - b.left - b.width / 2) * 0.14 : 0);
          m.y(over ? (e.clientY - b.top - b.height / 2) * 0.3 : 0);
        }
        if (card) {
          const c = card.getBoundingClientRect();
          card.style.setProperty("--cx", `${e.clientX - c.left}px`);
          card.style.setProperty("--cy", `${e.clientY - c.top}px`);
        }
      };
      const enter = () => el.setAttribute("data-pointer", "true");
      const reset = () => {
        el.removeAttribute("data-pointer");
        motion.current.x = motion.current.y = 0;
        for (const m of magnets) {
          m.x(0);
          m.y(0);
        }
      };
      el.addEventListener("pointerenter", enter);
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerleave", reset);
      disposers.push(() => {
        el.removeEventListener("pointerenter", enter);
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerleave", reset);
        reset();
      });
    }, el);
    return () => {
      disposers.splice(0).forEach((d) => d());
      ctx.revert();
    };
  }, [reduced]);
  const ready = revealed || introDone || reduced;
  return (
    <section
      id="home"
      data-section
      ref={root}
      className="clinic-hero"
      data-ready={ready}
      data-active={active}
    >
      <div className="hero-glow" aria-hidden />
      <div className="hero-stage">
        <div className="hero-copy">
          <p className="hero-kicker">
            <svg viewBox="0 0 64 24" fill="none" aria-hidden>
              <path d="M1 13h16l5-6 6 15 7-20 5 11h6l4-5 4 5h9" />
            </svg>
            Aastha Clinic · Rajkot
          </p>
          <h1 className={editorial.className}>
            <span>
              <b>Care Begins</b>
            </span>
            <span>
              <b>
                With{" "}
                <em>
                  Trust.
                  <svg viewBox="0 0 240 22" aria-hidden>
                    <path
                      d="M3 19Q155 -6 237 16Q140 8 3 21Z"
                      fill="currentColor"
                      stroke="currentColor"
                      pathLength="1"
                    />
                  </svg>
                </em>
              </b>
            </span>
          </h1>
          <p className="hero-description">
            Personalized consultation, genuine care,
            <br /> and a healthier you — at Aastha Clinic.
          </p>
          <Actions />
          <OpenStatus />
        </div>
        <div className="hero-art" aria-hidden data-live={live} data-dragged={dragged}>
          <Scene
            active={active}
            ready={ready}
            reduced={reduced}
            motion={motion}
            onLive={handleLive}
            onFirstDrag={handleFirstDrag}
          />
          {live && (
            <span className="drag-hint">
              <Rotate3d />
              Drag to rotate
            </span>
          )}
        </div>
      </div>
      <ClinicInfo />
    </section>
  );
}
