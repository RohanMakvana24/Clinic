import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import {
  CanvasTexture,
  SRGBColorSpace,
  Shape,
  Path,
  InstancedMesh,
  Object3D,
  Mesh,
  Group,
  ExtrudeGeometry,
  ShapeGeometry,
  RingGeometry,
  Texture,
} from "three";
import {
  turn,
  angles,
  rajkotTime,
  arc,
  type Session,
} from "@/lib/clinic-schedule";
import { gsap } from "@/lib/gsap";

export const brass = { color: "#d5a45e", metalness: 0.94, roughness: 0.245 };
const pale = { color: "#f5ce8e", metalness: 0.85, roughness: 0.255 };
export function Trim({
  radius,
  z,
  wire = 0.012,
}: {
  radius: number;
  z: number;
  wire?: number;
}) {
  return (
    <mesh position-z={z}>
      <torusGeometry args={[radius, wire, 8, 128]} />
      <meshStandardMaterial {...brass} />
    </mesh>
  );
}

function sunburst(small: boolean) {
  const canvas = document.createElement("canvas");
  const n = small ? 512 : 1024;
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext("2d")!,
    pixels = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (x + y * n) * 4,
        dx = x - n / 2,
        dy = y - n / 2;
      const a = Math.atan2(dy, dx),
        r = Math.hypot(dx, dy) / n;
      const grain =
        Math.sin(367 * a) * 0.023 +
        Math.sin(553 * a) * 0.025 +
        Math.sin(r * 1123) * 0.02;
      const light =
        0.78 +
        0.24 * Math.sin(2 * a + 0.63) +
        0.125 * Math.cos(4 * a - 1.6) +
        grain -
        0.43 * r;
      pixels.data[i] = 6 + light * 6;
      pixels.data[i + 1] = 24 + light * 76;
      pixels.data[i + 2] = 22 + light * 59;
      pixels.data[i + 3] = 255;
    }
  ctx.putImageData(pixels, 0, 0);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.repeat.set(1 / 4.24, 1 / 4.24);
  tex.offset.set(0.5, 0.5);
  return tex;
}
function engraving(icon: Texture) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 408;
  const c = canvas.getContext("2d")!;
  c.drawImage(icon.image as HTMLImageElement, 235, 0, 298, 293);
  c.globalCompositeOperation = "source-in";
  c.fillStyle = "#ffe9b8";
  c.fillRect(0, 0, 768, 408);
  c.globalCompositeOperation = "source-over";
  c.textAlign = "center";
  c.font = "bold 60px Georgia, serif";
  c.letterSpacing = "6px";
  c.fillText("AASTHA CLINIC", 384, 384);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  return t;
}
export function Engraving() {
  const logo = useTexture("/images/aastha-clinic-icon.png");
  const map = useMemo(() => engraving(logo), [logo]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh position={[0, 0.9, 0.014]}>
      <planeGeometry args={[1.24, 0.66]} />
      <meshStandardMaterial
        map={map}
        transparent
        metalness={0.39}
        roughness={0.42}
        depthWrite={false}
      />
    </mesh>
  );
}

export function Dial({ small }: { small: boolean }) {
  const [face, map] = useMemo(() => {
    const shape = new Shape();
    shape.absarc(0, 0, 2.118, 0, turn, false);
    const opening = new Path();
    opening.absarc(0, -0.914, 0.452, 0, turn, true);
    shape.holes.push(opening);
    return [new ShapeGeometry(shape, small ? 48 : 88), sunburst(small)];
  }, [small]);
  useEffect(
    () => () => {
      face.dispose();
      map.dispose();
    },
    [face, map],
  );
  return (
    <>
      <mesh geometry={face} receiveShadow>
        <meshStandardMaterial map={map} roughness={0.43} metalness={0.39} />
      </mesh>
      <Trim radius={2.077} z={0.014} />
      <Trim radius={1.87} z={0.014} wire={0.007} />
      <group position-y={-0.914}>
        <mesh position-z={-0.058} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.45, 0.45, 0.116, 64, 1, true]} />
          <meshStandardMaterial {...brass} side={2} />
        </mesh>
        <Trim radius={0.457} z={0.008} wire={0.026} />
        <Trim radius={0.493} z={0.008} wire={0.006} />
      </group>
    </>
  );
}

function Marks({ hours }: { hours: boolean }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const node = new Object3D();
    let count = 0;
    for (let i = 0; i < 60; i++) {
      if ((i % 5 === 0) !== hours) continue;
      const a = (turn * i) / 60,
        r = hours ? 1.972 : 2.016;
      for (const offset of i === 0 ? [-0.046, 0.046] : [0]) {
        node.position.set(Math.sin(a) * r + offset, Math.cos(a) * r, 0.035);
        node.rotation.z = -a;
        node.scale.x = i === 0 ? 0.72 : 1;
        node.updateMatrix();
        ref.current!.setMatrixAt(count++, node.matrix);
      }
    }
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [hours]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, hours ? 13 : 48]}>
      <boxGeometry
        args={hours ? [0.081, 0.168, 0.056] : [0.014, 0.073, 0.022]}
      />
      <meshStandardMaterial {...pale} />
    </instancedMesh>
  );
}
export function Markers() {
  return (
    <>
      <Marks hours />
      <Marks hours={false} />
    </>
  );
}

function SessionRing({ slot, reduced }: { slot: Session; reduced: boolean }) {
  const { start, length } = arc(slot);
  const am = slot.name === "Morning",
    r = am ? 1.778 : 1.613;
  const ring = useRef<Mesh<RingGeometry>>(null);
  const label = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = am ? "#afffd8" : "#ffe2ae";
    ctx.font = "bold 101px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(am ? "AM" : "PM", 128, 103);
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, [am]);
  useEffect(() => () => label.dispose(), [label]);
  useLayoutEffect(() => {
    const g = ring.current!.geometry,
      n = g.index!.count;
    if (reduced) {
      g.setDrawRange(0, n);
      return;
    }
    const progress = { v: 0 };
    g.setDrawRange(n, 0);
    const tween = gsap.to(progress, {
      v: 1,
      duration: 0.84,
      ease: "power2.inOut",
      onUpdate: () => {
        const count = 6 * Math.floor((n * progress.v) / 6);
        g.setDrawRange(n - count, count);
      },
    });
    return () => {
      tween.kill();
    };
  }, [slot, reduced]);
  const theta = Math.PI / 2 - start - length;
  return (
    <group position-z={0.021}>
      <mesh ref={ring}>
        <ringGeometry args={[r - 0.038, r + 0.038, 96, 1, theta, length]} />
        <meshStandardMaterial
          color={am ? "#50db9e" : "#ecc17d"}
          metalness={0.43}
          roughness={0.39}
        />
      </mesh>
      {[r - 0.046, r + 0.046].map((rad) => (
        <mesh key={rad} rotation-z={theta}>
          <torusGeometry args={[rad, 0.007, 6, 88, length]} />
          <meshStandardMaterial {...pale} />
        </mesh>
      ))}
      {[start, start + length].map((a) => (
        <mesh key={a} position={[Math.sin(a) * r, Math.cos(a) * r, 0]}>
          <sphereGeometry args={[0.048, 16, 8]} />
          <meshStandardMaterial {...pale} />
        </mesh>
      ))}
      <mesh position={am ? [-1.12, 0.91, 0.012] : [-0.88, -1.12, 0.012]}>
        <planeGeometry args={[0.29, 0.145]} />
        <meshBasicMaterial map={label} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}
export function SessionRings({
  sessions,
  reduced,
}: {
  sessions: readonly Session[];
  reduced: boolean;
}) {
  return (
    <>
      {sessions.map((s) => (
        <SessionRing key={s.name} slot={s} reduced={reduced} />
      ))}
    </>
  );
}

function Pointer({ length, width }: { length: number; width: number }) {
  const geometry = useMemo(() => {
    const s = new Shape();
    s.moveTo(0, -0.26);
    s.lineTo(width, 0.18);
    s.lineTo(width * 0.72, length * 0.82);
    s.lineTo(0, length);
    s.lineTo(-width * 0.72, length * 0.82);
    s.lineTo(-width, 0.18);
    s.closePath();
    return new ExtrudeGeometry(s, {
      depth: 0.023,
      bevelThickness: 0.009,
      bevelSize: 0.009,
      bevelSegments: 2,
    });
  }, [width, length]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <>
      <mesh geometry={geometry} castShadow>
        <meshStandardMaterial {...pale} />
      </mesh>
      <mesh position={[0, length * 0.5, 0.034]}>
        <boxGeometry args={[width * 0.54, length * 0.6, 0.005]} />
        <meshBasicMaterial color="#fff6da" />
      </mesh>
    </>
  );
}
export function Hands({ active }: { active: boolean }) {
  const hour = useRef<Group>(null),
    minute = useRef<Group>(null),
    second = useRef<Group>(null);
  const cache = useRef({ key: -1, minute: 0 });
  useFrame(() => {
    if (!active) return;
    const stamp = Date.now(),
      key = Math.floor(stamp / 60000);
    if (cache.current.key !== key)
      cache.current = { key, minute: rajkotTime(stamp).minute };
    const a = angles(cache.current.minute, stamp);
    hour.current!.rotation.z = -a.hour;
    minute.current!.rotation.z = -a.minute;
    second.current!.rotation.z = -a.second;
  });
  return (
    <>
      <group ref={hour}>
        <Pointer length={1.085} width={0.078} />
      </group>
      <group ref={minute} position-z={0.061}>
        <Pointer length={1.58} width={0.047} />
      </group>
      <group ref={second} position-z={0.13}>
        <mesh position-y={0.733}>
          <boxGeometry args={[0.018, 2.23, 0.015]} />
          <meshBasicMaterial color="#fff5d8" />
        </mesh>
        <mesh position-y={-0.34}>
          <torusGeometry args={[0.068, 0.014, 8, 24]} />
          <meshStandardMaterial {...pale} />
        </mesh>
      </group>
      <mesh position-z={0.086} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.111, 0.116, 0.205, 48]} />
        <meshStandardMaterial {...brass} />
      </mesh>
      <mesh position-z={0.194}>
        <sphereGeometry args={[0.059, 24, 12]} />
        <meshStandardMaterial
          color="#0a4939"
          metalness={0.5}
          roughness={0.17}
        />
      </mesh>
    </>
  );
}
