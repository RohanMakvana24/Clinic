"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { ArrowUpRight, ArrowRight, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { gsap } from "@/lib/gsap";
import { editorial } from "@/app/fonts";
import { principles } from "@/lib/care-principles";
import { clinic } from "@/lib/clinic-data";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import "./care.css";

const RibbonScene = dynamic(() => import("./RibbonScene"), { ssr: false });

export default function WhyAastha() {
  const section = useRef<HTMLElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const [index, select] = useState(0);
  const [near, setNear] = useState(false),
    [active, setActive] = useState(false),
    [live, setLive] = useState(false),
    [failed, setFailed] = useState(false);
  const [settled, settle] = useState(-1);
  const reduced = useReducedMotion();
  const onLive = useCallback(() => setLive(true), []),
    onFail = useCallback(() => setFailed(true), []);
  const show = live && !failed;
  const final = index === 3;
  const ready = final && (!show || !active || reduced || settled === 3);
  useEffect(() => {
    const el = section.current!,
      stage = el.querySelector(".care-art")!;
    const init = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          init.disconnect();
        }
      },
      { rootMargin: "350px" },
    );
    let visible = false;
    const update = () => setActive(visible && !document.hidden);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    init.observe(stage);
    io.observe(stage);
    document.addEventListener("visibilitychange", update);
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add(
      "(min-width: 960px) and (min-height: 720px) and (prefers-reduced-motion: no-preference)",
      () => {
        let last = -1;
        const sync = (trigger: ScrollTrigger) => {
          const chapter = Math.min(3, Math.floor(trigger.progress * 4));
          if (last !== chapter) {
            last = chapter;
            select(chapter);
          }
        };
        const trigger = ScrollTrigger.create({
          trigger: el,
          start: "top 12%",
          end: "bottom 92%",
          onUpdate: sync,
          onRefresh: sync,
        });
        // Earlier lazy sections can change height after the scroll range was measured.
        const observer = new ResizeObserver(() => trigger.refresh());
        observer.observe(el.parentElement!);
        return () => observer.disconnect();
      },
    );
    const ctx = gsap.context(() => {
      if (reduced) return;
      gsap.from(".care-heading span", {
        yPercent: 105,
        opacity: 0,
        duration: 0.9,
        stagger: 0.11,
        ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 88%", once: true },
      });
    }, el);
    return () => {
      init.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", update);
      media.revert();
      ctx.revert();
    };
  }, [reduced]);

  return (
    <section
      id="why-aastha"
      data-section
      ref={section}
      className="care"
      aria-labelledby="care-heading"
      data-live={show}
    >
      <div className="care-stage">
        <header className="care-heading">
          <p>
            <span>04 / Why Aastha Clinic</span>
          </p>
          <h2 id="care-heading" className={editorial.className}>
            <b>
              <span>More Than Medicine.</span>
            </b>{" "}
            <b>
              <span>A Human Connection.</span>
            </b>
          </h2>
          <p>
            <span>
              Care begins with understanding, grows through trust, and puts
              people at the center.
            </span>
          </p>
        </header>
        <div className="care-art" aria-hidden>
          {!show && (
            <Image src={`/images/care/${index}.webp`} alt="" fill unoptimized />
          )}
          {near && !failed && (
            <RibbonScene
              {...{ active, index, reduced, onLive, onFail }}
              onSettled={settle}
            />
          )}
        </div>
        <div className="care-story">
          <div
            className="care-list"
            role="group"
            aria-label="Care principles"
            onKeyDown={(e) => {
              const buttons = e.currentTarget.querySelectorAll("button");
              const n = Array.from(buttons).indexOf(
                e.target as HTMLButtonElement,
              );
              const next = (
                {
                  ArrowUp: n - 1,
                  ArrowLeft: n - 1,
                  ArrowDown: n + 1,
                  ArrowRight: n + 1,
                  Home: 0,
                  End: 3,
                } as Record<string, number>
              )[e.key];
              if (next === undefined) return;
              e.preventDefault();
              const i = (next + 4) % 4;
              buttons[i].focus({ preventScroll: true });
              select(i);
            }}
          >
            {principles.map((p, i) => (
              <button
                key={p.title}
                aria-pressed={index === i}
                aria-controls="care-detail"
                onClick={() => select(i)}
              >
                <span>0{i + 1}</span>
                {p.title}
                <ArrowUpRight aria-hidden />
              </button>
            ))}
          </div>
          <div id="care-detail" aria-live="polite" aria-atomic="true">
            {principles.map((p, i) => (
              <div key={p.title} aria-hidden={i !== index}>
                <div className="care-caption">
                  <strong>
                    0{i + 1} / 04　 {p.shape}
                  </strong>
                  <i style={{ scale: (i + 1) / 4 + " 1" }} />
                </div>
                <p>{p.body}</p>
              </div>
            ))}
          </div>
          <div className="care-finish" data-ready={ready}>
            <svg
              viewBox="0 0 260 50"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden
            >
              <path
                pathLength="1"
                d="M0 26H80L90 18L101 33L115 4L127 46L140 19L149 26H260"
              />
            </svg>
            <button
              disabled={!ready}
              onClick={() => dialog.current?.showModal()}
            >
              Book Consultation <ArrowRight size={18} />
            </button>
            {final && (
              <Image
                src="/images/aastha-clinic-icon.png"
                width={46}
                height={45}
                alt="Aastha Clinic"
                unoptimized
              />
            )}
          </div>
        </div>
      </div>
      <dialog
        ref={dialog}
        aria-label="Consultation demo"
        className="m-auto max-w-[min(92vw,440px)] rounded-3xl bg-ivory p-8 backdrop:bg-black/40"
      >
        <button
          aria-label="Close"
          className="absolute right-4 top-4"
          onClick={() => dialog.current?.close()}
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
