"use client";

import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef, type RefObject } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { APPOINTMENT_HREF, NAV_ITEMS } from "./nav-items";

type MobileMenuProps = {
  id: string;
  open: boolean;
  onClose: () => void;
  toggleRef: RefObject<HTMLButtonElement | null>;
  activeId: string;
  hashPrefix?: string;
  reduced: boolean;
};

const FOCUSABLE = "a[href], button:not([disabled])";

/**
 * Full-width mobile navigation panel below the header.
 * Keyboard: focus moves into the menu on open, Tab is trapped between the
 * toggle and the menu, Escape closes and focus returns to the toggle.
 */
export function MobileMenu({ id, open, onClose, toggleRef, activeId, hashPrefix = "", reduced }: MobileMenuProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  // Open / close choreography.
  useGSAP(
    () => {
      const panel = panelRef.current;
      if (!panel) return;
      const items = panel.querySelectorAll("[data-menu-item]");
      const d = reduced ? 0 : 1;

      if (open) {
        wasOpen.current = true;
        const header = panel.closest("header");
        gsap.set(panel, {
          visibility: "visible",
          top: header ? header.getBoundingClientRect().bottom : undefined,
        });
        gsap
          .timeline()
          .fromTo(
            panel,
            { clipPath: "inset(0% 0% 100% 0%)" },
            { clipPath: "inset(0% 0% 0% 0%)", duration: 0.6 * d, ease: "power3.out" },
          )
          .fromTo(
            items,
            { opacity: 0, y: 22 },
            { opacity: 1, y: 0, duration: 0.6 * d, stagger: 0.055 * d, ease: "power3.out" },
            0.12 * d,
          );
      } else if (wasOpen.current) {
        wasOpen.current = false;
        gsap
          .timeline()
          .to(items, { opacity: 0, y: -8, duration: 0.2 * d, stagger: 0.02 * d, ease: "power2.in" })
          .to(panel, { clipPath: "inset(0% 0% 100% 0%)", duration: 0.45 * d, ease: "power3.inOut" }, 0.08 * d)
          .set(panel, { visibility: "hidden" });
      }
    },
    { dependencies: [open, reduced] },
  );

  // Scroll lock, focus management, Escape, focus trap, auto-close on desktop.
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const toggle = toggleRef.current;
    const html = document.documentElement;
    html.classList.add("menu-lock");

    const first = panel?.querySelector<HTMLElement>(FOCUSABLE);
    const focusTimer = window.setTimeout(() => first?.focus({ preventScroll: true }), 60);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        toggle?.focus();
        return;
      }
      if (e.key !== "Tab" || !panel) return;
      const nodes = [toggle, ...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (n): n is HTMLElement => Boolean(n),
      );
      const i = nodes.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey
        ? i <= 0 ? nodes[nodes.length - 1] : nodes[i - 1]
        : i === nodes.length - 1 || i === -1 ? nodes[0] : nodes[i + 1];
      e.preventDefault();
      next.focus();
    };

    const desktop = window.matchMedia("(min-width: 1024px)");
    const onDesktop = () => desktop.matches && onClose();

    document.addEventListener("keydown", onKey);
    desktop.addEventListener("change", onDesktop);
    return () => {
      window.clearTimeout(focusTimer);
      html.classList.remove("menu-lock");
      document.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onDesktop);
      if (panel?.contains(document.activeElement)) toggle?.focus({ preventScroll: true });
    };
  }, [open, onClose, toggleRef]);

  return (
    <div
      ref={panelRef}
      id={id}
      role="dialog"
      aria-modal="true"
      aria-label="Site menu"
      inert={!open}
      className="invisible fixed inset-x-0 bottom-0 top-[var(--nav-h)] z-40 overflow-y-auto bg-ivory lg:hidden"
      style={{ clipPath: "inset(0% 0% 100% 0%)" }}
    >
      <div className="font-nav mx-auto flex min-h-full max-w-xl flex-col px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-6 sm:px-8">
        <div data-menu-item className="h-px w-full bg-[var(--hairline)]" />
        <ul className="mt-2">
          {NAV_ITEMS.map((item, i) => {
            const current = activeId === item.id;
            return (
              <li key={item.id} data-menu-item className="border-b border-[var(--hairline)]">
                <a
                  href={`${hashPrefix}#${item.id}`}
                  onClick={onClose}
                  aria-current={current ? "true" : undefined}
                  className="group flex items-baseline gap-4 py-5 outline-none focus-visible:text-emerald"
                >
                  <span className="w-6 text-[11px] font-medium tabular-nums text-emerald/70">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span
                    className={`text-[26px] font-bold leading-none tracking-[-0.01em] transition-colors sm:text-[30px] ${
                      current ? "text-emerald" : "text-charcoal group-hover:text-emerald"
                    }`}
                  >
                    {item.label}
                  </span>
                  {current && <span className="ml-auto size-1.5 self-center rounded-full bg-emerald" aria-hidden="true" />}
                </a>
              </li>
            );
          })}
        </ul>

        <div data-menu-item className="mt-auto pt-10">
          <a
            href={APPOINTMENT_HREF}
            onClick={onClose}
            className="flex w-full items-center justify-between rounded-2xl bg-emerald px-6 py-4 text-[15px] font-bold text-white outline-offset-4 focus-visible:outline-2 focus-visible:outline-emerald"
          >
            Book Appointment
            <ArrowUpRight className="size-4" strokeWidth={2.25} aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
