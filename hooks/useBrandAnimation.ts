"use client";

import { useLayoutEffect, useRef } from "react";
import { ECG, ecgLengths } from "@/components/brand/geometry";
import { Flip, gsap, useGSAP } from "@/lib/gsap";
import { INTRO_FAILSAFE_MS, markIntroSeen, readIntroMode } from "@/lib/intro";

type El = HTMLElement | SVGElement;

const one = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) =>
  root.querySelector<T>(sel);
const all = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<T>(sel));
const present = <T,>(xs: (T | null | undefined)[]) => xs.filter(Boolean) as T[];

/** Inline props the intro writes; cleared at the end so CSS owns the final state. */
const CLEAR = "opacity,transform,clipPath,strokeDasharray,strokeDashoffset,visibility";

function decodeImage(img: HTMLImageElement | null) {
  if (!img) return Promise.resolve();
  const decode = () => img.decode().catch(() => undefined);
  if (img.complete && img.naturalWidth) return decode();
  return new Promise<void>((resolve) => {
    img.addEventListener("load", () => decode().then(() => resolve()), { once: true });
    img.addEventListener("error", () => resolve(), { once: true });
  });
}

/** Inverse of an ease: the linear progress at which ease(x) === target. */
function inverseEase(ease: (x: number) => number, target: number) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (ease(mid) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Orchestrates the whole first-visit experience with one master timeline:
 * ambient → icon → wordmark → live ECG → Gujarati → hold → shared-element
 * Flip into the navbar. Repeat visits in the same session get a short navbar
 * reveal; reduced-motion users get the static brand immediately.
 *
 * All motion is transform / opacity / clip-path / stroke-dash; no React state
 * changes happen until the very end (`onComplete`).
 */
type Callbacks = {
  /** Cinematic intro is starting: page content should become inert. */
  onLock: () => void;
  /** Intro fully finished (or bailed out): release everything. */
  onComplete: () => void;
};

export function useBrandAnimation(callbacks: Callbacks) {
  const cbRef = useRef(callbacks);
  useLayoutEffect(() => {
    cbRef.current = callbacks;
  });

  useGSAP(() => {
    const html = document.documentElement;
    const mode = readIntroMode();
    html.classList.add("intro-js");

    let alive = true;
    let finished = false;
    const disposers: Array<() => void> = [];

    const logo = one("[data-brand-logo]");
    const navBg = one("[data-nav-bg]");
    const navReveal = all("[data-nav-reveal]");
    const part = <T extends Element = HTMLElement>(k: string) =>
      logo ? one<T>(`[data-brand="${k}"]`, logo) : null;

    const icon = part("icon");
    const iconPulse = part("icon-pulse");
    const divider = part("divider");
    const aastha = part("aastha");
    const clinic = part("clinic");
    const aLetters = aastha ? all("[data-letter]", aastha) : [];
    const cLetters = clinic ? all("[data-letter]", clinic) : [];
    const ecgLine = part<SVGPathElement>("ecg-line");
    const ecgPulse = part<SVGPathElement>("ecg-pulse");
    const ecgPeak = part<SVGCircleElement>("ecg-peak");
    const gujarati = part("gujarati");
    const ruleL = part("rule-left");
    const ruleR = part("rule-right");

    const touched: El[] = present<El>([
      logo, icon, iconPulse, divider, aastha, clinic, ...aLetters, ...cLetters,
      ecgLine, ecgPulse, ecgPeak, gujarati, ruleL, ruleR, navBg, ...navReveal,
    ]);

    let master: gsap.core.Timeline | null = null;
    let flight: gsap.core.Timeline | null = null;

    const finish = () => {
      if (finished) return;
      finished = true;
      master?.kill();
      flight?.kill();
      markIntroSeen();
      html.classList.add("intro-done");
      html.classList.remove("intro-lock");
      gsap.set(touched, { clearProps: CLEAR });
      disposers.splice(0).forEach((d) => d());
      cbRef.current.onComplete();
    };

    // ── Repeat visit / reduced motion ─────────────────────────────────────
    if (mode !== "full") {
      if (mode === "short" && navReveal.length) {
        gsap.fromTo(
          navReveal,
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: 0.5, stagger: 0.05, ease: "power2.out", onComplete: finish },
        );
      } else {
        finish();
      }
      return () => {
        alive = false;
        disposers.splice(0).forEach((d) => d());
      };
    }

    // ── First visit: cinematic intro ──────────────────────────────────────
    const loader = one("[data-loader]");
    const slot = one("[data-loader-slot]");
    if (!logo || !loader || !slot || !icon || !ecgLine || !ecgPulse) {
      finish();
      return;
    }

    try {
      html.classList.add("intro-lock");
      cbRef.current.onLock();

      const failsafe = window.setTimeout(finish, INTRO_FAILSAFE_MS);
      disposers.push(() => window.clearTimeout(failsafe));

      const ambient = one("[data-loader='ambient']", loader);
      const glow = one("[data-loader='glow']", loader);
      const rings = all("[data-loader='ring']", loader);
      const ripples = all("[data-loader='ripple']", loader);
      const light = one("[data-loader='light']", loader);
      const progressWrap = one("[data-loader='progress']", loader);
      const progressBar = one("[data-loader='progress-bar']", loader);
      const links = all("[data-nav-link]");
      const cta = one("[data-nav-cta]");
      const burger = one("[data-nav-burger]");

      // Park the navbar logo over the centred loader slot (inverse of the
      // final Flip). The same element is later released back to its slot.
      let inFlight = false;
      const fit = () => {
        if (inFlight || !alive) return;
        gsap.set(logo, { clearProps: "transform" });
        Flip.fit(logo, slot, { scale: true });
      };
      fit();
      let raf = 0;
      const onResize = () => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(fit);
      };
      window.addEventListener("resize", onResize);
      disposers.push(() => {
        cancelAnimationFrame(raf);
        window.removeEventListener("resize", onResize);
      });

      // Cursor-responsive ambient light (fine pointers only).
      if (light && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
        const xTo = gsap.quickTo(light, "x", { duration: 1.2, ease: "power3.out" });
        const yTo = gsap.quickTo(light, "y", { duration: 1.2, ease: "power3.out" });
        const clampX = gsap.utils.clamp(-140, 140);
        const clampY = gsap.utils.clamp(-90, 90);
        const onMove = (e: PointerEvent) => {
          xTo(clampX((e.clientX - window.innerWidth / 2) * 0.2));
          yTo(clampY((e.clientY - window.innerHeight / 2) * 0.2));
        };
        window.addEventListener("pointermove", onMove, { passive: true });
        disposers.push(() => window.removeEventListener("pointermove", onMove));
      }

      // ── Real initialisation milestones drive the progress line ──────────
      const milestones = new Set<string>();
      const TOTAL = 5; // mounted, fonts, icon decoded, window load, assembled
      const progressTo = progressBar
        ? gsap.quickTo(progressBar, "scaleX", { duration: 0.6, ease: "power2.out" })
        : null;
      if (progressBar) gsap.set(progressBar, { scaleX: 0, transformOrigin: "0% 50%" });
      const hit = (name: string) => {
        if (!alive || milestones.has(name)) return;
        milestones.add(name);
        progressTo?.(milestones.size / TOTAL);
      };
      hit("mounted");
      const fontsReady = (document.fonts?.ready ?? Promise.resolve()).then(() => hit("fonts"));
      const iconReady = decodeImage(one<HTMLImageElement>("img", icon)).then(() => hit("icon"));
      if (document.readyState === "complete") hit("load");
      else {
        const onLoad = () => hit("load");
        window.addEventListener("load", onLoad, { once: true });
        disposers.push(() => window.removeEventListener("load", onLoad));
      }
      const assetsReady = Promise.all([fontsReady, iconReady]);

      // ── Initial states (mirror the pre-paint CSS) ───────────────────────
      const lengths = ecgLengths(ECG.points);
      const L = lengths[lengths.length - 1];
      const PULSE = 74;
      gsap.set([aastha, clinic], { opacity: 1 });
      gsap.set(ecgLine, { opacity: 1, strokeDasharray: `${L} ${L}`, strokeDashoffset: L });
      gsap.set(ecgPulse, { strokeDasharray: `${PULSE} ${L + PULSE}`, strokeDashoffset: PULSE });

      const DRAW_AT = 1.4;
      const DRAW = 0.8;
      const drawEase = gsap.parseEase("sine.inOut");
      const peakAt =
        DRAW_AT + DRAW * inverseEase(drawEase, lengths[ECG.peakIndex] / L);

      const pulseRing = (
        tl: gsap.core.Timeline,
        el: Element | null,
        at: number,
        { peak, from, to, dur }: { peak: number; from: number; to: number; dur: number },
      ) => {
        if (!el) return;
        tl.fromTo(el, { scale: from }, { scale: to, duration: dur, ease: "sine.out" }, at)
          .fromTo(el, { opacity: 0 }, { opacity: peak, duration: dur * 0.18, ease: "none" }, at)
          .to(el, { opacity: 0, duration: dur * 0.8, ease: "sine.in" }, at + dur * 0.2);
      };

      // ── Master timeline ─────────────────────────────────────────────────
      const tl = gsap.timeline({ paused: true, defaults: { ease: "power3.out" } });
      master = tl;

      // Stage 1 — ambient introduction (0.00–0.40)
      tl.fromTo(glow, { opacity: 0, scale: 0.82 }, { opacity: 1, scale: 1, duration: 1.4, ease: "sine.out" }, 0)
        .fromTo(rings, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 1.2, stagger: 0.16, ease: "sine.out" }, 0.05)
        .fromTo(light, { opacity: 0 }, { opacity: 1, duration: 1 }, 0.2)
        .fromTo(progressWrap, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.1);

      // Gate: never reveal the icon or type before they can render (≤1.5s).
      tl.addLabel("reveal", 0.4).addPause("reveal", () => {
        let resumed = false;
        const go = () => {
          if (resumed || !alive || finished) return;
          resumed = true;
          tl.play();
        };
        assetsReady.then(go);
        const cap = window.setTimeout(go, 1500);
        disposers.push(() => window.clearTimeout(cap));
      });

      // Stage 2 — medical icon (0.40–1.10)
      tl.fromTo(
        icon,
        { opacity: 0, scale: 0.85, yPercent: 4, clipPath: "circle(0% at 50% 58%)", transformOrigin: "50% 60%" },
        { opacity: 1, scale: 1, yPercent: 0, clipPath: "circle(75% at 50% 50%)", duration: 0.85 },
        "reveal",
      );
      pulseRing(tl, iconPulse, 0.72, { peak: 0.45, from: 0.8, to: 1.16, dur: 1.0 });

      // Stage 3 — divider + wordmark (0.90–1.70)
      tl.fromTo(divider, { opacity: 1, scaleY: 0 }, { scaleY: 1, duration: 0.75, ease: "power3.inOut" }, 0.9)
        .fromTo(aLetters, { yPercent: 118 }, { yPercent: 0, duration: 0.75, stagger: 0.045 }, 0.95)
        .fromTo(cLetters, { yPercent: 118 }, { yPercent: 0, duration: 0.75, stagger: 0.045 }, 1.12);

      // Stage 4 — live ECG (1.40–2.20)
      tl.to(ecgLine, { strokeDashoffset: 0, duration: DRAW, ease: "sine.inOut" }, DRAW_AT)
        .fromTo(
          ecgPulse,
          { opacity: 1, strokeDashoffset: PULSE },
          { strokeDashoffset: PULSE - L, duration: DRAW, ease: "sine.inOut" },
          DRAW_AT,
        )
        .to(ecgPulse, { opacity: 0, duration: 0.35, ease: "power1.out" }, DRAW_AT + DRAW - 0.12);
      if (ecgPeak) {
        tl.fromTo(
          ecgPeak,
          { opacity: 0, scale: 0.4, transformOrigin: "50% 50%" },
          { opacity: 1, scale: 1, duration: 0.2, ease: "power2.out" },
          peakAt - 0.05,
        ).to(ecgPeak, { opacity: 0, scale: 1.25, duration: 0.55, ease: "sine.out" }, peakAt + 0.15);
      }
      // Heartbeat → icon pulse ring + background ripples, on the peak.
      pulseRing(tl, iconPulse, peakAt, { peak: 0.5, from: 0.86, to: 1.22, dur: 0.9 });
      ripples.forEach((r, i) =>
        pulseRing(tl, r, peakAt + i * 0.22, { peak: 0.18 - i * 0.04, from: 0.55, to: 1.55, dur: 1.6 }),
      );

      // Stage 5 — Gujarati name + rules (1.80–2.40)
      tl.fromTo(gujarati, { opacity: 1, yPercent: 135 }, { yPercent: 0, duration: 0.8 }, 1.85)
        .fromTo([ruleL, ruleR], { opacity: 1, scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: "power3.inOut" }, 1.95);

      // Stage 6 — hold, then hand over to the navbar (2.40–2.65)
      tl.addLabel("hold", 2.4)
        .call(() => hit("assembled"), [], "hold")
        .to(progressWrap, { opacity: 0, y: 6, duration: 0.35, ease: "power2.in" }, 2.42)
        .call(() => startFlight(), [], 2.65);

      // ── Signature shared-element transition ─────────────────────────────
      const startFlight = () => {
        if (!alive || finished) return;
        inFlight = true;
        const state = Flip.getState(logo);
        gsap.set(logo, { clearProps: "transform" }); // true home: the navbar slot

        const t2 = gsap.timeline({ defaults: { ease: "power3.inOut" }, onComplete: finish });
        flight = t2;
        t2.to(ambient, { opacity: 0, duration: 0.5, ease: "power2.out" }, 0)
          .call(() => window.dispatchEvent(new Event("aastha:reveal")), [], 0.35)
          .fromTo(navBg, { opacity: 0 }, { opacity: 1, duration: 0.8, ease: "power2.inOut" }, 0.12)
          .add(Flip.from(state, { duration: 1.0, ease: "power3.inOut", scale: true }), 0)
          .fromTo(
            loader,
            { clipPath: "inset(0% 0% 0% 0%)" },
            { clipPath: "inset(0% 0% 100% 0%)", duration: 0.9 },
            0.2,
          )
          .fromTo(links, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.55, stagger: 0.07, ease: "power3.out" }, 0.35)
          .fromTo(burger, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.5, ease: "power3.out" }, 0.55)
          .fromTo(cta, { opacity: 0, y: 10, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: "power3.out" }, 0.65);
      };

      tl.play(0);
    } catch (err) {
      if (process.env.NODE_ENV !== "production") console.error("[brand intro]", err);
      finish();
    }

    return () => {
      alive = false;
      disposers.splice(0).forEach((d) => d());
      if (!finished) html.classList.remove("intro-lock");
    };
  }, []);
}
