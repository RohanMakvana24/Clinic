import { memo, useMemo, useEffect } from "react";
import { RoundedBox, Line } from "@react-three/drei";
import { Texture, Vector3, CatmullRomCurve3 } from "three";
import { sheet } from "./paper";

export const brass = { color: "#d4a563", roughness: 0.26, metalness: 0.87 };
export const leather = { color: "#104436", roughness: 0.64, metalness: 0.03 };
export function Stitch({ w, d, y }: { w: number; d: number; y: number }) {
  const x = w / 2 - 0.065,
    z = d / 2 - 0.065;
  return (
    <Line
      points={[
        [-x, y, -z],
        [x, y, -z],
        [x, y, z],
        [-x, y, z],
        [-x, y, -z],
      ]}
      color="#ab9769"
      dashed
      dashSize={0.036}
      gapSize={0.026}
      lineWidth={0.8}
    />
  );
}
export function Wire({
  points,
  r = 0.018,
  color,
}: {
  points: number[][];
  r?: number;
  color?: string;
}) {
  const curve = new CatmullRomCurve3(
    points.map(([x, y, z]) => new Vector3(x, y, z)),
  );
  return (
    <mesh castShadow>
      <tubeGeometry args={[curve, 40, r, 10, false]} />
      <meshStandardMaterial
        {...brass}
        {...(color ? { color, metalness: 0.25 } : {})}
      />
    </mesh>
  );
}

export const Binding = memo(function Binding({
  front,
  grain,
  logo,
}: {
  front: boolean;
  grain: Texture;
  logo: Texture;
}) {
  const edges = useMemo(() => sheet(), []);
  useEffect(() => () => edges.dispose(), [edges]);
  return (
    <group scale-x={front ? -1 : 1}>
      <group position={[1.96, 0.113, 0]}>
        <RoundedBox
          args={[3.94, 0.115, 4.94]}
          radius={0.052}
          smoothness={2}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            {...leather}
            bumpMap={grain}
            bumpScale={0.045}
            roughnessMap={grain}
          />
        </RoundedBox>
        <Stitch w={3.94} d={4.94} y={0.172} />
        {front && (
          <group rotation-z={Math.PI}>
            <Stitch w={3.94} d={4.94} y={0.172 - 0.113} />
            <mesh position-y={0.059} rotation-x={-Math.PI / 2}>
              <planeGeometry args={[1.4, 1.38]} />
              <meshStandardMaterial
                map={logo}
                bumpMap={logo}
                bumpScale={-0.1}
                color="#95c1a5"
                metalness={0.55}
                transparent
              />
            </mesh>
          </group>
        )}
      </group>
      <RoundedBox
        position={[1.92, 0.184, 0]}
        args={[3.83, 0.026, 4.78]}
        radius={0.012}
        smoothness={1}
      >
        <meshStandardMaterial color="#ccb78b" />
      </RoundedBox>
      <RoundedBox
        position={[1.899, 0.254, 0]}
        args={[3.79, 0.13, 4.68]}
        radius={0.06}
        smoothness={2}
        castShadow
      >
        <meshStandardMaterial color="#e0caa6" />
      </RoundedBox>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh
          key={i}
          geometry={edges}
          position-y={0.218 + i * 0.014}
          scale={[1.005 - i * 0.0006, 1, 1.01 - i * 0.001]}
        >
          <meshStandardMaterial
            side={2}
            color={i % 2 ? "#efdcbd" : "#cfb993"}
          />
        </mesh>
      ))}
    </group>
  );
});

export function Spine() {
  return (
    <>
      <mesh position-y={0.19} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.14, 0.14, 4.91, 32]} />
        <meshStandardMaterial {...leather} />
      </mesh>
      <Wire
        r={0.016}
        color="#065738"
        points={[
          [-0.32, 0.32, 2.23],
          [-0.32, 0.315, 2.38],
          [-0.32, 0.14, 2.46],
          [-0.32, 0.095, 2.49],
        ]}
      />
      <mesh position={[-0.32, 0.076, 2.82]} rotation-x={-1.51}>
        <planeGeometry args={[0.225, 0.71]} />
        <meshStandardMaterial color="#08613b" side={2} />
      </mesh>
    </>
  );
}

export function Clip() {
  return (
    <group position-y={-0.068}>
      {" "}
      <Wire
        r={0.022}
        points={[
          [-2.99, 0.445, -2.53],
          [-2.99, 0.476, -1.96],
          [-2.95, 0.481, -1.9],
          [-2.85, 0.481, -1.92],
          [-2.84, 0.475, -2.43],
          [-2.89, 0.461, -2.5],
          [-2.94, 0.458, -2.47],
          [-2.94, 0.46, -2.15],
        ]}
      />
    </group>
  );
}
