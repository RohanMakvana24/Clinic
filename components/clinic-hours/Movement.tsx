import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { ExtrudeGeometry, Group, Path, Shape } from "three";
import { turn } from "@/lib/clinic-schedule";
import { brass } from "./ClockFace";

const pitch = 0.027;
const axle = -0.914;
function gearBlank(teeth: number) {
  const r = teeth * pitch;
  const s = new Shape();
  for (let i = 0; i < teeth; i++) {
    for (const [fraction, diff] of [
      [-0.5, -0.026],
      [-0.31, -0.026],
      [-0.165, 0.023],
      [0.165, 0.023],
      [0.31, -0.026],
    ]) {
      const a = (turn * (i + fraction)) / teeth;
      const x = Math.cos(a) * (r + diff),
        y = Math.sin(a) * (r + diff);
      if (!i && fraction === -0.5) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
  }
  s.closePath();
  for (let i = 0; i < 6; i++) {
    const a = (turn * i) / 6;
    const hole = new Path();
    hole.absarc(
      Math.cos(a) * 0.59 * r,
      Math.sin(a) * 0.59 * r,
      0.188 * r,
      0,
      turn,
      true,
    );
    s.holes.push(hole);
  }
  return new ExtrudeGeometry(s, {
    depth: 0.066,
    bevelSize: 0.003,
    bevelThickness: 0.005,
    bevelSegments: 1,
    curveSegments: 6,
  });
}
function Wheel({
  teeth,
  x,
  y,
  reverse = false,
  active,
}: {
  teeth: number;
  x: number;
  y: number;
  reverse?: boolean;
  active: boolean;
}) {
  const ref = useRef<Group>(null);
  const shape = useMemo(() => gearBlank(teeth), [teeth]);
  useEffect(() => () => shape.dispose(), [shape]);
  useFrame(() => {
    if (!active) return;
    // A common tooth rate with half a tooth of phase on the driven wheels.
    const elapsed = (Date.now() % 3600000) / 1000;
    // The upper wheel meets its driver on the vertical axis.
    const phase = teeth === 18 ? 0.5 : 0;
    ref.current!.rotation.z =
      (turn * (reverse ? 0.5 - elapsed * 2 : elapsed * 2 + phase)) / teeth;
  });
  return (
    <group position={[x, y, 0]}>
      <group ref={ref}>
        <mesh geometry={shape}>
          <meshStandardMaterial
            {...brass}
            color={reverse ? "#c6ceca" : "#e9b763"}
          />
        </mesh>
        <mesh position-z={0.074}>
          <torusGeometry args={[teeth * pitch * 0.29, 0.012, 6, 32]} />
          <meshStandardMaterial {...brass} />
        </mesh>
      </group>
      <mesh position-z={0.04} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.068, 0.068, 0.143, 24]} />
        <meshStandardMaterial
          color="#b6c0bc"
          roughness={0.24}
          metalness={0.94}
        />
      </mesh>
      <mesh position-z={0.113}>
        <boxGeometry args={[0.093, 0.014, 0.005]} />
        <meshStandardMaterial color="#1f2624" />
      </mesh>
    </group>
  );
}
export default function Movement({ active }: { active: boolean }) {
  return (
    <>
      <mesh position-z={-0.051} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[1.96, 1.96, 0.075, 80]} />
        <meshStandardMaterial
          color="#222e2b"
          metalness={0.7}
          roughness={0.38}
        />
      </mesh>
      <Wheel teeth={12} x={-0.19} y={axle} active={active} />
      <Wheel
        teeth={8}
        x={-0.19 + 20 * pitch}
        y={axle}
        reverse
        active={active}
      />
      <Wheel
        teeth={20}
        x={-0.19 - 32 * pitch}
        y={axle}
        reverse
        active={active}
      />
      <Wheel
        teeth={24}
        x={-0.19}
        y={axle + 36 * pitch}
        reverse
        active={active}
      />
      <Wheel
        teeth={16}
        x={-0.19 + 40 * pitch}
        y={axle + 36 * pitch}
        active={active}
      />
      <Wheel teeth={18} x={-0.19} y={axle + 78 * pitch} active={active} />
    </>
  );
}
