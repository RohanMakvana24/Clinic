import { memo, useMemo, useState, useEffect } from "react";
import { RoundedBox } from "@react-three/drei";
import { CanvasTexture, Texture, Vector2, SRGBColorSpace } from "three";
import Stethoscope from "../three/Stethoscope";
import { Wire, brass } from "./Binding";

const glaze = { color: "#0b3629", roughness: 0.24, metalness: 0.1 };
function Vessel({
  shape,
  finish = brass,
}: {
  shape: number[][];
  finish?: typeof brass;
}) {
  return (
    <mesh castShadow receiveShadow>
      <latheGeometry args={[shape.map(([r, y]) => new Vector2(r, y)), 48]} />
      <meshStandardMaterial {...finish} side={2} />
    </mesh>
  );
}
function Coffee({ logo }: { logo: Texture }) {
  return (
    <group position={[5.15, 0, 0.25]}>
      <Vessel
        finish={glaze}
        shape={[
          [0, 0],
          [0.45, 0],
          [0.52, 0.05],
          [0.585, 0.27],
          [0.62, 1.26],
          [0.6, 1.29],
          [0.56, 1.26],
          [0.54, 0.14],
          [0, 0.14],
        ]}
      />
      <mesh position-y={1.28} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.595, 0.015, 8, 48]} />
        <meshStandardMaterial {...brass} />
      </mesh>
      <mesh position-y={1.14}>
        <cylinderGeometry args={[0.565, 0.56, 0.01, 48]} />
        <meshStandardMaterial color="#22140d" roughness={0.18} />
      </mesh>
      <Wire
        r={0.069}
        color="#0c402c"
        points={[
          [0.56, 1, 0],
          [0.95, 1.03, 0],
          [1.06, 0.72, 0],
          [0.9, 0.37, 0],
          [0.55, 0.28, 0],
        ]}
      />
      <mesh position-y={0.67} rotation-y={-0.82}>
        <cylinderGeometry args={[0.619, 0.606, 0.53, 28, 1, true, 0, 0.86]} />
        <meshBasicMaterial map={logo} transparent color="#f6e5b8" />
      </mesh>
    </group>
  );
}
function Lamp({ lit, toggle }: { lit: boolean; toggle: () => void }) {
  return (
    <group position={[5.86, 0, -2.48]} onClick={toggle}>
      <Vessel
        shape={[
          [0, 0],
          [0.8, 0],
          [0.84, 0.06],
          [0.79, 0.15],
          [0.31, 0.2],
          [0.16, 0.27],
          [0, 0.27],
        ]}
      />
      <Wire
        r={0.064}
        points={[
          [0, 0.2, 0],
          [0.4, 2.48, 0],
          [0.51, 3.17, 0],
        ]}
      />
      <Wire
        r={0.074}
        points={[
          [0.51, 3.17, 0],
          [-0.38, 3.64, 0.35],
          [-1.26, 4.1, 0.72],
        ]}
      />
      <group position={[-1.25, 4, 0.72]} rotation={[-0.94, 0, -0.32]}>
        <Vessel
          shape={[
            [0.9, -0.87],
            [0.91, -0.84],
            [0.87, -0.61],
            [0.72, -0.33],
            [0.5, -0.105],
            [0.22, 0.026],
            [0.17, 0.07],
            [0.17, 0.27],
            [0, 0.28],
          ]}
        />
        <mesh position-y={-0.846} rotation-x={Math.PI / 2}>
          <circleGeometry args={[0.884, 48]} />
          <meshBasicMaterial color={lit ? "#ffe5a8" : "#d6bc91"} side={2} />
        </mesh>
        <mesh position-y={-0.8}>
          <sphereGeometry args={[0.24, 20, 12]} />
          <meshBasicMaterial color={lit ? "#fffef2" : "#ede2d3"} />
        </mesh>
        <pointLight
          position={[0, -1.25, 0]}
          color="#ffbe72"
          intensity={lit ? 10 : 0}
          distance={6}
        />
      </group>
    </group>
  );
}
function Pen() {
  const [hot, set] = useState(false);
  return (
    <group
      position={[2.45, 0.145, 2.74]}
      rotation={[0, 0.057, -Math.PI / 2]}
      onPointerOver={() => set(true)}
      onPointerOut={() => set(false)}
    >
      <group rotation-x={-0.035}>
        <Vessel
          shape={[
            [0, -1.37],
            [0.024, -1.34],
            [0.069, -1.09],
            [0.086, -1.06],
            [0.091, 0.12],
            [0.108, 0.15],
            [0.107, 1.14],
            [0.078, 1.22],
            [0, 1.22],
          ]}
        />
        <Vessel
          finish={{ ...glaze, roughness: hot ? 0.1 : 0.29 }}
          shape={[
            [0.071, -1.1],
            [0.09, -1.03],
            [0.094, 0.08],
            [0.095, 0.11],
            [0.111, 0.19],
            [0.113, 1.11],
            [0.101, 1.15],
          ]}
        />
        <Wire
          r={0.02}
          points={[
            [0.1, 0.42, 0.04],
            [0.14, 0.44, 0.05],
            [0.15, 1.02, 0.05],
            [0.09, 1.11, 0.05],
          ]}
        />
      </group>
    </group>
  );
}
function Stack() {
  const titles = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const c = canvas.getContext("2d")!;
    c.font = "bold 33px Georgia";
    c.fillStyle = "#f0d390";
    c.textAlign = "center";
    ["HOMEOPATHY", "HOLISTIC CARE", "WELLNESS"].forEach((s, i) =>
      c.fillText(s, 256, 55 + i * 84),
    );
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => titles.dispose(), [titles]);
  return (
    <group position={[-5.12, 0, -2.07]} rotation-y={0.1}>
      {[0, 1, 2].map((i) => (
        <group key={i} position-y={0.2 + i * 0.4}>
          <RoundedBox
            args={[2.12, 0.33, 1.46]}
            radius={0.035}
            smoothness={1}
            castShadow
          >
            <meshStandardMaterial color="#e2c89d" />
          </RoundedBox>
          {[-1, 1].map((k) => (
            <RoundedBox
              key={k}
              args={[2.2, 0.052, 1.53]}
              radius={0.023}
              smoothness={1}
              position-y={k * 0.172}
            >
              <meshStandardMaterial color={i === 1 ? "#815632" : "#192f22"} />
            </RoundedBox>
          ))}
          <RoundedBox
            args={[2.2, 0.39, 0.17]}
            radius={0.08}
            smoothness={2}
            position-z={0.717}
            castShadow
          >
            <meshStandardMaterial color={i === 1 ? "#815632" : "#192f22"} />
          </RoundedBox>
        </group>
      ))}
      <mesh position={[0, 0.6, 0.805]}>
        <planeGeometry args={[2, 1.18]} />
        <meshBasicMaterial transparent map={titles} />
      </mesh>
    </group>
  );
}
function Hourglass() {
  return (
    <group position={[-5.63, 0, -0.54]}>
      {[0, 1.52].map((y) => (
        <group position-y={y} key={y}>
          <Vessel
            shape={[
              [0, 0],
              [0.48, 0],
              [0.49, 0.09],
              [0.46, 0.13],
              [0, 0.13],
            ]}
          />
        </group>
      ))}
      {[-1, 1].map((s) => (
        <group key={s} position-x={s * 0.404}>
          <Vessel
            shape={[
              [0.027, 0.1],
              [0.027, 1.55],
            ]}
          />
        </group>
      ))}
      <mesh>
        <latheGeometry
          args={[
            [
              [0.31, 0.13],
              [0.34, 0.26],
              [0.315, 0.42],
              [0.04, 0.8],
              [0.32, 1.22],
              [0.33, 1.4],
              [0.29, 1.52],
            ].map(([x, y]) => new Vector2(x, y)),
            36,
          ]}
        />
        <meshPhysicalMaterial
          transparent
          opacity={0.26}
          roughness={0.08}
          metalness={0.25}
          depthWrite={false}
          side={2}
        />
      </mesh>
      <Vessel
        finish={{ color: "#e4bf7d", roughness: 0.84, metalness: 0 }}
        shape={[
          [0.3, 0.14],
          [0.31, 0.34],
          [0.012, 0.51],
          [0.01, 0.86],
          [0.234, 1.11],
          [0, 1.11],
        ]}
      />
    </group>
  );
}
function Plant() {
  return (
    <group position={[-6.15, 0, -2.97]}>
      <Vessel
        finish={{ color: "#e4c9a3", metalness: 0, roughness: 0.7 }}
        shape={[
          [0.56, 0],
          [0.78, 1.51],
          [0.73, 1.57],
          [0.68, 1.51],
          [0.62, 1.23],
          [0, 1.23],
        ]}
      />
      {Array.from({ length: 17 }, (_, i) => {
        const x = Math.sin(i * 4) * 1.87,
          y = 1.96 + (i % 6) * 0.34,
          z = 0.65 * Math.cos(i * 5);
        return (
          <group key={i}>
            <Wire
              color="#535b21"
              r={0.025}
              points={[
                [0, 1.2, 0],
                [x * 0.34, y - 0.32, z * 0.6],
                [x, y, z],
              ]}
            />
            <mesh
              castShadow
              position={[x, y, z]}
              rotation={[0.69, i * 0.47, -x]}
              scale={[0.37, 0.67, 0.087]}
            >
              <sphereGeometry args={[1, 12, 8]} />
              <meshStandardMaterial
                color={["#506225", "#657f29", "#334817"][i % 3]}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
export default memo(function Objects({
  logo,
  lit,
  toggle,
}: {
  logo: Texture;
  lit: boolean;
  toggle: () => void;
}) {
  return (
    <>
      <Plant />
      <Stack />
      <Hourglass />
      <Coffee logo={logo} />
      <Lamp lit={lit} toggle={toggle} />
      <Pen />
      <group scale={0.27} position={[-4.95, 0.031, 1.75]} rotation-y={1.84}>
        <Stethoscope />
      </group>
    </>
  );
});
