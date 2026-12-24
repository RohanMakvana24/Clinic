"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { ArrowRight, Check, Search, X } from "lucide-react";
import { gsap } from "@/lib/gsap";
import { editorial } from "@/app/fonts";
import { clinic } from "@/lib/clinic-data";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import "./faq.css";

// Demo copy: general guidance, awaiting the doctor's review.
const faqs = [
  {
    label: "Appointments",
    q: "Do I need an appointment?",
    a: "Booking ahead keeps your waiting time short. Send a request from the Contact section; walk-ins are seen during clinic hours when time allows.",
    note: clinic.weekdays + " · " + clinic.sunday,
    tags: "book booking slot walk in timing hours open",
    related: [1, 6],
  },
  {
    label: "First visit",
    q: "How long does a first consultation take?",
    a: "Longer than a follow-up. Homeopathic case-taking covers your symptoms, history, sleep, appetite and mood, so plan for some extra time. Follow-ups are shorter.",
    tags: "time duration long minutes case taking",
    related: [6, 5],
  },
  {
    label: "Medicines",
    q: "Can I keep taking my current medicines?",
    a: "Do not stop any medicine another doctor has prescribed without speaking to them first. Tell the doctor about everything you take, so your treatment can be planned around it.",
    tags: "allopathy tablets stop continue together other",
    related: [6, 4],
  },
  {
    label: "Diet",
    q: "Are there food rules with remedies?",
    a: "Some remedies come with simple instructions, such as leaving a gap after eating or drinking before a dose. The doctor will tell you exactly what applies to you.",
    tags: "food eat drink coffee onion garlic restrictions dose",
    related: [4, 2],
  },
  {
    label: "Results",
    q: "How soon will I feel better?",
    a: "It differs from person to person, and depends on the complaint and how long you have had it. Your progress is reviewed at every follow-up visit.",
    tags: "results improve better quick fast follow up progress",
    related: [1, 3],
  },
  {
    label: "Age groups",
    q: "Can children and older adults be seen?",
    a: "The doctor assesses every patient individually. A parent or guardian should come with children, and older patients are welcome to bring a family member.",
    tags: "kids child baby elderly senior parents family",
    related: [0, 2],
  },
  {
    label: "What to bring",
    q: "What should I bring to my visit?",
    a: "Previous reports, prescriptions and a list of medicines you take now. A note of when your symptoms began and what changes them helps too.",
    tags: "documents reports prescription papers carry",
    related: [1, 2],
  },
  {
    label: "Emergencies",
    q: "What if it is an emergency?",
    a: "For a medical emergency, go to the nearest hospital or call 108 straight away. The clinic is for consultations during its working hours.",
    tags: "urgent emergency ambulance accident 108 serious",
    related: [0, 4],
  },
];
const no = (i: number) => "No. " + String(i + 1).padStart(2, "0");

function scoreOf(query: string, f: (typeof faqs)[number]) {
  const hay = (f.label + " " + f.q + " " + f.a + " " + f.tags).toLowerCase();
  return query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1)
    .reduce((s, w) => s + (hay.includes(w) ? 1 : 0), 0);
}

export default function FaqSection() {
  const root = useRef<HTMLElement>(null),
    cabinet = useRef<HTMLDivElement>(null),
    card = useRef<HTMLElement>(null),
    buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(0);
  const [read, setRead] = useState<ReadonlySet<number>>(() => new Set([0]));
  const [query, setQuery] = useState("");
  const [seen, setSeen] = useState(false);

  const scores = useMemo(() => faqs.map((f) => scoreOf(query, f)), [query]);
  const searching = query.trim().length > 1;
  const matches = scores.filter((s) => s > 0).length;

  function pick(i: number, reveal = false) {
    setOpen(i);
    setRead((r) => (r.has(i) ? r : new Set(r).add(i)));
    const c = card.current;
    if (!reveal || !c) return;
    const box = c.getBoundingClientRect();
    if (box.top < 0 || box.top > innerHeight * 0.7)
      c.scrollIntoView({
        block: "center",
        behavior: reduced ? "auto" : "smooth",
      });
  }

  function onKey(e: KeyboardEvent, i: number) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }[
      e.key
    ];
    let next = step === undefined ? -1 : i + step;
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = faqs.length - 1;
    if (next < 0 || next >= faqs.length) return;
    e.preventDefault();
    buttons.current[next]?.focus();
  }

  function onSearch(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter" || !matches) return;
    pick(scores.indexOf(Math.max(...scores)), true);
  }

  // Drawers slide in once the cabinet comes into view.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setSeen(true);
        io.disconnect();
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The cabinet leans gently toward the pointer.
  useEffect(() => {
    const el = cabinet.current;
    if (!el || reduced || !matchMedia("(pointer: fine)").matches) return;
    const turn = gsap.quickTo(el, "--ry", { duration: 0.9, ease: "power3" }),
      tip = gsap.quickTo(el, "--rx", { duration: 0.9, ease: "power3" });
    const move = (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      turn(((e.clientX - b.left) / b.width - 0.5) * 7);
      tip(((e.clientY - b.top) / b.height - 0.5) * -5);
    };
    const leave = () => {
      turn(0);
      tip(0);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [reduced]);

  const f = faqs[open];

  return (
    <section
      ref={root}
      id="faq"
      data-section
      data-seen={seen}
      className="faq"
      aria-labelledby="faq-title"
    >
      <div className="faq-layout">
        <header className="faq-head">
          <p className="faq-eyebrow">07 / Questions</p>
          <h2 id="faq-title" className={editorial.className}>
            The question <em>cabinet.</em>
          </h2>
          <p className="faq-lede">
            Every drawer holds an answer. Pull one open, or tell the cabinet
            what you are wondering about.
          </p>
          <div className="faq-search">
            <Search aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onSearch}
              placeholder="Try “medicines” or “children”"
              aria-label="Search the questions"
              aria-describedby="faq-found"
            />
            {query && (
              <button onClick={() => setQuery("")} aria-label="Clear search">
                <X />
              </button>
            )}
          </div>
          <p id="faq-found" className="faq-found" aria-live="polite">
            {searching
              ? matches
                ? `${matches} drawer${matches > 1 ? "s" : ""} glowing · press Enter for the best match`
                : "No drawer holds that yet · ask the doctor directly"
              : `${read.size} of ${faqs.length} drawers opened`}
          </p>
        </header>

        <div
          ref={cabinet}
          className="faq-cabinet"
          data-searching={searching}
        >
          <div className="faq-crown" aria-hidden>
            <span>Aastha</span>
            <i>℞</i>
            <span>Clinic</span>
          </div>
          <div className="faq-drawers" role="group" aria-label="Questions">
            {faqs.map((d, i) => (
              <button
                key={d.label}
                ref={(b) => {
                  buttons.current[i] = b;
                }}
                className="faq-drawer"
                style={{ "--i": i } as CSSProperties}
                data-open={i === open}
                data-match={searching && scores[i] > 0}
                data-read={read.has(i)}
                aria-pressed={i === open}
                aria-controls="faq-card"
                aria-label={d.q}
                onClick={() => pick(i, true)}
                onKeyDown={(e) => onKey(e, i)}
              >
                <span className="faq-tab" aria-hidden>
                  {d.label}
                </span>
                <span className="faq-face" aria-hidden>
                  <span className="faq-plate">
                    <small>{no(i)}</small>
                    <b>{d.label}</b>
                  </span>
                  <i className="faq-knob" />
                  <Check className="faq-tick" />
                </span>
              </button>
            ))}
          </div>
          <div className="faq-plinth" aria-hidden />
        </div>

        <article
          ref={card}
          id="faq-card"
          key={open}
          className="faq-card"
          aria-live="polite"
        >
          <p className="faq-card-no">
            {no(open)} · {f.label}
          </p>
          <h3 className={editorial.className}>{f.q}</h3>
          <p className="faq-answer">{f.a}</p>
          {f.note && <p className="faq-note">{f.note}</p>}
          <div className="faq-related">
            <span>Related drawers</span>
            {f.related.map((r) => (
              <button key={r} onClick={() => pick(r)}>
                {faqs[r].label}
              </button>
            ))}
          </div>
          <a className="faq-ask" href="#contact">
            Still unsure? Ask the doctor <ArrowRight />
          </a>
        </article>
      </div>
      <small className="faq-demo">
        Demo content · Answers await the doctor&apos;s review.
      </small>
    </section>
  );
}
