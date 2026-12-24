"use client";
import { useEffect, useRef, useState } from "react";
import { Check, ClipboardList, MapPin, Pill, Stethoscope } from "lucide-react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { gsap } from "@/lib/gsap";
import { editorial } from "@/app/fonts";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import RemedyBottle, { globules } from "./RemedyBottle";
import "./visit.css";

// Demo copy: general first-visit guidance, awaiting the clinic's approval.
const steps = [
  {
    icon: MapPin,
    title: "Arrive",
    body: "Reach Aastha Clinic near Mayani Chowk. A short registration takes your name, age and contact details.",
    bring: [
      "Previous reports or prescriptions",
      "A list of medicines you take now",
    ],
  },
  {
    icon: Stethoscope,
    title: "Consultation",
    body: "The doctor listens to your whole story: symptoms, sleep, appetite, mood and history. Homeopathic case-taking is detailed, so a first visit takes longer.",
    bring: ["When your symptoms started", "What makes them better or worse"],
  },
  {
    icon: Pill,
    title: "Your remedy",
    body: "A remedy is chosen for you and given with clear instructions on how and when to take it.",
    bring: [
      "Ask about dosage and timing",
      "Note any diet advice you are given",
    ],
  },
  {
    icon: ClipboardList,
    title: "Follow-up",
    body: "Your progress is reviewed at follow-up visits, and your treatment is adjusted if needed.",
    bring: [
      "Keep a simple symptom diary",
      "Book your follow-up before you leave",
    ],
  },
];
const total = steps.reduce((n, s) => n + s.bring.length, 0);
const ticks = Array.from({ length: 96 }, (_, i) => i);

// Scroll progress → bottle: fills, then cork, label and follow-up tag.
function stageAt(p: number) {
  return p < 0.04 ? 0 : p < 0.5 ? 1 : p < 0.6 ? 2 : p < 0.88 ? 3 : 4;
}

export default function FirstVisit() {
  const root = useRef<HTMLElement>(null),
    pin = useRef<HTMLDivElement>(null),
    bottle = useRef<SVGSVGElement>(null);
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  const [stage, setStage] = useState(0);
  const [ticked, setTicked] = useState<Set<string>>(new Set());

  useEffect(() => {
    const el = pin.current!,
      svg = bottle.current!;
    const apply = (p: number) => {
      const fill = Math.min(1, Math.max(0, (p - 0.03) / 0.45));
      svg.style.setProperty("--n", String(Math.round(fill * globules.length)));
      el.style.setProperty("--p", String(p));
      // The dial turns a quarter per step; the active step faces the text.
      el.style.setProperty("--rot", -p * 270 + "deg");
      setStep(Math.min(3, Math.round(p * 3)));
      setStage(stageAt(p));
    };
    if (reduced) {
      apply(1);
      return;
    }
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: "+=260%",
        pin: true,
        scrub: 0.6,
        onUpdate: (t) => apply(t.progress),
        onRefresh: (t) => apply(t.progress),
      });
    }, root);
    return () => ctx.revert();
  }, [reduced]);

  function toggle(item: string) {
    setTicked((t) => {
      const next = new Set(t);
      if (!next.delete(item)) next.add(item);
      return next;
    });
  }
  function jump(i: number) {
    // Scroll to the point where step i is in front.
    const st = ScrollTrigger.getAll().find((t) => t.pin === pin.current);
    if (!st) return setStep(i);
    window.scrollTo({
      top: st.start + ((st.end - st.start) * i) / 3 + 1,
      behavior: reduced ? "auto" : "smooth",
    });
  }
  const ready = ticked.size === total;
  const current = steps[step];
  const Icon = current.icon;

  return (
    <section
      ref={root}
      id="first-visit"
      data-section
      className="visit"
      aria-labelledby="visit-title"
    >
      <div className="visit-pin" ref={pin} data-reduced={reduced}>
        <span className={"visit-rx " + editorial.className} aria-hidden>
          ℞
        </span>

        <div className="visit-copy">
          <p className="visit-eyebrow">06 / Your First Visit</p>
          <h2 id="visit-title" className={editorial.className}>
            What to <em>expect.</em>
          </h2>

          <div className="visit-card" key={step}>
            <div className="visit-card-head">
              <span className={"visit-big " + editorial.className}>
                0{step + 1}
              </span>
              <div>
                <small>
                  <Icon /> Step {step + 1} of 4
                </small>
                <h3 className={editorial.className}>{current.title}</h3>
              </div>
            </div>
            <p>{current.body}</p>
            <ul aria-label={"Checklist for " + current.title}>
              {current.bring.map((item) => (
                <li key={item}>
                  <button
                    role="checkbox"
                    aria-checked={ticked.has(item)}
                    onClick={() => toggle(item)}
                  >
                    <i>
                      <Check />
                    </i>
                    {item}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="visit-ready" data-ready={ready} aria-live="polite">
            <span className="visit-bar">
              <span style={{ width: (ticked.size / total) * 100 + "%" }} />
            </span>
            <strong>
              {ticked.size}/{total}
            </strong>
            {ready ? "You're ready for your visit." : "Your visit checklist"}
            <a href="#contact">Request appointment</a>
          </div>
        </div>

        <div className="visit-dial">
          <div className="visit-ring" aria-hidden>
            <svg viewBox="0 0 600 600">
              <circle cx="300" cy="300" r="286" className="vr-base" />
              <circle
                cx="300"
                cy="300"
                r="286"
                className="vr-progress"
                pathLength={1}
              />
              {ticks.map((i) => (
                <line
                  key={i}
                  x1="300"
                  y1={i % 8 ? 26 : 18}
                  x2="300"
                  y2={i % 8 ? 34 : 40}
                  transform={`rotate(${i * 3.75} 300 300)`}
                />
              ))}
              <circle cx="300" cy="300" r="238" className="vr-inner" />
            </svg>
          </div>
          {steps.map((s, i) => {
            const M = s.icon;
            return (
              <button
                key={s.title}
                className="visit-marker"
                style={{ "--a": 180 + i * 90 + "deg" } as React.CSSProperties}
                data-on={i === step}
                data-done={i < step}
                onClick={() => jump(i)}
                aria-label={`Step ${i + 1}: ${s.title}`}
              >
                <span>
                  <M />
                  <em>{s.title}</em>
                </span>
              </button>
            );
          })}
          <div className="visit-bottle">
            <RemedyBottle
              ref={bottle}
              stage={stage}
              filling={stage === 1 && !reduced}
            />
          </div>
        </div>

        <small className="visit-demo">
          Demo content · First-visit guidance awaits the clinic&apos;s approval.
        </small>
      </div>
    </section>
  );
}
