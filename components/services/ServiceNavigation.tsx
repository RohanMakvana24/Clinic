"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import { ArrowRight } from "lucide-react";
import type { Service } from "@/lib/services-data";

type Props = {
  services: readonly Service[];
  index: number;
  onSelect: (index: number) => void;
};

export const tabId = (s: Service) => `svc-tab-${s.id}`;
export const PANEL_ID = "svc-panel";

/**
 * Editorial service index — an ARIA tablist (roving tabindex, arrow keys,
 * Home/End). On desktop it is a vertical list; on tablet/mobile the same
 * markup becomes a horizontally scrolling chip row.
 */
export function ServiceNavigation({ services, index, onSelect }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);

  // Keep the active chip in view in the horizontal (mobile) layout without
  // ever scrolling the page vertically.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    const el = list.current;
    const tab = el?.children[index] as HTMLElement | undefined;
    if (!el || !tab || el.scrollWidth <= el.clientWidth + 1) return;
    el.scrollTo({
      left: tab.offsetLeft - (el.clientWidth - tab.offsetWidth) / 2,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [index]);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const last = services.length - 1;
    const map: Record<string, number> = {
      ArrowDown: index === last ? 0 : index + 1,
      ArrowRight: index === last ? 0 : index + 1,
      ArrowUp: index === 0 ? last : index - 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    };
    const next = map[e.key];
    if (next === undefined) return;
    e.preventDefault();
    onSelect(next);
    (list.current?.children[next] as HTMLElement | undefined)?.focus();
  };

  return (
    <nav className="svc-nav" aria-label="Treatments and services">
      <div ref={list} role="tablist" aria-orientation="vertical" className="svc-tabs">
        {services.map((s, i) => {
          const selected = i === index;
          return (
            <button
              key={s.id}
              id={tabId(s)}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={PANEL_ID}
              tabIndex={selected ? 0 : -1}
              className="svc-tab"
              data-active={selected}
              onClick={() => onSelect(i)}
              onKeyDown={onKey}
            >
              <span className="svc-tab-num tabular-nums">{s.number}</span>
              <span className="svc-tab-name">{s.title}</span>
              <ArrowRight className="svc-tab-arrow" aria-hidden />
            </button>
          );
        })}
      </div>
      <p className="svc-nav-note">
        <span aria-hidden>*</span> Demo listing. Only General Consultation is directory-listed; other
        services await clinic confirmation.
      </p>
    </nav>
  );
}
