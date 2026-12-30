"use client";

import { useState } from "react";
import { ArrowRight, Pause, Play, X } from "lucide-react";
import { editorial } from "@/app/fonts";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import {
  TestimonialList,
  type TestimonialType,
} from "@/components/ui/chanhdai-testimonials-02";
import {useSite} from "../SitePreview";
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
export default function ReviewsSection() {
  const {clinic,PATIENT_REVIEWS_ROW_1,PATIENT_REVIEWS_ROW_2}=useSite();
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
