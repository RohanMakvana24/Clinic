"use client";

import { useRef } from "react";
import { ArrowLeft, ArrowUpRight, ArrowRight, CalendarDays, FolderClosed } from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap";
import { editorial } from "@/app/fonts";
import { APPOINTMENT_HREF } from "@/components/navigation/nav-items";
import type { Service } from "@/lib/services-data";
import { PANEL_ID, tabId } from "./ServiceNavigation";

type Props = {
  services: readonly Service[];
  index: number;
  prevIndex: number | null;
  reduced: boolean;
  onSelect: (index: number) => void;
};

function Content({ service }: { service: Service }) {
  const Icon = service.icon;
  const verified = service.verification === "directory-listed";
  return (
    <>
      <div className="p-top">
        <span className="p-num tabular-nums">
          <FolderClosed aria-hidden /> Service {service.number}
        </span>
        <span className="p-icon">
          <Icon aria-hidden />
        </span>
      </div>
      <h3 className={`p-title ${editorial.className}`}>
        <span className="p-title-inner">{service.title}</span>
      </h3>
      <p className="p-desc">{service.description}</p>
      <p className="p-tag" data-verified={verified}>
        {verified ? "Directory-listed service" : "Proposed · awaiting clinic confirmation"}
      </p>
    </>
  );
}

/**
 * Right-hand information panel. The outgoing service stays mounted in an
 * aria-hidden layer just long enough to animate out while the new one is
 * revealed; the CTA and pager live outside both layers so they never shift.
 */
export function ServiceDetails({ services, index, prevIndex, reduced, onSelect }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const service = services[index];
  const prev = prevIndex === null ? null : services[prevIndex];
  const n = services.length;

  useGSAP(
    () => {
      if (prevIndex === null) return;
      const el = root.current!;
      const out = el.querySelector(".p-layer-out");
      const now = el.querySelector(".p-layer-in");
      if (reduced || !now) {
        if (out) gsap.set(out, { autoAlpha: 0 });
        return;
      }
      const q = gsap.utils.selector(now);
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.timeScale(2.5);
      if (out) {
        const o = gsap.utils.selector(out);
        tl.to(o(".p-num"), { autoAlpha: 0, y: -8, duration: 0.25, ease: "power2.in" }, 0)
          .to(o(".p-title-inner"), { yPercent: -105, duration: 0.4, ease: "power3.in" }, 0)
          .to(o(".p-desc, .p-tag, .p-icon"), { autoAlpha: 0, duration: 0.25 }, 0)
          .set(out, { autoAlpha: 0 });
      }
      tl.from(q(".p-num"), { autoAlpha: 0, y: 10, duration: 0.5 }, 0.22)
        .from(q(".p-icon"), { scale: 0.6, rotate: -25, autoAlpha: 0, duration: 0.7, ease: "back.out(1.6)" }, 0.26)
        .from(q(".p-title-inner"), { yPercent: 110, duration: 0.8, ease: "expo.out" }, 0.3)
        .from(q(".p-desc, .p-tag"), { autoAlpha: 0, y: 12, duration: 0.6, stagger: 0.08 }, 0.42);
    },
    { scope: root, dependencies: [index], revertOnUpdate: false },
  );

  return (
    <div
      ref={root}
      id={PANEL_ID}
      role="tabpanel"
      aria-labelledby={tabId(service)}
      className="svc-panel"
      data-connector-target
    >
      <div className="p-body" aria-live="polite">
        {prev && prev.id !== service.id && (
          <div key={`out-${prev.id}-${index}`} className="p-layer p-layer-out" aria-hidden>
            <Content service={prev} />
          </div>
        )}
        <div key={service.id} className="p-layer p-layer-in">
          <Content service={service} />
        </div>
      </div>

      <a href={APPOINTMENT_HREF} className="p-cta">
        <CalendarDays aria-hidden />
        Book Consultation
        <ArrowUpRight aria-hidden className="p-cta-arrow" />
      </a>

      <div className="p-pager">
        <button
          type="button"
          onClick={() => onSelect((index - 1 + n) % n)}
          aria-label={`Previous service: ${services[(index - 1 + n) % n].title}`}
        >
          <ArrowLeft aria-hidden />
          <span>Prev</span>
        </button>
        <span className="p-count tabular-nums" aria-hidden>
          <span>{service.number} / {String(n).padStart(2, "0")}</span>
          <span className="p-progress">
            {services.map((item, i) => (
              <i key={item.id} data-current={i === index} />
            ))}
          </span>
        </span>
        <button
          type="button"
          onClick={() => onSelect((index + 1) % n)}
          aria-label={`Next service: ${services[(index + 1) % n].title}`}
        >
          <span>Next</span>
          <ArrowRight aria-hidden />
        </button>
      </div>
    </div>
  );
}
