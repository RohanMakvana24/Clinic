import { useMemo, useRef, useEffect } from "react";
import {
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Texture,
  MathUtils,
} from "three";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Binding, Spine, Clip } from "./Binding";
import { sheet, bend } from "./paper";
import { printPage } from "./print";
import type { DeskProps } from "./DeskScene";

type Page = Mesh<PlaneGeometry, MeshStandardMaterial>;
const ease = (t: number) => t * t * (3 - 2 * t);
export default function Book({
  index,
  active,
  reduced,
  entered,
  onSelect,
  onAction,
  onPage,
  grain,
  logo,
  small,
}: DeskProps & { grain: Texture; logo: Texture; small: boolean }) {
  const cover = useRef<Group>(null),
    trim = useRef<Group>(null);
  const left = useRef<Page>(null),
    right = useRef<Page>(null),
    front = useRef<Page>(null),
    back = useRef<Page>(null);
  const invalidate = useThree((s) => s.invalidate);
  const pages = useMemo(() => {
    const l = sheet(true);
    bend(l, 1);
    return [l, sheet(), sheet(), sheet(true)];
  }, []);
  useEffect(() => () => pages.forEach((g) => g.dispose()), [pages]);
  const prints = useMemo(() => {
    const make = (i: number, s: "left" | "right" | "title") =>
      printPage(i, s, logo.image as HTMLImageElement, small);
    return {
      left: [0, 1, 2, 3].map((i) => make(i, "left")),
      right: [0, 1, 2, 3].map((i) => make(i, "right")),
      title: make(0, "title"),
    };
  }, [logo, small]);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const all = [prints.title, ...prints.left, ...prints.right];
    // Upload page textures one per idle slot, so turning to a new page
    // never stalls on a large texture upload.
    let id = 0,
      n = 0;
    const idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 60));
    const cancel = window.cancelIdleCallback ?? clearTimeout;
    const next = () => {
      if (n < all.length) {
        gl.initTexture(all[n++]);
        id = idle(next) as number;
      }
    };
    id = idle(next) as number;
    return () => {
      cancel(id);
      all.forEach((t) => t.dispose());
    };
  }, [prints, gl]);
  const state = useRef({
    current: 0,
    to: 0,
    open: 0,
    progress: 0,
    hover: 0,
    lift: 0,
    corner: 0,
    reported: -1,
    lastFrame: 0,
  });
  useEffect(() => {
    state.current.lastFrame = 0;
    invalidate();
  }, [active, reduced, entered, invalidate]);
  useEffect(() => invalidate(), [index, invalidate]);
  useFrame(() => {
    if (!active) return;
    // Finish one turn before moving toward the most recently requested chapter.
    const s = state.current;
    // Demand rendering has long idle gaps. Count only time inside an active
    // animation, including slow frames, and reset the clock on visibility changes.
    const now = performance.now();
    const dt = s.lastFrame ? (now - s.lastFrame) / 1000 : 0;
    s.lastFrame = now;
    const l = left.current!,
      r = right.current!,
      a = front.current!,
      b = back.current!;
    if (reduced) {
      s.open = 2;
      s.current = s.to = index;
      s.hover = 0;
    } else if (entered && s.open < 2) s.open = Math.min(2, s.open + dt / 0.99);
    const opening = s.open < 2;
    if (!opening && s.current === s.to && index !== s.current) {
      s.corner = Math.max(0, s.lift * Math.sign(index - s.current));
      s.hover = 0;
      s.to = index;
      s.progress = 0;
    } else if (!opening && s.current !== s.to) {
      s.progress = Math.min(1, s.progress + dt / 1.07);
      if (s.progress === 1) s.current = s.to;
    }
    const turning = s.current !== s.to,
      forward = s.to > s.current;
    const moving = turning || opening;
    const hinge = ease(Math.min(1, s.open));
    cover.current!.rotation.z = -Math.PI * (1 - hinge);
    trim.current!.visible = !moving && s.current === 0;
    const leftIndex = turning && !forward ? s.to : s.current;
    const rightIndex = turning && forward ? s.to : s.current;
    l.material.map = opening ? prints.title : prints.left[leftIndex];
    r.material.map = prints.right[rightIndex];
    a.visible = b.visible = turning || opening;
    if (moving) {
      const t = opening
        ? ease(Math.max(0, s.open - 1))
        : ease(forward ? s.progress : 1 - s.progress);
      a.material.map = opening
        ? prints.title
        : prints.right[forward ? s.current : s.to];
      b.material.map = prints.left[forward ? s.to : s.current];
      if (a.geometry.userData.angle !== t) {
        // Transfer a hovered corner to the moving sheet, then release the curl.
        const phase = opening ? Math.max(0, s.open - 1) : s.progress;
        const curl =
          (s.corner + Math.sin(Math.PI * Math.min(1, phase * 3))) *
          Math.max(0, 1 - phase * 2.8);
        bend(a.geometry, t, curl, 0.009);
        bend(b.geometry, t, curl, 0.009);
        a.geometry.userData.angle = t;
      }
    } else if (s.reported !== s.current) {
      s.reported = s.current;
      onPage(s.current);
    }
    const target = moving ? 0 : s.hover;
    if (s.lift !== target) {
      s.lift = moving || reduced ? 0 : MathUtils.damp(s.lift, target, 14, dt);
      if (Math.abs(s.lift - target) < 0.01) s.lift = target;
      bend(l.geometry, 1, Math.max(0, -s.lift));
      bend(r.geometry, 0, Math.max(0, s.lift));
    }
    if (
      (opening && entered) ||
      turning ||
      s.lift !== target ||
      (!opening && index !== s.current)
    ) {
      invalidate();
    } else {
      s.lastFrame = 0;
    }
  });
  function hit(
    e: ThreeEvent<PointerEvent | MouseEvent>,
    side: number,
    click = false,
  ) {
    const s = state.current;
    if (s.open < 2 || s.current !== s.to || !e.uv) return;
    const { x, y } = e.uv;
    const corner =
      y < 0.21 &&
      (side > 0 ? x > 0.81 && s.current < 3 : x < 0.19 && s.current > 0);
    if (!click) {
      s.hover = corner && !reduced ? side : 0;
      invalidate();
      return;
    }
    s.hover = 0;
    if (corner) onSelect(s.current + side);
    else if (side > 0 && y > 0.78 && y < 0.95 && x > 0.07 && x < 0.93)
      onSelect(Math.min(3, Math.floor((x - 0.07) / 0.214)));
    else if (side > 0 && y < 0.15 && y > 0.035 && x > 0.19 && x < 0.8)
      onAction(s.current);
  }
  function surface(i: number, side: number) {
    return (
      <mesh
        ref={[left, right, front, back][i]}
        position-y={0.333}
        geometry={pages[i]}
        receiveShadow
        castShadow={i > 1}
        onClick={side ? (e) => hit(e, side, true) : undefined}
        onPointerMove={
          side
            ? (e) => {
                if (e.pointerType === "mouse") hit(e, side);
              }
            : undefined
        }
        onPointerOut={
          side
            ? () => {
                state.current.hover = 0;
                invalidate();
              }
            : undefined
        }
      >
        <meshStandardMaterial
          map={prints.title}
          bumpMap={grain}
          bumpScale={0.008}
          roughness={0.94}
        />
      </mesh>
    );
  }
  return (
    <>
      <group ref={cover} position-y={0.49}>
        <group position-y={-0.49}>
          <Binding front grain={grain} logo={logo} />
          {surface(0, -1)}
        </group>
      </group>
      <Binding front={false} grain={grain} logo={logo} />
      {surface(1, 1)}
      {surface(2, 0)}
      {surface(3, 0)}
      <Spine />
      <group ref={trim}>
        <Clip />
      </group>
    </>
  );
}
