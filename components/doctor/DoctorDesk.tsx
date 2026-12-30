"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  UserRound,
  Leaf,
  Hospital,
  Target,
  LampDesk,
  ArrowRight,
  X,
} from "lucide-react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { gsap } from "@/lib/gsap";
import { editorial } from "@/app/fonts";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { chapters, actionLabel, directions } from "@/lib/doctor-chapters";
import {useSite} from "../SitePreview";
import "./desk.css";

const Scene = dynamic(() => import("./DeskScene"), { ssr: false });
const icons = [UserRound, Leaf, Hospital, Target];
export default function DoctorDesk() {
  const {clinic}=useSite();
  const root = useRef<HTMLElement>(null),
    modal = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  const [near, setNear] = useState(false),
    [active, setActive] = useState(false),
    [entered, enter] = useState(false);
  const [failed, fail] = useState(false),
    [live, setLive] = useState(false),
    [lit, setLit] = useState(true);
  const [index, select] = useState(0),
    [page, setPage] = useState(0);
  const onLive = useCallback(() => setLive(true), []),
    onFail = useCallback(() => fail(true), []),
    toggle = useCallback(() => setLit((l) => !l), []);
  const show = live && !failed;
  const current = show && active && !reduced ? page : index,
    data = chapters[current];
  const action = useCallback((i: number) => {
    if (i === 2) window.open(directions, "_blank", "noopener,noreferrer");
    else modal.current?.showModal();
  }, []);
  useEffect(() => {
    const el = root.current!,
      stage = el.querySelector(".desk-viewport")!;
    let visible = false,
      alive = true;
    const update = () => setActive(visible && !document.hidden);
    const init = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        init.disconnect();
        // Build the heavy 3D scene in an idle slot, well before it is on
        // screen, instead of in the middle of a scroll.
        document.fonts.ready.then(() => {
          if (!alive) return;
          const go = () => alive && setNear(true);
          if ("requestIdleCallback" in window)
            requestIdleCallback(go, { timeout: 700 });
          else setTimeout(go, 50);
        });
      },
      { rootMargin: "1200px" },
    );
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    init.observe(stage);
    io.observe(stage);
    document.addEventListener("visibilitychange", update);
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: stage,
        start: "top 78%",
        once: true,
        onEnter: () => enter(true),
        onLeave: () => enter(true),
      });
      if (!reduced)
        gsap.from(".desk-heading span", {
          yPercent: 110,
          opacity: 0,
          stagger: 0.1,
          duration: 0.85,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 90%", once: true },
        });
    }, el);
    return () => {
      alive = false;
      ctx.revert();
      init.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [reduced]);
  function step(n: number) {
    select((i) => Math.max(0, Math.min(3, i + n)));
  }
  return (
    <section
      ref={root}
      id="about-doctor"
      data-section
      aria-labelledby="desk-title"
      className="doctor-desk"
      data-live={show}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          step(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <div className="desk-stage">
        <div className="desk-heading">
          <p>
            <span>03 / Meet Your Doctor</span>
          </p>
          <h2 id="desk-title" className={editorial.className}>
            <span>
              The <em>Doctor’s Desk.</em>
            </span>
          </h2>
          <p>
            <span>
              A closer look at the person, the practice, and the care behind
              Aastha Clinic.
            </span>
          </p>
        </div>
        <div className="desk-viewport" aria-hidden>
          {near && !failed && (
            <Scene
              {...{
                active,
                entered,
                index,
                lit,
                reduced,
                toggle,
                onLive,
                onFail,
              }}
              onAction={action}
              onSelect={select}
              onPage={setPage}
            />
          )}
        </div>
      </div>
      <div className="desk-controls">
        <button
          aria-label="Previous page"
          disabled={!index}
          onClick={() => step(-1)}
        >
          <ChevronLeft />
        </button>
        {chapters.map(({ tab }, i) => {
          const Icon = icons[i];
          return (
            <button
              key={tab}
              aria-pressed={index === i}
              onClick={() => select(i)}
            >
              <Icon />
              {tab}
            </button>
          );
        })}
        <button
          aria-label="Next page"
          disabled={index === 3}
          onClick={() => step(1)}
        >
          <ChevronRight />
        </button>
        {show && (
          <button
            className="desk-lamp"
            aria-label="Desk lamp"
            aria-pressed={lit}
            onClick={toggle}
          >
            <LampDesk />
          </button>
        )}
      </div>
      <p className="desk-instruction">
        0{current + 1} / 04　 Turn the page to discover more.
      </p>
      <article className="desk-reading" aria-live="polite">
        <div>
          <p>
            {clinic.doctor} · {clinic.degree}
          </p>
          <h3 className={editorial.className}>{data.title}</h3>
          <p>{data.body}</p>
          {data.themes.length > 0 && (
            <ul>
              {data.themes.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          )}
        </div>
        <button onClick={() => action(current)}>
          {actionLabel(current)} <ArrowRight />
        </button>
      </article>
      <small>
        Demo content · Clinic details and proposed messaging await approval.
      </small>
      <dialog
        ref={modal}
        aria-label="Consultation demo"
        className="m-auto max-w-[min(92vw,440px)] rounded-3xl bg-ivory p-8 backdrop:bg-black/40"
      >
        <button
          className="absolute right-4 top-4"
          aria-label="Close"
          onClick={() => modal.current?.close()}
        >
          <X />
        </button>
        <h3 className="mb-3 text-xl font-bold">Consultation demo</h3>
        <p>Online booking is unavailable. No appointment has been made.</p>
        <p className="my-4">
          {clinic.weekdays}
          <br />
          {clinic.sunday}
        </p>
        <p>{clinic.address}</p>
      </dialog>
    </section>
  );
}
