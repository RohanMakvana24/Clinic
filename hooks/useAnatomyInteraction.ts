"use client";

import { useCallback, useEffect, type RefObject } from "react";
import { PITCH_LIMITS } from "@/lib/anatomy-camera-config";

/** Mutable input runtimeRef shared between the DOM controls and the 3D scene. */
export type AnatomyInput = {
  /** Target model yaw (radians, unbounded — full 360° exploration). */
  yaw: number;
  /** Target camera pitch offset (radians, clamped to PITCH_LIMITS). */
  pitch: number;
  dragging: boolean;
  /** Pointer parallax, −1…1 across the section. */
  px: number;
  py: number;
  /** performance.now() of the last deliberate input (idle detection). */
  lastInput: number;
  /** Ask the scene for frames (it renders on demand). */
  wake: () => void;
};

const TAU = Math.PI * 2;
const KEY_STEP = Math.PI / 8;

export function createAnatomyInput(): AnatomyInput {
  return { yaw: 0, pitch: 0, dragging: false, px: 0, py: 0, lastInput: 0, wake: () => {} };
}

/** Nearest yaw that shows the model's front, so rotation never unwinds. */
export function frontYaw(yaw: number) {
  return Math.round(yaw / TAU) * TAU;
}

/**
 * Drag / keyboard / parallax for the anatomy view.
 * - Horizontal drag rotates the model freely; vertical drag tilts within
 *   limits (mouse/pen only — on touch, vertical movement stays page scroll
 *   thanks to `touch-action: pan-y`).
 * - Arrow keys rotate/tilt, Home or 0 resets; wheel is never captured.
 */
export function useAnatomyInteraction(
  runtimeRef: RefObject<{ input: AnatomyInput }>,
  surface: RefObject<HTMLElement | null>,
  area: RefObject<HTMLElement | null>,
  {
    reduced,
    onFirstDrag,
  }: {
    reduced: boolean;
    onFirstDrag?: () => void;
  },
) {
  const touch = useCallback(() => {
    runtimeRef.current.input.lastInput = performance.now();
    runtimeRef.current.input.wake();
  }, [runtimeRef]);

  const rotateBy = useCallback(
    (delta: number) => {
      runtimeRef.current.input.yaw += delta;
      touch();
    },
    [runtimeRef, touch],
  );

  const reset = useCallback(() => {
    const i = runtimeRef.current.input;
    i.yaw = frontYaw(i.yaw);
    i.pitch = 0;
    touch();
  }, [runtimeRef, touch]);

  // Drag + keyboard on the canvas surface.
  useEffect(() => {
    const el = surface.current;
    if (!el) return;
    const last = { x: 0, y: 0, id: -1, type: "" };
    let first = true;
    const i = runtimeRef.current.input;

    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      Object.assign(last, { x: e.clientX, y: e.clientY, id: e.pointerId, type: e.pointerType });
      i.dragging = true;
      el.setPointerCapture(e.pointerId);
      if (first) {
        first = false;
        onFirstDrag?.();
      }
      touch();
    };
    const move = (e: PointerEvent) => {
      if (!i.dragging || e.pointerId !== last.id) return;
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      i.yaw += ((e.clientX - last.x) / w) * 5.2;
      if (last.type !== "touch") {
        i.pitch = Math.min(
          PITCH_LIMITS[1],
          Math.max(PITCH_LIMITS[0], i.pitch + ((e.clientY - last.y) / h) * 1.4),
        );
      }
      last.x = e.clientX;
      last.y = e.clientY;
      touch();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== last.id) return;
      i.dragging = false;
      last.id = -1;
      touch();
    };
    const key = (e: KeyboardEvent) => {
      switch (e.key) {
        case "ArrowLeft":
          i.yaw -= KEY_STEP;
          break;
        case "ArrowRight":
          i.yaw += KEY_STEP;
          break;
        case "ArrowUp":
          i.pitch = Math.min(PITCH_LIMITS[1], i.pitch + 0.08);
          break;
        case "ArrowDown":
          i.pitch = Math.max(PITCH_LIMITS[0], i.pitch - 0.08);
          break;
        case "Home":
        case "0":
          i.yaw = frontYaw(i.yaw);
          i.pitch = 0;
          break;
        default:
          return;
      }
      e.preventDefault();
      touch();
    };

    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("keydown", key);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("keydown", key);
      i.dragging = false;
    };
  }, [runtimeRef, surface, onFirstDrag, touch]);

  // Pointer parallax across the whole stage (fine pointers only).
  useEffect(() => {
    const el = area.current;
    if (!el || reduced || !matchMedia("(hover:hover) and (pointer:fine)").matches) return;
    const i = runtimeRef.current.input;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      i.px = ((e.clientX - r.left) / r.width) * 2 - 1;
      i.py = ((e.clientY - r.top) / r.height) * 2 - 1;
      i.wake();
    };
    const leave = () => {
      i.px = i.py = 0;
      i.wake();
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      leave();
    };
  }, [runtimeRef, area, reduced]);

  return { rotateBy, reset };
}
