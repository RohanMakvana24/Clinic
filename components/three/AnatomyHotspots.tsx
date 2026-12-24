"use client";

import { useEffect, useRef, type RefObject } from "react";
import { SERVICES } from "@/lib/services-data";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import type { AnatomyRuntime } from "./anatomy-runtime";
import type { AnatomyModelHandle, SurfacePoint } from "./HumanAnatomyModel";

type Props = {
  runtimeRef: RefObject<AnatomyRuntime>;
  modelRef: RefObject<AnatomyModelHandle | null>;
  /** DOM layer laid exactly over the canvas, holding the markers. */
  overlayRef: RefObject<HTMLElement | null>;
  /** Section stage, holding the connector SVG and the information panel. */
  stageRef: RefObject<HTMLElement | null>;
};

const p = new Vector3();
const n = new Vector3();
const toCam = new Vector3();

/**
 * Positions DOM hotspots on the real mesh surface every rendered frame.
 * - `[data-h][data-x]` elements are raycast once onto the model (cached) and
 *   follow it as it rotates; they hide when their surface faces away from
 *   the camera, so markers never show through the body.
 * - `[data-world]` elements are fixed scene positions (service symbols).
 * Also draws the connector from the primary hotspot to the information panel.
 */
export function AnatomyHotspots({ runtimeRef, modelRef, overlayRef, stageRef }: Props) {
  const cache = useRef(new Map<string, SurfacePoint | null>());

  // Raycast every configured hotspot while the browser is idle, so the first
  // switch to a hotspot service never pays for it.
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 200));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = idle(() => {
      const handle = modelRef.current;
      if (!handle) return;
      for (const service of SERVICES) {
        for (const spot of service.hotspots) {
          const key = `${spot.h},${spot.x}`;
          if (!cache.current.has(key)) cache.current.set(key, handle.surfacePoint(spot.h, spot.x));
        }
      }
    });
    return () => cancel(id);
  }, [modelRef]);

  useFrame(({ camera, size }) => {
    const root = overlayRef.current;
    const handle = modelRef.current;
    if (!root || !handle) return;
    const rt = runtimeRef.current;
    handle.mesh.updateWorldMatrix(true, false);
    camera.updateMatrixWorld();
    const revealed = rt.reveal.v > 0.92;
    let primary: { x: number; y: number } | null = null;

    for (const el of root.querySelectorAll<HTMLElement>("[data-h],[data-world]")) {
      let visible = revealed;
      if (el.dataset.world) {
        const [x, y, z] = el.dataset.world.split(",").map(Number);
        p.set(x, y, z);
      } else {
        const key = `${el.dataset.h},${el.dataset.x}`;
        if (!cache.current.has(key)) {
          cache.current.set(key, handle.surfacePoint(Number(el.dataset.h), Number(el.dataset.x)));
        }
        const hit = cache.current.get(key);
        if (!hit) {
          el.dataset.visible = "false";
          continue;
        }
        p.copy(hit.p).applyMatrix4(handle.mesh.matrixWorld);
        n.copy(hit.n).transformDirection(handle.mesh.matrixWorld);
        toCam.copy(camera.position).sub(p).normalize();
        visible &&= n.dot(toCam) > 0.25;
      }
      p.project(camera);
      const sx = (p.x * 0.5 + 0.5) * size.width;
      const sy = (-p.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
      const v = String(visible);
      if (el.dataset.visible !== v) el.dataset.visible = v;
      if (visible && !primary && el.dataset.primary === "true") primary = { x: sx, y: sy };
    }

    // Connector: primary hotspot → information panel (side-by-side layout only).
    const st = stageRef.current;
    const path = st?.querySelector<SVGPathElement>("[data-connector] path");
    const panel = st?.querySelector<HTMLElement>("[data-connector-target]");
    if (!st || !path || !panel) return;
    if (!primary) {
      if (path.getAttribute("d")) path.setAttribute("d", "");
      return;
    }
    const sr = st.getBoundingClientRect();
    const or = root.getBoundingClientRect();
    const pr = panel.getBoundingClientRect();
    // The overlay bleeds past its column; test against the view column itself.
    const vr = (root.parentElement ?? root).getBoundingClientRect();
    if (pr.left < vr.right - 4) {
      if (path.getAttribute("d")) path.setAttribute("d", "");
      return;
    }
    const sx = or.left - sr.left + primary.x;
    const sy = or.top - sr.top + primary.y;
    const ex = pr.left - sr.left;
    // Ends on the node dot drawn at the panel's vertical centre.
    const ey = pr.top - sr.top + pr.height / 2;
    const elbow = Math.max(sx + 24, ex - 56);
    path.setAttribute(
      "d",
      `M${(sx + 10).toFixed(1)} ${sy.toFixed(1)}H${elbow.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}`,
    );
  });

  return null;
}
