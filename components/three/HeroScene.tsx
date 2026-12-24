"use client";

import {
  Component,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Group, MathUtils, Mesh, MeshBasicMaterial, PCFShadowMap } from "three";
import { ECGCable, Ripple, type ECGCableHandle } from "./ECGCable";
import Stethoscope from "./Stethoscope";
import Studio, { BakedContactShadow } from "./Studio";

type Motion = { x: number; y: number; scroll: number };
type Drag = { active: boolean; target: number; tilt: number };

type Props = {
  active: boolean;
  ready: boolean;
  reduced: boolean;
  motion: RefObject<Motion>;
  /** Fired once, the first time the visitor drags the model. */
  onFirstDrag?: () => void;
  /** Fired once the first real frame is on screen (poster can fade out). */
  onLive?: () => void;
};

class Fallback extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Heartbeat cadence (seconds). */
const BEAT_EVERY = 2.6;
const PULSE_TRAVEL = 1.35;
const BEAT_LENGTH = 1.7;

/** Two soft bumps — "lub" then a smaller "dub". */
const lubDub = (t: number) =>
  Math.exp(-(((t - 0.06) / 0.055) ** 2)) + 0.6 * Math.exp(-(((t - 0.3) / 0.06) ** 2));

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function Product({
  active,
  ready,
  reduced,
  motion,
  onLive,
  onFirstDrag,
}: Props) {
  const model = useRef<Group>(null);
  const chest = useRef<Group>(null);
  const ripple = useRef<Mesh>(null);
  const cable = useRef<ECGCableHandle>(null);
  const invalidate = useThree((state) => state.invalidate);
  const canvas = useThree((state) => state.gl.domElement);
  const drag = useRef<Drag>({ active: false, target: 0, tilt: 0 });
  const small = useThree((state) => state.size.width < 800);
  const pose = useRef({ x: 0, y: 0, scroll: 0, entry: 1 });
  const spin = useRef({ rot: 0, tilt: 0 });
  const beat = useRef(-1); // start time of the current beat, in seconds
  const liveSent = useRef(false);

  // Re-render on input while visible (frameloop is "demand").
  useEffect(() => {
    if (!active) return;
    invalidate();
    if (reduced) return;
    const poke = () => invalidate();
    window.addEventListener("pointermove", poke);
    window.addEventListener("pointerout", poke);
    window.addEventListener("scroll", poke, { passive: true });
    return () => {
      window.removeEventListener("pointermove", poke);
      window.removeEventListener("pointerout", poke);
      window.removeEventListener("scroll", poke);
    };
  }, [active, ready, reduced, invalidate]);

  // Drag-to-rotate (pointer capture keeps the gesture even off-canvas).
  useEffect(() => {
    const last = { x: 0, y: 0, id: -1 };
    let first = true;
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      Object.assign(last, { x: e.clientX, y: e.clientY, id: e.pointerId });
      drag.current.active = true;
      canvas.setPointerCapture(e.pointerId);
      if (first) {
        first = false;
        onFirstDrag?.();
      }
      invalidate();
    };
    const move = (e: PointerEvent) => {
      if (!drag.current.active || e.pointerId !== last.id) return;
      const w = canvas.clientWidth || 1;
      const d = drag.current;
      d.target = MathUtils.clamp(d.target + ((e.clientX - last.x) / w) * 3.2, -1.1, 1.1);
      last.x = e.clientX;
      last.y = e.clientY;
      invalidate();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== last.id) return;
      drag.current.active = false;
      last.id = -1;
      invalidate();
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
    };
  }, [canvas, invalidate, onFirstDrag]);

  // Heartbeat scheduler — only while visible, revealed and motion is allowed.
  useEffect(() => {
    if (!active || !ready || reduced) return;
    const fire = () => {
      beat.current = performance.now() / 1000;
      invalidate();
    };
    const first = window.setTimeout(fire, 900);
    const every = window.setInterval(fire, BEAT_EVERY * 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(every);
    };
  }, [active, ready, reduced, invalidate]);

  useFrame(({ camera }, dt) => {
    if (!active) return;
    const step = Math.min(dt, 0.06);
    let moving = false;

    // Pointer parallax, scroll dolly and entry settle.
    const p = pose.current;
    const target = { ...motion.current, entry: ready ? 0 : 1 };
    for (const k of Object.keys(target) as (keyof typeof target)[]) {
      p[k] = reduced ? 0 : MathUtils.damp(p[k], target[k], k === "entry" ? 3 : 5, step);
      if (!reduced && Math.abs(p[k] - target[k]) > 0.0005) moving = true;
    }

    // Drag-to-rotate with a gentle spring home on release.
    const d = drag.current;
    if (!d.active) {
      d.target = MathUtils.damp(d.target, 0, 2.4, step);
      d.tilt = MathUtils.damp(d.tilt, 0, 2.4, step);
    }
    const s = spin.current;
    s.rot = MathUtils.damp(s.rot, d.target, 9, step);
    s.tilt = MathUtils.damp(s.tilt, d.tilt, 9, step);
    if (Math.abs(s.rot) > 0.0005 || Math.abs(s.tilt) > 0.0005 || d.active) moving = true;

    const distance = 1 + p.entry * 0.09 - p.scroll * 0.075;
    camera.position.set(0.24 * p.x, (5.45 + p.y * 0.28) * distance, 10 * distance);
    camera.lookAt(-0.55, 0.69, 0);
    model.current!.rotation.y = p.x * 0.043 + p.entry * 0.06 - p.scroll * 0.055 + s.rot;

    // Heartbeat: chestpiece thump → table ripple → light runs out along the ECG.
    const t = beat.current < 0 ? -1 : performance.now() / 1000 - beat.current;
    if (t >= 0 && t < BEAT_LENGTH) {
      moving = true;
      chest.current?.scale.setScalar(1 + 0.022 * lubDub(t));
      const rp = ripple.current;
      if (rp) {
        const k = Math.min(1, t / 1.15);
        rp.visible = k < 1;
        rp.scale.setScalar(1.18 + k * 1.5);
        (rp.material as MeshBasicMaterial).opacity = 0.32 * (1 - k) ** 2;
      }
      const head = easeInOut(Math.min(1, Math.max(0, (t - 0.08) / PULSE_TRAVEL))) * 1.15 - 0.05;
      const fade = t > PULSE_TRAVEL ? Math.max(0, 1 - (t - PULSE_TRAVEL) / 0.3) : Math.min(1, t / 0.12);
      cable.current?.setPulse(head, fade);
    } else if (beat.current >= 0) {
      chest.current?.scale.setScalar(1);
      if (ripple.current) ripple.current.visible = false;
      cable.current?.setPulse(-1, 0);
    }

    if (!liveSent.current) {
      liveSent.current = true;
      requestAnimationFrame(() => onLive?.());
    }
    if (moving) invalidate();
  });

  return (
    <>
      <Studio small={small} />
      <group ref={model}>
        <Stethoscope chestRef={chest} />
        <ECGCable ref={cable} />
        <Ripple ref={ripple} />
        <BakedContactShadow small={small} />
      </group>
    </>
  );
}

export default function HeroScene(props: Props) {
  const [lost, setLost] = useState(() => {
    const probe = document.createElement("canvas").getContext("webgl2");
    probe?.getExtension("WEBGL_lose_context")?.loseContext();
    return !probe;
  });
  const small = matchMedia("(max-width:800px)").matches;
  if (lost) return null;
  return (
    <Fallback>
      <div className="hero-canvas">
        <Canvas
          frameloop={props.active ? "demand" : "never"}
          dpr={[1, small ? 1.2 : 1.75]}
          camera={{ position: [0, 6, 10], fov: 31, near: 0.25, far: 55 }}
          gl={{ antialias: true, alpha: true }}
          shadows={{ enabled: true, type: PCFShadowMap }}
          onCreated={({ gl }) =>
            gl.domElement.addEventListener("webglcontextlost", () => setLost(true), {
              once: true,
            })
          }
        >
          <Suspense fallback={null}>
            <Product {...props} />
          </Suspense>
        </Canvas>
      </div>
    </Fallback>
  );
}
