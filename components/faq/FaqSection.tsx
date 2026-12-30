"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, Plus, Search, X } from "lucide-react";
import { editorial } from "@/app/fonts";
import {useSite} from "../SitePreview";
import "./faq.css";

import type { FaqCategory,FaqItem } from "@/lib/site-copy";
const CATEGORIES: readonly FaqCategory[] = [
  "All",
  "Visits",
  "Medicines",
  "Care",
];

const formatIndex = (index: number) => String(index + 1).padStart(2, "0");

function matchesQuery(item: FaqItem, normalizedQuery: string) {
  if (!normalizedQuery) return true;
  const hay = `${item.label} ${item.category} ${item.q} ${item.a} ${item.tags}`.toLowerCase();
  return normalizedQuery
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .every((word) => hay.includes(word));
}

export default function FaqSection() {
  const {clinic,FAQS}=useSite();
  const triggerRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [category, setCategory] = useState<FaqCategory>("All");
  const [query, setQuery] = useState("");
  const [readSet, setReadSet] = useState<ReadonlySet<number>>(
    () => new Set([0]),
  );

  const normalizedQuery = query.trim().toLowerCase();

  const visibleEntries = useMemo(
    () =>
      FAQS.map((item, originalIndex) => ({ item, originalIndex })).filter(
        ({ item }) =>
          (category === "All" || item.category === category) &&
          matchesQuery(item, normalizedQuery),
      ),
    [category, normalizedQuery, FAQS],
  );

  const openFaq = (index: number, focus = false) => {
    setOpenIndex((prev) => (prev === index ? (focus ? index : null) : index));
    setReadSet((prev) => {
      if (prev.has(index)) return prev;
      const next = new Set(prev);
      next.add(index);
      return next;
    });
    if (focus) {
      window.requestAnimationFrame(() => {
        const el = triggerRefs.current[index];
        el?.focus({ preventScroll: true });
        el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    }
  };

  const jumpToRelated = (targetIndex: number) => {
    // Ensure the target item is visible by resetting active filters if needed.
    const targetItem = FAQS[targetIndex];
    const hiddenByCategory =
      category !== "All" && targetItem.category !== category;
    const hiddenBySearch = !matchesQuery(targetItem, normalizedQuery);
    if (hiddenByCategory) setCategory("All");
    if (hiddenBySearch) setQuery("");
    openFaq(targetIndex, true);
  };

  const onHeaderKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    posInVisible: number,
  ) => {
    let nextPos = -1;
    if (e.key === "ArrowDown") nextPos = posInVisible + 1;
    else if (e.key === "ArrowUp") nextPos = posInVisible - 1;
    else if (e.key === "Home") nextPos = 0;
    else if (e.key === "End") nextPos = visibleEntries.length - 1;
    else return;

    if (nextPos < 0 || nextPos >= visibleEntries.length) return;
    e.preventDefault();
    const targetOriginal = visibleEntries[nextPos].originalIndex;
    triggerRefs.current[targetOriginal]?.focus();
  };

  const isFiltered = category !== "All" || normalizedQuery.length > 0;

  return (
    <section
      id="faq"
      data-section
      className="faq-editorial"
      aria-labelledby="faq-title"
    >
      <div className="faq-shell">
        <div className="faq-frame">
          <div className="faq-grid">
            {/* ─── Left Sticky Editorial Rail ─── */}
            <aside className="faq-rail">
              <div className="faq-rail-inner">
                <p className="faq-eyebrow">07 / Questions</p>
                <h2
                  id="faq-title"
                  className={`faq-title ${editorial.className}`}
                >
                  Clear <em>answers</em> before you visit.
                </h2>
                <p className="faq-lede">
                  Practical guidance on appointments, remedies, first
                  consultations and everyday care at {clinic.doctor}&apos;s
                  clinic.
                </p>

                {/* Minimal underline search matching editorial stationery */}
                <div className="faq-search">
                  <Search aria-hidden />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search questions (e.g. medicines, kids)"
                    aria-label="Search clinic questions"
                    aria-describedby="faq-count"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      aria-label="Clear search"
                    >
                      <X aria-hidden />
                    </button>
                  )}
                </div>

                {/* Matching segmented tabs from Patient Reviews above */}
                <div
                  className="faq-filters"
                  role="tablist"
                  aria-label="Filter questions by topic"
                >
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={category === cat}
                      onClick={() => setCategory(cat)}
                      className="faq-filter-btn"
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <p id="faq-count" className="faq-status" aria-live="polite">
                  <span>
                    {visibleEntries.length} of {FAQS.length} questions
                  </span>
                  {isFiltered && (
                    <>
                      <span aria-hidden>·</span>
                      <button
                        type="button"
                        onClick={() => {
                          setCategory("All");
                          setQuery("");
                        }}
                        className="faq-clear-inline"
                      >
                        Reset
                      </button>
                    </>
                  )}
                </p>

                <a href="/appointment" className="faq-rail-cta">
                  <span>Still unsure? Ask the doctor</span>
                  <ArrowRight aria-hidden />
                </a>
              </div>
            </aside>

            {/* ─── Right Hairline-Ruled Index Accordion ─── */}
            <div className="faq-index">
              {visibleEntries.length === 0 ? (
                <div className="faq-empty" role="status">
                  <p className={`faq-empty-title ${editorial.className}`}>
                    No matching questions yet.
                  </p>
                  <p className="faq-empty-copy">
                    Try a shorter keyword or send your question directly to the
                    clinic.
                  </p>
                  <div className="faq-empty-actions">
                    <button
                      type="button"
                      onClick={() => {
                        setCategory("All");
                        setQuery("");
                      }}
                      className="faq-empty-btn"
                    >
                      Show all questions
                    </button>
                    <a href="/appointment" className="faq-rail-cta">
                      <span>Ask the doctor</span>
                      <ArrowRight aria-hidden />
                    </a>
                  </div>
                </div>
              ) : (
                <div className="faq-list" role="region" aria-label="FAQ list">
                  {visibleEntries.map(({ item, originalIndex }, pos) => {
                    const isOpen = openIndex === originalIndex;
                    const panelId = `faq-panel-${item.id}`;
                    const triggerId = `faq-trigger-${item.id}`;

                    return (
                      <div
                        key={item.id}
                        className="faq-row"
                        data-open={isOpen}
                      >
                        <h3 className="faq-row-heading">
                          <button
                            id={triggerId}
                            ref={(el) => {
                              triggerRefs.current[originalIndex] = el;
                            }}
                            type="button"
                            aria-expanded={isOpen}
                            aria-controls={panelId}
                            onClick={() => openFaq(originalIndex)}
                            onKeyDown={(e) => onHeaderKeyDown(e, pos)}
                            className="faq-trigger"
                          >
                            <span
                              className={`faq-num ${editorial.className}`}
                              aria-hidden
                            >
                              {formatIndex(originalIndex)}
                            </span>

                            <span className="faq-q-wrap">
                              <span className="faq-q-meta">
                                {item.category} · {item.label}
                              </span>
                              <span
                                className={`faq-q-text ${editorial.className}`}
                              >
                                {item.q}
                              </span>
                            </span>

                            <span className="faq-plus" aria-hidden>
                              <Plus />
                            </span>
                          </button>
                        </h3>

                        <div
                          id={panelId}
                          role="region"
                          aria-labelledby={triggerId}
                          className="faq-panel"
                          data-open={isOpen}
                        >
                          <div className="faq-panel-inner">
                            <p className="faq-answer">{item.a}</p>

                            {item.note && (
                              <p className="faq-timing-note">{item.note}</p>
                            )}

                            <div className="faq-panel-foot">
                              <div className="faq-related">
                                <span className="faq-related-label">
                                  See also
                                </span>
                                {item.related.map((relIdx, relPos) => (
                                  <span key={relIdx} className="faq-rel-item">
                                    {relPos > 0 && (
                                      <span aria-hidden>·</span>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => jumpToRelated(relIdx)}
                                      className="faq-rel-btn"
                                    >
                                      {FAQS[relIdx].label}
                                    </button>
                                  </span>
                                ))}
                              </div>

                              <a href="/appointment" className="faq-ask-inline">
                                <span>Ask about this</span>
                                <ArrowRight aria-hidden />
                              </a>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <footer className="faq-footer">
            <p className="faq-demo">
              Demo content · Answers await the doctor&apos;s review.
            </p>
            <p className="faq-read-count">
              {readSet.size} of {FAQS.length} read
            </p>
          </footer>
        </div>
      </div>
    </section>
  );
}
