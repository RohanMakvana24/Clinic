"use client";
import { Canvas, useThree } from "@react-three/fiber";
import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { PCFShadowMap } from "three";
import type { Session } from "@/lib/clinic-schedule";
import { useAdaptiveQuality } from "@/hooks/useAdaptiveQuality";
import Timepiece from "./Timepiece";
import Studio from "./Studio";

export type ClockProps = {
  active: boolean;
  entered: boolean;
  reduced: boolean;
  exploded: boolean;
  sessions: readonly Session[];
  date: string;
  onLive: () => void;
  onFail: () => void;
};
class Boundary extends Component<{ onFail: () => void; children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
function Product(props: ClockProps & { dpr: number; ready: () => void }) {
  const { active, reduced, onLive, ready } = props;
  const invalidate = useThree((s) => s.invalidate),
    small = useThree((s) => s.size.width < 540),
    gl = useThree((s) => s.gl),
    scene = useThree((s) => s.scene),
    camera = useThree((s) => s.camera),
    get = useThree((s) => s.get);
  useAdaptiveQuality(props.dpr, () => reduced || small);
  // Compile shaders in the background (KHR_parallel_shader_compile) before
  // the first frame, so the clock appears without freezing the page.
  useEffect(() => {
    let alive = true;
    const done = () => {
      if (!alive) return;
      ready();
      onLive();
    };
    gl.compileAsync(scene, camera).then(done, done);
    return () => {
      alive = false;
    };
  }, [gl, scene, camera, ready, onLive]);
  useEffect(() => {
    if (!active) return;
    invalidate();
    // Idle cadence only: animations and pointer moves invalidate on their own.
    // The clock always reads wall time.
    let last = 0;
    const id = setInterval(
      () => {
        const now = Date.now();
        if (now - last > 1000) {
          last = now;
          get().gl.shadowMap.needsUpdate = true;
        }
        invalidate();
      },
      reduced ? 1000 : small ? 1000 / 20 : 1000 / 30,
    );
    return () => clearInterval(id);
  }, [active, reduced, small, invalidate, get]);
  return (
    <>
      <Studio small={small} />
      <Timepiece {...props} small={small} />
    </>
  );
}
export default function ClockScene(props: ClockProps) {
  const [supported] = useState(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  });
  const [dpr] = useState(() =>
    Math.max(1, Math.min(devicePixelRatio, innerWidth < 760 ? 1.25 : 1.5)),
  );
  const [compiled, setCompiled] = useState(false);
  const ready = useCallback(() => setCompiled(true), []);
  const { onFail } = props;
  useEffect(() => {
    if (!supported) onFail();
  }, [supported, onFail]);
  if (!supported) return null;
  return (
    <Boundary onFail={onFail}>
      <Canvas
        frameloop={props.active && compiled ? "demand" : "never"}
        dpr={dpr}
        gl={{ antialias: true }}
        shadows={{ enabled: true, type: PCFShadowMap }}
        camera={{ position: [0, 1.25, 11.5], fov: 33, near: 0.25, far: 45 }}
        onCreated={({ gl }) => {
          // The stand never moves: redraw the shadow map only on request
          // (Timepiece flags pose changes; the hands refresh it once a second).
          gl.shadowMap.autoUpdate = false;
          gl.shadowMap.needsUpdate = true;
          gl.domElement.addEventListener("webglcontextlost", onFail, {
            once: true,
          });
        }}
      >
        <Suspense fallback={null}>
          <Product {...props} dpr={dpr} ready={ready} />
        </Suspense>
      </Canvas>
    </Boundary>
  );
}
