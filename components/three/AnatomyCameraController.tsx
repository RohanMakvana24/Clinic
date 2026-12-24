"use client";

import { useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  BODY_HEIGHT,
  CAMERA_DURATION,
  CAMERA_VIEWS,
  PITCH_LIMITS,
  viewDistance,
  type ViewId,
} from "@/lib/anatomy-camera-config";
import { easeInOutCubic, easeOutCubic, track, type AnatomyRuntime } from "./anatomy-runtime";

type Pose = { focus: number; dist: number; elev: number };

/**
 * Cinematic camera for service changes.
 * One tween at a time: a new selection starts from wherever the camera
 * currently is, so rapid clicks redirect smoothly instead of queueing or
 * jumping. Views are derived from the model's normalised height and the
 * canvas aspect, never from arbitrary coordinates.
 */
export function AnatomyCameraController({ runtimeRef }: { runtimeRef: RefObject<AnatomyRuntime> }) {
  const camera = useThree((s) => s.camera);
  const st = useRef({
    view: null as ViewId | null,
    pose: { focus: 0, dist: 0, elev: 0 } as Pose,
    from: null as Pose | null,
    t0: 0,
    pitch: 0,
    px: 0,
    py: 0,
  });

  useFrame(({ size }, delta) => {
    const rt = runtimeRef.current;
    const dt = Math.min(delta, 0.05);
    const s = st.current;
    const view = CAMERA_VIEWS[rt.service.view];
    const goal: Pose = {
      focus: view.focus * BODY_HEIGHT,
      dist: viewDistance(view, size.width / Math.max(size.height, 1)),
      elev: view.elevation,
    };
    const now = performance.now() / 1000;

    if (s.view === null || rt.reduced) {
      s.view = rt.service.view;
      s.from = null;
      s.pose = { ...goal };
    } else if (s.view !== rt.service.view) {
      s.view = rt.service.view;
      s.from = { ...s.pose };
      s.t0 = now;
    }

    if (s.from) {
      const k = Math.min(1, (now - s.t0) / CAMERA_DURATION);
      const e = easeInOutCubic(k);
      s.pose.focus = s.from.focus + (goal.focus - s.from.focus) * e;
      s.pose.dist = s.from.dist + (goal.dist - s.from.dist) * e;
      s.pose.elev = s.from.elev + (goal.elev - s.from.elev) * e;
      rt.busy = true;
      if (k >= 1) s.from = null;
    } else {
      // Settled: follow the goal directly (handles canvas resizes).
      s.pose = { ...goal };
    }

    const i = rt.input;
    const pitch = Math.min(PITCH_LIMITS[1], Math.max(PITCH_LIMITS[0], i.pitch));
    s.pitch = rt.reduced ? pitch : track(rt, s.pitch, pitch, 6, dt);
    s.px = rt.reduced ? 0 : track(rt, s.px, i.px, 3.2, dt);
    s.py = rt.reduced ? 0 : track(rt, s.py, i.py, 3.2, dt);

    const reveal = easeOutCubic(Math.min(1, Math.max(0, rt.reveal.v)));
    const d = s.pose.dist * (1 + 0.26 * (1 - reveal));
    const el = s.pose.elev + s.pitch + s.py * 0.035 + (1 - reveal) * 0.08;
    const az = s.px * 0.07;
    const tx = s.px * 0.035;
    const ty = s.pose.focus - s.py * 0.03;
    camera.position.set(
      tx + d * Math.sin(az) * Math.cos(el),
      ty + d * Math.sin(el),
      d * Math.cos(az) * Math.cos(el),
    );
    camera.lookAt(tx, ty, 0);
  });

  return null;
}
