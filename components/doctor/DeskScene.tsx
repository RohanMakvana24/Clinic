"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Environment,
  Lightformer,
  RoundedBox,
  useTexture,
} from "@react-three/drei";
import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { MathUtils, PCFShadowMap, InstancedMesh, Matrix4 } from "three";
import { useAdaptiveQuality } from "@/hooks/useAdaptiveQuality";
import Book from "./Book";
import { Stitch, leather } from "./Binding";
import { grain } from "./materials";
import Objects from "./Objects";

export type DeskProps = {
  active: boolean;
  entered: boolean;
  reduced: boolean;
  index: number;
  lit: boolean;
  toggle: () => void;
  onAction: (i: number) => void;
  onSelect: (i: number) => void;
  onPage: (i: number) => void;
  onLive: () => void;
  onFail: () => void;
};
class Guard extends Component<{ children: ReactNode; fail: () => void }> {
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

function WallPanels() {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const panels = ref.current!;
    for (let i = 0; i < 12; i++)
      panels.setMatrixAt(
        i,
        new Matrix4().makeTranslation(4 + i * 0.39, 3, -4.88),
      );
    panels.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, 12]}>
      <cylinderGeometry args={[0.25, 0.25, 13, 16]} />
      <meshStandardMaterial color="#375748" />
    </instancedMesh>
  );
}

function World(props: DeskProps & { dpr: number; ready: () => void }) {
  const logo = useTexture("/images/aastha-clinic-icon.png");
  const [hide, wood] = useMemo(() => [grain(), grain(true)], []);
  const small = useThree((s) => s.size.width < 1000);
  const invalidate = useThree((s) => s.invalidate);
  const cameraState = useRef({ x: 0, target: 0, d: 1.09 });
  useAdaptiveQuality(props.dpr, () => false);
  useEffect(
    () => () => {
      hide.dispose();
      wood.dispose();
    },
    [hide, wood],
  );
  const { onLive, active, reduced, entered, ready } = props;
  const gl = useThree((s) => s.gl),
    scene = useThree((s) => s.scene),
    camera = useThree((s) => s.camera);
  // Compile every shader off the main thread (KHR_parallel_shader_compile)
  // before the first frame, so the scene appears without a long freeze.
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
    invalidate();
    if (!active || reduced || small) return;
    const state = cameraState.current;
    function move(e: PointerEvent) {
      if (e.pointerType === "mouse") {
        state.target = (e.clientX / innerWidth - 0.5) * 0.28;
        invalidate();
      }
    }
    function reset() {
      state.target = 0;
      invalidate();
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerout", reset);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerout", reset);
    };
  }, [active, reduced, small, invalidate]);
  useFrame(({ camera }, dt) => {
    if (!active) return;
    const s = cameraState.current,
      target = entered ? 1 : 1.09;
    s.d = reduced ? 1 : MathUtils.damp(s.d, target, 2.5, dt);
    s.x =
      small || reduced
        ? 0
        : MathUtils.damp(s.x, s.target, 5, dt);
    const focusZ = small ? -0.1 : -0.86;
    camera.position.set(s.x, 10.65 * s.d, 9.63 * s.d + focusZ);
    camera.lookAt(0, 0.33, focusZ);
    if (
      !reduced &&
      (Math.abs(target - s.d) > 0.0004 ||
        (!small && Math.abs(s.x - s.target) > 0.001))
    )
      invalidate();
  });
  return (
    <>
      <color attach="background" args={["#f2e8d7"]} />
      <Environment frames={1} resolution={64}>
        <color attach="background" args={["#676251"]} />
        <Lightformer
          color="#fff2df"
          position={[-5, 2, 0]}
          rotation-y={Math.PI / 2}
          scale={[5, 6, 1]}
          intensity={3}
        />
        <Lightformer
          position={[1, 5, 0]}
          rotation-x={Math.PI / 2}
          scale={[2, 7, 1]}
          intensity={2}
        />
        <Lightformer
          color="#e3efff"
          position={[0, 1, 5]}
          rotation-y={Math.PI}
          scale={[8, 2, 1]}
          intensity={2}
        />
      </Environment>
      <hemisphereLight intensity={1.16} groundColor="#c1a280" />
      <directionalLight
        position={[-5, 9, -4]}
        intensity={2.25}
        color="#fff1dc"
        castShadow
        shadow-mapSize={[small ? 512 : 1024, small ? 512 : 1024]}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-normalBias={0.009}
        shadow-radius={4}
      />
      <directionalLight position={[4, 3, 4]} intensity={0.55} />
      <mesh position={[0, 3, -5]} receiveShadow>
        <planeGeometry args={[28, 15]} />
        <meshStandardMaterial color="#f7ecd9" />
      </mesh>
      {!small && <WallPanels />}
      <RoundedBox
        position={[0, -0.2, -0.2]}
        args={[20, 0.4, 7.32]}
        radius={0.075}
        smoothness={2}
        receiveShadow
      >
        <meshStandardMaterial
          color="#e6b083"
          map={wood}
          roughness={0.82}
          roughnessMap={wood}
          bumpMap={wood}
          bumpScale={0.024}
        />
      </RoundedBox>
      <RoundedBox
        args={[8.8, 0.055, 6.28]}
        radius={0.027}
        smoothness={2}
        receiveShadow
        castShadow
      >
        <meshStandardMaterial
          {...leather}
          color="#293f31"
          bumpMap={hide}
          bumpScale={0.041}
          roughnessMap={hide}
        />
      </RoundedBox>
      <Stitch w={8.8} d={6.28} y={0.03} />
      <group position-y={-0.026}>
        <Book {...props} grain={hide} logo={logo} small={small} />
      </group>
      {!small && <Objects logo={logo} lit={props.lit} toggle={props.toggle} />}
    </>
  );
}

export default function DeskScene(props: DeskProps) {
  const [supported] = useState(() => {
    const probe = document.createElement("canvas").getContext("webgl2");
    probe?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!probe;
  });
  const [dpr] = useState(() =>
    Math.max(
      1,
      Math.min(devicePixelRatio * 1.25, innerWidth < 800 ? 1.25 : 1.5),
    ),
  );
  const [compiled, setCompiled] = useState(false);
  const ready = useCallback(() => setCompiled(true), []);
  return supported ? (
    <Guard fail={props.onFail}>
      <Canvas
        frameloop={props.active && compiled ? "demand" : "never"}
        camera={{ position: [0, 10, 9], fov: 31, near: 0.2, far: 42 }}
        shadows={{ enabled: true, type: PCFShadowMap }}
        gl={{ antialias: true }}
        dpr={dpr}
        onCreated={({ gl }) =>
          gl.domElement.addEventListener("webglcontextlost", props.onFail, {
            once: true,
          })
        }
      >
        <Suspense fallback={null}>
          <World {...props} dpr={dpr} ready={ready} />
        </Suspense>
      </Canvas>
    </Guard>
  ) : null;
}
