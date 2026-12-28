"use client";

import { useState } from "react";
import { ArrowRight, Pause, Play, X } from "lucide-react";
import { editorial } from "@/app/fonts";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import {
  TestimonialList,
  type TestimonialType,
} from "@/components/ui/chanhdai-testimonials-02";
import { clinic } from "@/lib/clinic-data";
import "./reviews.css";

const CATEGORIES = [
  "All",
  "Family Care",
  "Skin & Allergy",
  "Child Health",
  "Chronic Care",
] as const;

type Category = (typeof CATEGORIES)[number];

// Sample patient reviews — awaiting real approved testimonials from Aastha Clinic.
const PATIENT_REVIEWS_ROW_1: TestimonialType[] = [
  {
    authorName: "Bhavesh Patel",
    authorTagline: "Chronic Care · Rajkot",
    category: "Chronic Care",
    avatarTone: "bg-[#e1ece5] text-[#046c4b]",
    verified: true,
    quote:
      "Dr. Sagar actually takes time to listen to the whole history instead of rushing through a two-minute prescription.",
  },
  {
    authorName: "Neha Joshi",
    authorTagline: "Child Health · Chandreshnagar",
    category: "Child Health",
    avatarTone: "bg-[#eee4d3] text-[#6d5228]",
    verified: true,
    quote:
      "Our son used to catch frequent colds every winter. The gentle treatment plan and calm guidance helped our family breathe easier.",
  },
  {
    authorName: "Rakesh Makwana",
    authorTagline: "Skin & Allergy · Rajkot",
    category: "Skin & Allergy",
    avatarTone: "bg-[#e2e7eb] text-[#354c5a]",
    verified: true,
    quote:
      "Clear explanations about dosage, realistic timelines and follow-ups. No tall claims — just thoughtful, steady care.",
  },
  {
    authorName: "Komal Mehta",
    authorTagline: "Family Care · Mavdi",
    category: "Family Care",
    avatarTone: "bg-[#ebe2de] text-[#6c4134]",
    verified: true,
    quote:
      "Three generations of our house visit Aastha Clinic. It feels calm, organized and easy to talk openly about any concern.",
  },
  {
    authorName: "Dipak Gohil",
    authorTagline: "Chronic Care · Rajkot",
    category: "Chronic Care",
    avatarTone: "bg-[#e1ece5] text-[#046c4b]",
    verified: true,
    quote:
      "My first consultation covered sleep, appetite and stress triggers too. That detailed attention made a real difference.",
  },
  {
    authorName: "Priya Trivedi",
    authorTagline: "Skin & Allergy · Nana Mava",
    category: "Skin & Allergy",
    avatarTone: "bg-[#eee4d3] text-[#6d5228]",
    verified: true,
    quote:
      "Every follow-up review felt genuinely attentive. My seasonal skin flare-ups are far more manageable now.",
  },
];

const PATIENT_REVIEWS_ROW_2: TestimonialType[] = [
  {
    authorName: "Mitesh Solanki",
    authorTagline: "Family Care · Mayani Chowk",
    category: "Family Care",
    avatarTone: "bg-[#e2e7eb] text-[#354c5a]",
    verified: true,
    quote:
      "Clean clinic right near Mayani Chowk and very courteous staff. You never feel hurried when asking questions.",
  },
  {
    authorName: "Aarti Pandya",
    authorTagline: "Child Health · Rajkot",
    category: "Child Health",
    avatarTone: "bg-[#e1ece5] text-[#046c4b]",
    verified: true,
    quote:
      "Dr. Vijay explains remedies in plain Gujarati and English so parents actually understand what to observe at home.",
  },
  {
    authorName: "Sanjay Bhatt",
    authorTagline: "Chronic Care · Kalawad Road",
    category: "Chronic Care",
    avatarTone: "bg-[#ebe2de] text-[#6c4134]",
    verified: true,
    quote:
      "I appreciated how carefully my existing medicines were noted before starting anything new. Very responsible approach.",
  },
  {
    authorName: "Foram Jadeja",
    authorTagline: "Skin & Allergy · Rajkot",
    category: "Skin & Allergy",
    avatarTone: "bg-[#eee4d3] text-[#6d5228]",
    verified: true,
    quote:
      "Dust allergy bothered me for years. Consistent follow-ups and practical daily advice helped settle it gently.",
  },
  {
    authorName: "Jignesh Vora",
    authorTagline: "Family Care · Rajkot",
    category: "Family Care",
    avatarTone: "bg-[#e2e7eb] text-[#354c5a]",
    verified: true,
    quote:
      "Simple instructions, fair timings morning and evening, and honest guidance on when a follow-up is really needed.",
  },
  {
    authorName: "Payal Chauhan",
    authorTagline: "Child Health · Gundawadi",
    category: "Child Health",
    avatarTone: "bg-[#e1ece5] text-[#046c4b]",
    verified: true,
    quote:
      "Our daughter actually looks forward to her visits here. Calm, warm and patient with young kids every time.",
  },
];

export default function ReviewsSection() {
  const reduced = useReducedMotion();
  const [category, setCategory] = useState<Category>("All");
  const [paused, setPaused] = useState(false);
  const [selected, setSelected] = useState<TestimonialType | null>(null);

  const filterList = (items: TestimonialType[]) =>
    category === "All"
      ? items
      : items.filter((item) => item.category === category);

  const row1 = filterList(PATIENT_REVIEWS_ROW_1);
  const row2 = filterList(PATIENT_REVIEWS_ROW_2);
  const isPlaying = !reduced && !paused && !selected;

  const handleSelect = (item: TestimonialType) => {
    setSelected((prev) =>
      prev?.authorName === item.authorName ? null : item,
    );
  };

  return (
    <section
      id="reviews"
      data-section
      className="reviews-section"
      aria-labelledby="reviews-title"
    >
      <div className="reviews-shell">
        <div className="reviews-frame">
          {/* Editorial top heading strip */}
          <header className="reviews-header">
            <div className="reviews-heading-col">
              <p className="reviews-eyebrow">06 / Patient Stories</p>
              <h2
                id="reviews-title"
                className={`reviews-title ${editorial.className}`}
              >
                Trusted by <em>families</em> in Rajkot.
              </h2>
            </div>

            <div className="reviews-controls-col">
              <p className="reviews-subtitle">
                Warm notes from patients visiting {clinic.doctor} for everyday,
                child and long-term homeopathic care. Hover to pause or click any
                note to read closer.
              </p>

              <div className="reviews-toolbar">
                <div
                  className="reviews-filters"
                  role="tablist"
                  aria-label="Filter patient stories by care area"
                >
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={category === cat}
                      onClick={() => {
                        setCategory(cat);
                        setSelected(null);
                      }}
                      className="reviews-filter-btn"
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {!reduced && (
                  <button
                    type="button"
                    onClick={() => setPaused((p) => !p)}
                    aria-pressed={paused}
                    className="reviews-pause-btn"
                  >
                    {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
                    <span>{paused ? "Resume" : "Pause"}</span>
                  </button>
                )}
              </div>
            </div>
          </header>

          {/* Dual opposing marquee rows framed by full-bleed hairline rules */}
          <div className="reviews-band">
            <TestimonialList
              data={row1}
              play={isPlaying}
              speed={30}
              selectedName={selected?.authorName ?? null}
              onSelect={handleSelect}
            />
            <div className="reviews-divider-row" aria-hidden />
            <TestimonialList
              data={row2}
              direction="right"
              play={isPlaying}
              speed={26}
              selectedName={selected?.authorName ?? null}
              onSelect={handleSelect}
            />
          </div>

          {/* Click-to-read spotlight bar when a patient selects a review */}
          {selected && (
            <div className="reviews-spotlight" role="region" aria-live="polite">
              <div className="reviews-spotlight-body">
                <p className={`reviews-spotlight-quote ${editorial.className}`}>
                  “{selected.quote}”
                </p>
                <p className="reviews-spotlight-meta">
                  <strong>{selected.authorName}</strong>
                  <span aria-hidden>·</span>
                  <span>{selected.authorTagline}</span>
                </p>
              </div>
              <div className="reviews-spotlight-actions">
                <a href="/appointment" className="reviews-cta">
                  <span>Request appointment</span>
                  <ArrowRight aria-hidden />
                </a>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="reviews-close-btn"
                  aria-label="Close highlighted review"
                >
                  <X aria-hidden />
                </button>
              </div>
            </div>
          )}

          {/* Quiet summary footer inside the architectural frame */}
          <footer className="reviews-footer">
            <p className="reviews-meta">
              <span>{clinic.doctor}</span>
              <span aria-hidden>·</span>
              <span>{clinic.degree}</span>
              <span aria-hidden>·</span>
              <span>Sample reviews awaiting clinic approval</span>
            </p>
            <a href="/appointment" className="reviews-link">
              <span>Book a consultation</span>
              <ArrowRight aria-hidden />
            </a>
          </footer>
        </div>
      </div>
    </section>
  );
}
