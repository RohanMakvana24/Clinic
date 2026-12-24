"use client";
import { Canvas, useThree, useFrame } from "@react-three/fiber";
import {
  Component,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  DataTexture,
  RepeatWrapping,
  Mesh,
  MathUtils,
  PCFShadowMap,
} from "three";
import { useAdaptiveQuality } from "@/hooks/useAdaptiveQuality";
import Exhibition from "./Exhibition";
import { Ribbon } from "./ribbon";

type Props = {
  active: boolean;
  index: number;
  reduced: boolean;
  onLive: () => void;
  onFail: () => void;
  onSettled: (index: number) => void;
};
class Guard extends Component<{ fail: () => void; children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.fail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
function satin() {
  const bytes = new Uint8Array(64 * 128 * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    const v =
      182 + 22 * Math.sin(Math.floor(i / 256) * 2.8) + 8 * Math.sin(i * 0.36);
    bytes[i] = bytes[i + 1] = bytes[i + 2] = v;
    bytes[i + 3] = 255;
  }
  const t = new DataTexture(bytes, 64, 128);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(22, 1);
  t.needsUpdate = true;
  return t;
}
const views = [
  [-0.38, 1.76, 10.9],
  [0.48, 1.57, 11.4],
  [-0.45, 1.85, 11.35],
  [0.12, 1.56, 10.95],
];
function Artwork({
  active,
  index,
  reduced,
  onLive,
  onSettled,
  dpr,
}: Props & { dpr: number }) {
  const invalidate = useThree((s) => s.invalidate);
  const small = useThree((s) => s.size.width < 650);
  const mesh = useRef<Mesh>(null);
  const ribbon = useMemo(() => new Ribbon(small ? 160 : 224, small), [small]);
  const fabric = useMemo(() => satin(), []);
  const state = useRef({
    last: 0,
    age: 0,
    reported: -1,
    x: 0,
    y: 0,
    tx: 0,
    ty: 0,
    cam: [...views[0]],
  });
  useAdaptiveQuality(dpr, () => false);
  useEffect(() => () => ribbon.geometry.dispose(), [ribbon]);
  useEffect(() => () => fabric.dispose(), [fabric]);
  useEffect(() => {
    onLive();
  }, [onLive]);
  useEffect(() => {
    const s = state.current;
    s.last = 0;
    invalidate();
    if (!active || reduced || small || !matchMedia("(pointer:fine)").matches)
      return;
    const el = document.getElementById("why-aastha")!;
    function move(e: PointerEvent) {
      if (e.pointerType !== "mouse") return;
      const rect = el.querySelector(".care-stage")!.getBoundingClientRect();
      s.tx = e.clientX / innerWidth - 0.5;
      s.ty = (e.clientY - rect.top) / rect.height - 0.5;
      invalidate();
    }
    function reset() {
      s.tx = s.ty = 0;
      invalidate();
    }
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", reset);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", reset);
      s.tx = s.ty = 0;
    };
  }, [active, reduced, small, invalidate]);
  useEffect(() => {
    state.current.last = 0;
    invalidate();
  }, [index, invalidate]);
  useFrame(({ camera, size }) => {
    if (!active) return;
    const s = state.current,
      now = performance.now(),
      dt = s.last ? (now - s.last) / 1000 : 0;
    s.last = now;
    s.age += dt;
    const moving = ribbon.update(index, dt, reduced);
    if (moving && s.reported !== -1) {
      s.reported = -1;
      onSettled(-1);
    }
    if (!moving && s.reported !== index) {
      s.reported = index;
      onSettled(index);
    }
    let pending = moving;
    for (let i = 0; i < 3; i++) {
      const target = views[index][i];
      s.cam[i] = reduced ? target : MathUtils.damp(s.cam[i], target, 3.6, dt);
      pending ||= Math.abs(s.cam[i] - target) > 0.001;
    }
    s.x = reduced ? 0 : MathUtils.damp(s.x, s.tx, 5, dt);
    s.y = reduced ? 0 : MathUtils.damp(s.y, s.ty, 5, dt);
    pending ||= Math.abs(s.x - s.tx) + Math.abs(s.y - s.ty) > 0.001;
    const zoom = Math.max(1, (1.02 * size.height) / size.width);
    camera.position.set(
      s.cam[0] + s.x * 0.37,
      s.cam[1] + s.y * 0.25,
      s.cam[2] * zoom,
    );
    camera.lookAt(0, -0.17, 0);
    const obj = mesh.current!;
    obj.rotation.y =
      s.x * 0.17 +
      (index === 2 && !reduced ? 0.064 * Math.sin(s.age * 0.77) : 0);
    obj.rotation.x = s.y * 0.11;
    obj.scale.setScalar(
      index === 0 && !reduced
        ? 1 + 0.012 * Math.pow(Math.max(0, Math.sin(s.age * 2.25)), 6)
        : 1,
    );
    if (!reduced && pending) invalidate();
  });
  useEffect(() => {
    if (!active || reduced || small || (index !== 0 && index !== 2)) return;
    const timer = setInterval(() => invalidate(), 1000 / 24);
    return () => clearInterval(timer);
  }, [active, reduced, small, index, invalidate]);
  return (
    <>
      <Exhibition small={small} />
      <mesh
        ref={mesh}
        geometry={ribbon.geometry}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <meshPhysicalMaterial
          color="#007051"
          metalness={0.18}
          roughness={0.4}
          roughnessMap={fabric}
          sheen={0.36}
          sheenColor="#65ae91"
          sheenRoughness={0.46}
          clearcoat={0.09}
          clearcoatRoughness={0.42}
        />
      </mesh>
    </>
  );
}
export default function RibbonScene(props: Props) {
  const [support] = useState(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  });
  const [dpr] = useState(() =>
    Math.min(Math.max(1, devicePixelRatio), innerWidth < 760 ? 1.2 : 1.65),
  );
  const { onFail } = props;
  useEffect(() => {
    if (!support) onFail();
  }, [support, onFail]);
  if (!support) return null;
  return (
    <Guard fail={onFail}>
      <Canvas
        frameloop={props.active ? "demand" : "never"}
        shadows={{ enabled: true, type: PCFShadowMap }}
        camera={{ position: [0, 1.8, 11], fov: 34, near: 0.35, far: 40 }}
        dpr={dpr}
        gl={{ antialias: true }}
        onCreated={({ gl }) =>
          gl.domElement.addEventListener("webglcontextlost", onFail, {
            once: true,
          })
        }
      >
        <Artwork {...props} dpr={dpr} />
      </Canvas>
    </Guard>
  );
}
