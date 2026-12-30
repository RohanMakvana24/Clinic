"use client";

import {useSite} from "../SitePreview";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { DEFAULT_SERVICE, SERVICES } from "@/lib/services-data";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { frontYaw, useAnatomyInteraction } from "@/hooks/useAnatomyInteraction";
import { useServiceAnimation } from "@/hooks/useServiceAnimation";
import { createRuntime, type AnatomyRuntime } from "../three/anatomy-runtime";
import { useBrandTransition } from "../providers/BrandTransitionProvider";
import { ServicesHeader } from "./ServicesHeader";
import { ServiceNavigation } from "./ServiceNavigation";
import { ServiceDetails } from "./ServiceDetails";
import { ServiceOverlay } from "./ServiceHotspot";
import { ServiceControls } from "./ServiceControls";
import "./services.css";

// One WebGL canvas for the whole section, loaded only on the client and only
// once the section approaches the viewport.
const AnatomyScene = dynamic(() => import("../three/AnatomyScene"), { ssr: false });

export default function ServicesSection() {
  const {services}=useSite();
  const [index, setIndex] = useState(DEFAULT_SERVICE);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);
  const [near, setNear] = useState(false);
  const [active, setActive] = useState(false);
  const [live, setLive] = useState(false);
  const [failed, setFailed] = useState(false);
  const [dragged, setDragged] = useState(false);
  const reduced = useReducedMotion();
  const { introDone } = useBrandTransition();
  // Never compete with the brand intro for the GPU or the network.
  const introReady = introDone || reduced;

  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const runtime = useRef<AnatomyRuntime>(null as unknown as AnatomyRuntime);
  if (runtime.current === null) runtime.current = createRuntime(SERVICES[DEFAULT_SERVICE]);

  const handleLive = useCallback(() => setLive(true), []);
  const handleFailed = useCallback(() => setFailed(true), []);
  const handleFirstDrag = useCallback(() => setDragged(true), []);
  const { rotateBy, reset } = useAnatomyInteraction(runtime, surface, stage, {
    reduced,
    onFirstDrag: handleFirstDrag,
  });

  const select = useCallback(
    (next: number) => {
      if (next === index) return;
      const i = runtime.current.input;
      // Bring the front of the model back so the new hotspots face the visitor.
      i.yaw = frontYaw(i.yaw);
      i.pitch = 0;
      i.lastInput = performance.now();
      setPrevIndex(index);
      setIndex(next);
    },
    [index],
  );

  // One scroll interval per service. Native scrolling stays available at both ends.
  const scrollPosition = useCallback(() => {
    const rail = track.current!;
    const panel = stage.current!;
    const top = parseFloat(getComputedStyle(panel).top);
    const step = (rail.offsetHeight - panel.offsetHeight) / SERVICES.length;
    return { offset: top - rail.getBoundingClientRect().top, step };
  }, []);

  const syncService = useEffectEvent(() => {
    const { offset, step } = scrollPosition();
    if (step <= 0) return;
    select(Math.max(0, Math.min(SERVICES.length - 1, Math.floor(offset / step))));
  });

  useEffect(() => {
    const sync = () => syncService();
    const observer = new ResizeObserver(sync);
    observer.observe(track.current!);
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);

  const navigate = (next: number) => {
    const { offset, step } = scrollPosition();
    select(next);
    // Jump to the middle of the selected interval without playing intermediate tabs.
    window.scrollBy({ top: (next + 0.5) * step - offset, behavior: "instant" });
  };

  // Centralised state → scene.
  useEffect(() => {
    const rt = runtime.current;
    rt.service = services[index];
    rt.reduced = reduced;
    rt.input.wake();
  }, [index, reduced, services]);

  // Lazy-mount near the viewport; render only while the stage is visible and
  // the tab is shown (the hero canvas suspends the same way).
  useEffect(() => {
    const el = stage.current!;
    let visible = false;
    const update = () => setActive(visible && !document.hidden);
    const nearObs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setNear(true);
          nearObs.disconnect();
        }
      },
      { rootMargin: "120px 0px" },
    );
    const visObs = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      update();
    });
    nearObs.observe(el);
    // Render only while the 3D stage itself is on screen (not just the header).
    visObs.observe(el);
    document.addEventListener("visibilitychange", update);
    return () => {
      nearObs.disconnect();
      visObs.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  useServiceAnimation(
    section,
    () => runtime.current.reveal,
    () => runtime.current.input.wake(),
    reduced,
  );

  const service = services[index];

  return (
    <section
      id="treatments"
      data-section
      ref={section}
      className="svc"
      aria-labelledby="treatments-title"
    >
      <div className="svc-bg" aria-hidden />
      <div className="svc-wrap">
        <ServicesHeader />
        <div ref={track} className="svc-track">
          <div ref={stage} className="svc-stage">
            <ServiceNavigation services={services} index={index} onSelect={navigate} />

            <div className="svc-view" data-live={live} data-failed={failed}>
              <div
                ref={surface}
                className="svc-surface"
                tabIndex={0}
                role="group"
                aria-roledescription="3D model"
                aria-label="Interactive 3D model of the human lymphatic system. Drag, or use the arrow keys, to rotate; Home resets the view."
              >
                {near && introReady && (
                  <AnatomyScene
                    runtimeRef={runtime}
                    active={active && introReady}
                    overlayRef={overlay}
                    stageRef={stage}
                    onLive={handleLive}
                    onFailed={handleFailed}
                  />
                )}
              </div>
              <div ref={overlay} className="svc-overlay">
                {live && <ServiceOverlay service={service} />}
              </div>
              {!failed && (
                <ServiceControls onRotate={rotateBy} onReset={reset} dragged={dragged} />
              )}
            </div>

            <ServiceDetails
              services={services}
              index={index}
              prevIndex={prevIndex}
              reduced={reduced}
              onSelect={navigate}
            />

            <svg className="svc-connector" data-connector aria-hidden>
              <path key={service.id} pathLength={1} />
            </svg>
          </div>
          <div aria-hidden style={{ height: `calc(${SERVICES.length} * clamp(220px, 38svh, 420px))` }} />
        </div>
      </div>
    </section>
  );
}
