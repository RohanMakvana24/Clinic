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
import { ContactShadows } from "@react-three/drei";
import { MathUtils, Vector3, type Group, type Material, type Mesh } from "three";
import { FOV } from "@/lib/anatomy-camera-config";
import { useAdaptiveQuality } from "@/hooks/useAdaptiveQuality";
import { AnatomyCameraController } from "./AnatomyCameraController";
import { AnatomyEffects } from "./AnatomyEffects";
import { AnatomyHotspots } from "./AnatomyHotspots";
import { AnatomyLighting } from "./AnatomyLighting";
import { AnatomyPlatform } from "./AnatomyPlatform";
import { HumanAnatomyModel, type AnatomyModelHandle } from "./HumanAnatomyModel";
import { easeOutCubic, track, type AnatomyRuntime } from "./anatomy-runtime";

type Props = {
  runtimeRef: RefObject<AnatomyRuntime>;
  /** Section is on screen and the tab is visible. */
  active: boolean;
  overlayRef: RefObject<HTMLElement | null>;
  stageRef: RefObject<HTMLElement | null>;
  /** First real frame is on screen — the poster can fade out. */
  onLive: () => void;
  /** WebGL unavailable or the scene failed — keep the static poster. */
  onFailed: () => void;
};

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const IDLE_FPS = 30;

/**
 * Model yaw (drag + idle sway + entrance turn), material state per service,
 * contact-shadow and architecture fade. Runs first each frame.
 */
function Director({
  runtimeRef,
  modelRef,
  yawRef,
  archRef,
  shadowRef,
}: {
  runtimeRef: RefObject<AnatomyRuntime>;
  modelRef: RefObject<AnatomyModelHandle | null>;
  yawRef: RefObject<Group | null>;
  archRef: RefObject<Group | null>;
  shadowRef: RefObject<Group | null>;
}) {
  const st = useRef({
    yaw: 0,
    sway: 0,
    network: 0,
    outline: 0,
    region: 0,
    center: new Vector3(),
    radius: 0.1,
  });

  useFrame((_, delta) => {
    const rt = runtimeRef.current;
    const dt = Math.min(delta, 0.05);
    const s = st.current;
    const i = rt.input;
    const now = performance.now();
    const reveal = MathUtils.clamp(rt.reveal.v, 0, 1);
    const e = easeOutCubic(reveal);
    if (reveal > 0 && reveal < 1) rt.busy = true;

    // Yaw: user target + very gentle idle sway + entrance turn.
    const idle = !rt.reduced && !i.dragging && reveal >= 1 && now - i.lastInput > 2600;
    const swayTarget = idle ? Math.sin((now / 1000) * 0.3) * 0.13 : 0;
    // Sway is ambient (rendered on the idle tick); only user/entrance yaw
    // asks for full-rate frames.
    s.sway = rt.reduced ? 0 : MathUtils.damp(s.sway, swayTarget, 1.2, dt);
    const target = i.yaw - (1 - e) * 0.55;
    s.yaw = rt.reduced ? target : track(rt, s.yaw, target, i.dragging ? 12 : 4.5, dt);
    if (yawRef.current) yawRef.current.rotation.y = s.yaw + s.sway;

    // Anatomy material per service.
    const h = modelRef.current;
    if (h) {
      const hl = rt.service.highlight;
      const u = h.uniforms;
      // Reduced motion: states switch instantly instead of fading.
      const k = rt.reduced ? 1e3 : 1;
      s.network = track(rt, s.network, hl.network, 4 * k, dt);
      s.outline = track(rt, s.outline, hl.outline, 4 * k, dt);
      s.region = track(rt, s.region, hl.region ? 1 : 0, 3.5 * k, dt);
      if (hl.region) {
        const c = h.regionPoint(hl.region.h, hl.region.x);
        const r = hl.region.radius * h.rawHeight;
        if (s.region < 0.05 || rt.reduced) {
          s.center.copy(c);
          s.radius = r;
        } else {
          s.center.x = track(rt, s.center.x, c.x, 4, dt);
          s.center.y = track(rt, s.center.y, c.y, 4, dt);
          s.center.z = track(rt, s.center.z, c.z, 4, dt);
          s.radius = track(rt, s.radius, r, 4, dt);
        }
      }
      u.uNetwork.value = s.network;
      u.uOutline.value = s.outline;
      u.uRegionAmt.value = s.region;
      u.uRegion.value.set(s.center.x, s.center.y, s.center.z, s.radius);
      u.uFade.value = MathUtils.smoothstep(reveal, 0.3, 1);
    }

    // Contact shadow follows the figure's fade.
    const sh = shadowRef.current;
    if (sh) {
      sh.traverse((o) => {
        const m = (o as Mesh).material as Material | undefined;
        if (m && "opacity" in m) m.opacity = 0.5 * MathUtils.smoothstep(reveal, 0.3, 1);
      });
    }

    // Architecture settles in; tick ring and arc drift slowly.
    const a = archRef.current;
    if (a) {
      a.position.y = -(1 - e) * 0.05;
      const rings = a.getObjectByName("rings");
      if (rings) {
        rings.scale.setScalar(0.94 + 0.06 * e);
        const mat = (rings.children[0] as Mesh).material as Material;
        mat.opacity = 0.16 * MathUtils.smoothstep(reveal, 0.15, 0.8);
      }
      if (!rt.reduced) {
        const ticks = a.getObjectByName("ticks");
        if (ticks) ticks.rotation.y += dt * 0.03;
        const arc = a.getObjectByName("arc");
        if (arc) arc.rotation.z += dt * 0.02;
      }
    }
  });
  return null;
}

/**
 * Last subscriber each frame: render again at full rate while anything is
 * moving, at IDLE_FPS for the slow decorative drift, and not at all when
 * reduced motion has nothing left to settle.
 */
function FrameGate({ runtimeRef }: { runtimeRef: RefObject<AnatomyRuntime> }) {
  const invalidate = useThree((s) => s.invalidate);
  const timer = useRef<number>(0);

  useEffect(() => {
    const rt = runtimeRef.current;
    rt.input.wake = () => invalidate();
    invalidate();
    return () => {
      rt.input.wake = () => {};
      window.clearTimeout(timer.current);
    };
  }, [runtimeRef, invalidate]);

  useFrame(() => {
    const rt = runtimeRef.current;
    window.clearTimeout(timer.current);
    rt.idle = false;
    if (rt.busy) {
      invalidate();
    } else if (!rt.reduced) {
      rt.idle = true;
      // invalidate() renders on the next animation frame, so wait one frame
      // less than the idle interval.
      timer.current = window.setTimeout(() => invalidate(), 1000 / IDLE_FPS - 1000 / 60 + 2);
    }
    rt.busy = false;
  });
  return null;
}

function Experience({
  runtimeRef,
  overlayRef,
  stageRef,
  onLive,
  maxDpr,
}: Omit<Props, "active" | "onFailed"> & { maxDpr: number }) {
  const small = useThree((s) => s.size.width < 700);
  const model = useRef<AnatomyModelHandle>(null);
  const yaw = useRef<Group>(null);
  const arch = useRef<Group>(null);
  const shadow = useRef<Group>(null);
  const liveSent = useRef(false);

  useAdaptiveQuality(maxDpr, () => runtimeRef.current.idle);

  useFrame(() => {
    if (liveSent.current) return;
    liveSent.current = true;
    requestAnimationFrame(() => onLive());
  });

  return (
    <>
      <Director
        runtimeRef={runtimeRef}
        modelRef={model}
        yawRef={yaw}
        archRef={arch}
        shadowRef={shadow}
      />
      <AnatomyCameraController runtimeRef={runtimeRef} />
      <AnatomyLighting small={small} />
      <AnatomyPlatform ref={arch} small={small} />
      <group ref={yaw}>
        <HumanAnatomyModel ref={model} />
        <ContactShadows
          ref={shadow}
          frames={1}
          position={[0, 0.002, 0]}
          scale={1.3}
          resolution={small ? 256 : 512}
          blur={2.2}
          far={1.2}
          opacity={0.5}
          color="#1d3a2f"
        />
      </group>
      <AnatomyEffects runtimeRef={runtimeRef} modelRef={model} />
      <AnatomyHotspots
        runtimeRef={runtimeRef}
        modelRef={model}
        overlayRef={overlayRef}
        stageRef={stageRef}
      />
      <FrameGate runtimeRef={runtimeRef} />
    </>
  );
}

function hasWebGL() {
  try {
    const probe = document.createElement("canvas").getContext("webgl2");
    probe?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!probe;
  } catch {
    return false;
  }
}

export default function AnatomyScene({ active, onFailed, ...props }: Props) {
  const [supported] = useState(hasWebGL);
  const [lost, setLost] = useState(false);
  const [maxDpr] = useState(() =>
    Math.min(window.devicePixelRatio || 1, matchMedia("(max-width:700px)").matches ? 1.25 : 1.75),
  );

  useEffect(() => {
    if (!supported || lost) onFailed();
  }, [supported, lost, onFailed]);

  useEffect(() => {
    if (active) props.runtimeRef.current.input.wake();
  }, [active, props.runtimeRef]);

  if (!supported || lost) return null;
  return (
    <SceneBoundary onError={onFailed}>
      <Canvas
        className="svc-canvas"
        frameloop={active ? "demand" : "never"}
        dpr={[1, maxDpr]}
        camera={{ position: [0, 1, 5], fov: FOV, near: 0.1, far: 30 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) =>
          gl.domElement.addEventListener("webglcontextlost", () => setLost(true), { once: true })
        }
      >
        <Suspense fallback={null}>
          <Experience {...props} maxDpr={maxDpr} />
        </Suspense>
      </Canvas>
    </SceneBoundary>
  );
}
