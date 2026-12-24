import {
  memo,
  useMemo,
  useRef,
  useState,
  useEffect,
  useLayoutEffect,
} from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Group, MathUtils, Vector2, DataTexture, RepeatWrapping } from "three";
import { gsap } from "@/lib/gsap";
import {
  Dial,
  Hands,
  Markers,
  Engraving,
  Trim,
  SessionRings,
  brass,
} from "./ClockFace";
import Movement from "./Movement";
import type { ClockProps } from "./ClockScene";

function brushing() {
  const data = new Uint8Array(16 * 256 * 4);
  for (let i = 0; i < data.length; i += 4) {
    const v =
      198 + 30 * Math.sin(Math.floor(i / 64) * 11.51) + 9 * Math.sin(i * 0.78);
    data[i] = data[i + 1] = data[i + 2] = v;
    data[i + 3] = 255;
  }
  const map = new DataTexture(data, 16, 256);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(8, 1);
  map.needsUpdate = true;
  return map;
}

const Housing = memo(function Housing({ bezel = false }: { bezel?: boolean }) {
  const grain = useMemo(() => brushing(), []);
  useEffect(() => () => grain.dispose(), [grain]);
  const section = useMemo(
    () =>
      (bezel
        ? [
            [2.06, -0.07],
            [2.07, -0.015],
            [2.1, 0.022],
            [2.14, 0.043],
            [2.21, 0.043],
            [2.25, 0.007],
            [2.28, -0.04],
            [2.28, -0.09],
            [2.06, -0.09],
            [2.06, -0.07],
          ]
        : [
            [0, -0.53],
            [2.08, -0.53],
            [2.2, -0.49],
            [2.29, -0.4],
            [2.32, -0.32],
            [2.32, 0.23],
            [2.305, 0.298],
            [2.27, 0.35],
            [2.133, 0.35],
            [2.123, 0.3],
            [2.123, -0.35],
            [0, -0.35],
          ]
      ).map(([x, z]) => new Vector2(x, z)),
    [bezel],
  );
  return (
    <>
      <mesh rotation-x={Math.PI / 2} castShadow>
        <latheGeometry args={[section, 144]} />
        <meshStandardMaterial
          {...brass}
          roughnessMap={grain}
          roughness={bezel ? 0.255 : 0.38}
          side={2}
        />
      </mesh>
      {bezel ? (
        <>
          <Trim radius={2.098} z={0.022} wire={0.018} />
          <Trim radius={2.232} z={0.027} wire={0.01} />
        </>
      ) : (
        <>
          <Trim radius={2.315} z={-0.235} wire={0.023} />
          <Trim radius={2.315} z={0.144} wire={0.02} />
          <mesh rotation-x={Math.PI / 2} position-z={-0.049}>
            <cylinderGeometry args={[2.323, 2.323, 0.305, 128, 1, true]} />
            <meshStandardMaterial
              metalness={0.67}
              color="#194035"
              roughness={0.36}
            />
          </mesh>
        </>
      )}
    </>
  );
});

function Glass({ small }: { small: boolean }) {
  return (
    <mesh scale={[1, 1, 0.024]}>
      <sphereGeometry
        args={[2.09, small ? 48 : 88, 24, 0, Math.PI * 2, 0, Math.PI]}
      />
      {small ? (
        <meshStandardMaterial
          transparent
          opacity={0.028}
          depthWrite={false}
          roughness={0.12}
        />
      ) : (
        <meshPhysicalMaterial
          transparent
          opacity={0.039}
          depthWrite={false}
          roughness={0.09}
          metalness={0.36}
          clearcoat={0.52}
        />
      )}
    </mesh>
  );
}

// Local z runs from the back of the case toward the crystal. Each additional
// gap is nonnegative so no two layers can swap order during a reversal.
const offsets = [0, -0.218, 0, 0, 0.112, 0.412, 0.432];
const gaps = [0, 1.19, 1.12, 0.54, 0.61, 0.7, 0.58];

export default function Timepiece({
  active,
  entered,
  exploded,
  reduced,
  sessions,
  date,
  small,
}: ClockProps & { small: boolean }) {
  const root = useRef<Group>(null);
  const pose = useRef({
    view: 1,
    x: 0,
    y: 0,
    tx: 0,
    ty: 0,
    spacing: [...gaps],
  });
  const invalidate = useThree((s) => s.invalidate);
  const canvas = useThree((s) => s.gl.domElement);
  const [revealed, reveal] = useState(false);
  const animating = useRef(false);
  useLayoutEffect(() => {
    const s = pose.current;
    const open = exploded || (!entered && !reduced);
    if (!active || reduced || !entered) {
      s.spacing = gaps.map((v) => (open ? v : 0));
      s.view = open ? 1 : 0;

      invalidate();
      return;
    }
    animating.current = true;
    const timeline = gsap.timeline({
      onUpdate: () => invalidate(),
      onComplete: () => {
        animating.current = false;
        invalidate();
      },
      defaults: { duration: 0.92, ease: "power3.inOut" },
    });
    timeline.to(s, { view: open ? 1 : 0, duration: 1.38 }, 0);
    for (let i = 1; i < gaps.length; i++) {
      timeline.to(
        s.spacing,
        { [i]: open ? gaps[i] : 0 },
        (open ? 6 - i : i - 1) * 0.092,
      );
    }
    timeline.call(() => reveal(true), [], open ? 0 : 1.05);
    return () => {
      timeline.kill();
      animating.current = false;
    };
  }, [active, entered, exploded, reduced, invalidate]);
  useEffect(() => {
    const s = pose.current;
    if (!active || reduced || small || !matchMedia("(pointer:fine)").matches)
      return;
    function move(e: PointerEvent) {
      if (e.pointerType !== "mouse") return;
      const rect = canvas.getBoundingClientRect();
      s.tx = (2 * (e.clientX - rect.left)) / rect.width - 1;
      s.ty = (2 * (e.clientY - rect.top)) / rect.height - 1;
      invalidate();
    }
    function reset() {
      s.tx = s.ty = 0;
      invalidate();
    }
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerleave", reset);
    return () => {
      reset();
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", reset);
    };
  }, [active, canvas, reduced, small, invalidate]);
  useFrame(({ camera, size, gl }, dt) => {
    if (!active) return;
    const g = root.current!,
      s = pose.current;
    s.x = reduced ? 0 : MathUtils.damp(s.x, s.tx, 5, dt);
    s.y = reduced ? 0 : MathUtils.damp(s.y, s.ty, 5, dt);
    g.rotation.set(
      0.024 + s.y * 0.045,
      0.285 + s.view * 0.815 + s.x * 0.088,
      0,
    );
    let z = -s.spacing.reduce((a, b) => a + b, 0) * 0.54;
    for (let i = 0; i < offsets.length; i++) {
      z += s.spacing[i];
      g.children[i].position.z = offsets[i] + z;
    }
    camera.position.set(
      s.x * 0.15,
      1.25 + 0.92 * s.view + s.y * 0.12,
      (11.5 + 2.8 * s.view) * Math.max(1, size.height / size.width),
    );
    camera.lookAt(0, -0.34, 0);
    // While the clock moves, keep its shadow live and render every frame;
    // once settled, the idle cadence in ClockScene takes over.
    const settling =
      Math.abs(s.x - s.tx) > 0.001 || Math.abs(s.y - s.ty) > 0.001;
    if (settling || animating.current) {
      gl.shadowMap.needsUpdate = true;
      invalidate();
    }
  });
  return (
    <group ref={root}>
      <group>
        <Housing />
      </group>
      <group>
        <Movement active={active} />
      </group>
      <group>
        <Dial small={small} />
        {(revealed || reduced) && (
          <group>
            <Engraving />
            <SessionRings
              key={date + "-" + entered}
              sessions={sessions}
              reduced={reduced || !active}
            />
          </group>
        )}
      </group>
      <group>
        <Markers />
      </group>
      <group>
        <Hands active={active} />
      </group>
      <group>
        <Glass small={small} />
      </group>
      <group>
        <Housing bezel />
      </group>
    </group>
  );
}
