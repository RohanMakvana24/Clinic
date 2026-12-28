"use client";

import { ArrowUpRight } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { gsap } from "@/lib/gsap";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { MobileMenu } from "./MobileMenu";
import { APPOINTMENT_HREF, NAV_ITEMS } from "./nav-items";

const MENU_ID = "mobile-menu";
const SECTION_IDS = NAV_ITEMS.map((i) => i.id);

/** Highlights the section currently under the navbar (scroll-spy). */
function useActiveSection(ids: readonly string[]) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!sections.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [ids]);
  return active;
}

/** Restrained magnetic pull on the CTA (fine pointers, motion allowed). */
function useMagnetic(reduced: boolean) {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const el = ref.current;
    const inner = el?.querySelector<HTMLElement>("[data-magnetic-inner]");
    if (!el || !inner || reduced) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const xTo = gsap.quickTo(inner, "x", { duration: 0.6, ease: "power3.out" });
    const yTo = gsap.quickTo(inner, "y", { duration: 0.6, ease: "power3.out" });
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - (r.left + r.width / 2)) * 0.18);
      yTo((e.clientY - (r.top + r.height / 2)) * 0.28);
    };
    const onLeave = () => {
      xTo(0);
      yTo(0);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      gsap.killTweensOf(inner);
      gsap.set(inner, { clearProps: "transform" });
    };
  }, [reduced]);
  return ref;
}

export function Navbar() {
  const headerRef = useRef<HTMLElement>(null);
  const links = useRef<HTMLUListElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const hashPrefix = pathname === "/" ? "" : "/";
  const reduced = useReducedMotion();
  const active = useActiveSection(SECTION_IDS);
  const ctaRef = useMagnetic(reduced);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  // Follow the active label even when the font loads or the desktop menu reappears.
  useEffect(() => {
    const list = links.current!;
    const item = list.querySelector<HTMLElement>('[aria-current="true"]')?.parentElement;
    if (!item) return;
    const position = () => {
      if (!item.offsetWidth) return;
      list.style.setProperty("--active-left", item.offsetLeft + "px");
      list.style.setProperty("--active-width", item.offsetWidth + "px");
    };
    const observer = new ResizeObserver(position);
    observer.observe(list);
    observer.observe(item);
    position();
    return () => observer.disconnect();
  }, [active]);

  // Compact state is written straight to the DOM — no re-render on scroll.
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    let last = "";
    const update = () => {
      const next = window.scrollY > 12 ? "true" : "false";
      if (next !== last) header.dataset.scrolled = last = next;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header
      ref={headerRef}
      data-site-header
      data-scrolled="false"
      className="sticky top-0 z-50"
    >
      <div
        data-nav-bg
        data-intro-hide
        aria-hidden="true"
        className="nav-bg pointer-events-none absolute inset-0 border-b border-[var(--hairline)] bg-ivory"
      />

      <nav
        aria-label="Primary"
        className="site-nav relative mx-auto grid grid-cols-[1fr_auto] items-center gap-6 lg:grid-cols-[1fr_auto_1fr]"
      >
        <a
          href={pathname === "/" ? "#home" : "/"}
          aria-label="Aastha Clinic — home"
          className="justify-self-start rounded-md outline-offset-4 focus-visible:outline-2 focus-visible:outline-emerald"
          onClick={closeMenu}
        >
          <span className="brand-scaler">
            <BrandLogo />
          </span>
        </a>

        <ul ref={links} className="nav-links hidden items-center gap-7 lg:flex xl:gap-9">
          {NAV_ITEMS.map((item) => {
            const current = pathname === "/" && active === item.id;
            return (
              <li key={item.id} data-nav-link data-nav-reveal data-intro-hide>
                <a
                  href={`${hashPrefix}#${item.id}`}
                  aria-current={current ? "true" : undefined}
                  className={`nav-link block py-2 text-[14.5px] font-nav font-bold tracking-[0.005em] outline-offset-4 focus-visible:outline-2 focus-visible:outline-emerald ${
                    current ? "text-charcoal" : "text-ink-soft hover:text-emerald"
                  }`}
                >
                  {item.label}
                </a>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center justify-self-end gap-3">
          <a
            ref={ctaRef}
            href={APPOINTMENT_HREF}
            data-nav-cta
            data-nav-reveal
            data-intro-hide
            className="cta group hidden rounded-full outline-offset-4 focus-visible:outline-2 focus-visible:outline-emerald lg:inline-flex"
          >
            <span
              data-magnetic-inner
              className="inline-flex items-center gap-2.5 rounded-full bg-emerald py-2 pl-5 pr-2 text-[14px] font-nav font-bold text-white shadow-[0_1px_0_rgb(255_255_255/0.12)_inset,0_6px_18px_-10px_rgb(4_108_75/0.55)] transition-colors duration-300 group-hover:bg-[#035a3e]"
            >
              Book Appointment
              <span className="grid size-8 place-items-center overflow-hidden rounded-full bg-white/15">
                <ArrowUpRight className="cta-arrow size-4" strokeWidth={2.25} aria-hidden="true" />
              </span>
            </span>
          </a>

          <button
            ref={toggleRef}
            type="button"
            data-nav-burger
            data-nav-reveal
            data-intro-hide
            aria-expanded={menuOpen}
            aria-controls={MENU_ID}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((o) => !o)}
            className="relative grid size-11 place-items-center rounded-full border border-[var(--hairline)] bg-white/60 outline-offset-2 transition-colors hover:border-emerald/30 focus-visible:outline-2 focus-visible:outline-emerald lg:hidden"
          >
            <span className="flex w-[18px] flex-col gap-[6px]" aria-hidden="true">
              <span className="burger-line block h-[1.75px] w-full rounded-full bg-charcoal" />
              <span className="burger-line block h-[1.75px] w-full rounded-full bg-charcoal" />
            </span>
          </button>
        </div>
      </nav>

      <MobileMenu
        id={MENU_ID}
        open={menuOpen}
        onClose={closeMenu}
        toggleRef={toggleRef}
        activeId={pathname === "/" ? active : ""}
        hashPrefix={hashPrefix}
        reduced={reduced}
      />
    </header>
  );
}
