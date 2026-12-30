"use client";
import {useSite} from "../SitePreview";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Layers,
  Sunrise,
  Sunset,
} from "lucide-react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { gsap } from "@/lib/gsap";
import { editorial } from "@/app/fonts";
import {
  availability,
  daySchedule,
  days,
  sessionLabel,
  timeLabel,
} from "@/lib/clinic-schedule";
import { useISTTime } from "@/hooks/useISTTime";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { AppointmentDialog } from "./AppointmentDialog";
import ClockFallback from "./ClockFallback";
import "./hours.css";

const Scene = dynamic(() => import("./ClockScene"), { ssr: false });
const shortDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  month: "short",
  day: "numeric",
});
function Trace() {
  return (
    <svg
      className="hours-trace"
      viewBox="0 0 600 40"
      fill="none"
      stroke="currentColor"
      aria-hidden
    >
      <path
        pathLength="1"
        d="M0 20H242L250 14L258 25L269 2L281 38L294 14L303 20H600"
      />
    </svg>
  );
}
export default function ClinicHours() {
  const {hours}=useSite();
  const root = useRef<HTMLElement>(null),
    stage = useRef<HTMLDivElement>(null),
    modal = useRef<HTMLDialogElement>(null);
  const [near, init] = useState(false),
    [active, setActive] = useState(false),
    [live, setLive] = useState(false),
    [failed, setFailed] = useState(false);
  const [entered, setEntered] = useState(false),
    [exploded, explode] = useState(false);
  const [chosen, choose] = useState<number | null>(null);
  const reduced = useReducedMotion();
  const now = useISTTime();
  const selected = chosen ?? now?.day ?? 0;
  const day = now ? daySchedule(now, (selected - now.day + 7) % 7,hours) : null;
  const status = now ? availability(now,hours) : null;
  const onLive = useCallback(() => setLive(true), []),
    onFail = useCallback(() => setFailed(true), []);
  const show = live && !failed;
  // Keep the SVG clock under the 3D one until the cross-fade has finished.
  const [fadeDone, setFadeDone] = useState(false);
  const faded = show && fadeDone;
  useEffect(() => {
    if (!show) return;
    const id = setTimeout(() => setFadeDone(true), 700);
    return () => clearTimeout(id);
  }, [show]);
  useEffect(() => {
    const el = root.current!,
      art = stage.current!;
    let visible = false;
    const update = () => setActive(visible && !document.hidden);
    const preload = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        preload.disconnect();
        // Build the 3D clock in an idle slot, well before it is on screen.
        const go = () => init(true);
        if ("requestIdleCallback" in window)
          requestIdleCallback(go, { timeout: 700 });
        else setTimeout(go, 50);
      },
      { rootMargin: "1200px" },
    );
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      update();
    });
    preload.observe(art);
    io.observe(art);
    document.addEventListener("visibilitychange", update);
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: art,
        start: "top 84%",
        once: true,
        onEnter: () => setEntered(true),
        onLeave: () => setEntered(true),
      });
      if (reduced) return;
      gsap
        .timeline({
          scrollTrigger: { trigger: el, start: "top 90%", once: true },
        })
        .from(".hours-intro span", {
          yPercent: 105,
          opacity: 0,
          stagger: 0.09,
          ease: "power3.out",
          duration: 0.8,
        })
        .from(".hours-schedule", { opacity: 0, y: 14, duration: 0.65 }, 0.68)
        .from(
          ".hours-trace path",
          { strokeDasharray: 1, strokeDashoffset: 1, duration: 1.1 },
          0,
        );
      if (!matchMedia("(hover:hover) and (pointer:fine)").matches) return;
      const button = el.querySelector(".hours-book")!;
      const x = gsap.quickTo(button, "x", { duration: 0.3 }),
        y = gsap.quickTo(button, "y", { duration: 0.3 });
      function move(e: Event) {
        const b = button.getBoundingClientRect();
        x(((e as PointerEvent).clientX - b.left - b.width / 2) * 0.045);
        y(((e as PointerEvent).clientY - b.top - b.height / 2) * 0.13);
      }
      function reset() {
        x(0);
        y(0);
      }
      button.addEventListener("pointermove", move);
      button.addEventListener("pointerleave", reset);
      return () => {
        button.removeEventListener("pointermove", move);
        button.removeEventListener("pointerleave", reset);
      };
    }, el);
    return () => {
      preload.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", update);
      ctx.revert();
    };
  }, [reduced]);
  function pick(i: number) {
    choose(i === now?.day ? null : i);
  }
  return (
    <section
      ref={root}
      id="clinic-timings"
      data-section
      className="hours"
      aria-labelledby="hours-title"
    >
      <Trace />
      <div className="hours-layout">
        <div className="hours-intro">
          <p>
            <span>05 / Clinic Hours</span>
          </p>
          <h2 id="hours-title" className={editorial.className}>
            <b>
              <span>Time for</span>
            </b>{" "}
            <b>
              <span>Your Health.</span>
            </b>
          </h2>
          <p>
            <span>
              Find a convenient time to visit Aastha Clinic and discuss your
              healthcare needs.
            </span>
          </p>
          <div className="hours-now">
            <small>Current time in Rajkot</small>
            <time aria-live="off">{now ? timeLabel(now.minute) : "—"} IST</time>
          </div>
        </div>
        <div className="hours-visual" data-live={show}>
          <div className="hours-art" ref={stage} aria-hidden>
            {!faded && now && day && (
              <ClockFallback
                sessions={day.sessions}
                active={active && !show}
                reduced={reduced}
              />
            )}
            {near && !failed && day && (
              <Scene
                {...{ active, entered, reduced, exploded, onLive, onFail }}
                sessions={day.sessions}
                date={day.date}
              />
            )}
          </div>
          <div className="hours-control">
            {show && (
              <button
                aria-pressed={exploded}
                onClick={() => {
                  setEntered(true);
                  explode((v) => !v);
                }}
              >
                <Layers size={17} />
                {exploded ? "Return to Clock" : "Explore the Mechanism"}
              </button>
            )}
            {show && exploded && (
              <p>
                Case　·　Decorative gears　·　Dial　·　Hands　·　Glass & bezel
              </p>
            )}
          </div>
        </div>
        <div className="hours-schedule">
          <div className="hours-status">
            <strong>{status?.title}</strong>
            <p>{status?.message}</p>
          </div>
          <div className="hours-date">
            <strong>
              {day && days[selected]}{" "}
              {day && "· " + shortDate.format(new Date(day.date))}
            </strong>
            <button onClick={() => choose(null)}>
              Today{now ? " · " + days[now.day].slice(0, 3) : ""}
            </button>
          </div>
          <div
            role="group"
            aria-label="Consultation day"
            className="hours-days"
            onKeyDown={(e) => {
              const list = e.currentTarget.querySelectorAll("button");
              const n = Array.from(list).indexOf(e.target as HTMLButtonElement);
              const next = (
                {
                  ArrowLeft: (n + 6) % 7,
                  ArrowRight: (n + 1) % 7,
                  Home: 0,
                  End: 6,
                } as Record<string, number>
              )[e.key];
              if (next === undefined) return;
              e.preventDefault();
              pick(next);
              list[next].focus({ preventScroll: true });
            }}
          >
            {days.map((name, i) => (
              <button
                key={name}
                aria-label={name}
                aria-current={now?.day === i ? "date" : undefined}
                aria-pressed={day ? selected === i : false}
                onClick={() => pick(i)}
              >
                {name.slice(0, 3)}
              </button>
            ))}
          </div>
          <div aria-live="polite" aria-atomic="true">
            <span className="sr-only">{days[selected]}</span>
            {(["Morning", "Evening"] as const).map((name, i) => {
              const slot = day?.sessions.find((s) => s.name === name);
              const Icon = i ? Sunset : Sunrise;
              return (
                <div
                  className="hours-row"
                  key={name}
                  data-current={
                    !!slot && selected === now?.day && slot === status?.active
                  }
                >
                  <Icon size={22} strokeWidth={1.6} />
                  <div>
                    {name} Consultation
                    <small>{i ? "PM · Inner ring" : "AM · Outer ring"}</small>
                  </div>
                  <strong key={day?.date}>
                    {!day ? "—" : slot ? sessionLabel(slot) : "Closed"}
                  </strong>
                </div>
              );
            })}
          </div>
          <button
            className="hours-book"
            onClick={() => modal.current?.showModal()}
          >
            <CalendarDays size={18} />
            Book Appointment
            <ArrowRight size={18} />
          </button>
          <AppointmentDialog modal={modal} />
        </div>
      </div>
      <Trace />
    </section>
  );
}
