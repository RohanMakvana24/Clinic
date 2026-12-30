"use client";
import { useEffect, useMemo, useLayoutEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { RoundedBox, OrbitControls, ContactShadows } from "@react-three/drei";

import { CanvasTexture, SRGBColorSpace } from "three";

type Point = [number, number, number];
function Block({
  at,
  size,
  color,
  r = 0.06,
}: {
  at: Point;
  size: Point;
  color: string;
  r?: number;
}) {
  return (
    <RoundedBox position={at} args={size} radius={r} smoothness={2}>
      <meshStandardMaterial color={color} />
    </RoundedBox>
  );
}
function Oval({ at, size, color }: { at: Point; size: Point; color: string }) {
  return (
    <mesh position={at} scale={size}>
      <sphereGeometry args={[1, 16, 12]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}
const coats = [
  "#246959",
  "#bd7156",
  "#4d7699",
  "#8e663c",
  "#77658d",
  "#487d78",
];
const skin = ["#bb845e", "#d3a078", "#966247", "#c59170", "#a87153", "#d8ab8a"];

function TokenLabel({
  number,
  next,
  selected,
}: {
  number: number;
  next: boolean;
  selected: boolean;
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 94;
    const ctx = canvas.getContext("2d")!;
    ctx.beginPath();
    ctx.roundRect(2, 2, 252, 90, 22);
    ctx.fillStyle = next || selected ? "#095941" : "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#aec8ba";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.font = "bold 44px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = next || selected ? "#ffffff" : "#20473c";
    ctx.fillText(
      (next ? "Next · " : "") + String(number).padStart(3, "0"),
      128,
      49,
    );
    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    return result;
  }, [number, next, selected]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <sprite
      position={[0, 2.41, -0.15]}
      scale={[next ? 1.34 : 0.92, next ? 0.49 : 0.34, 1]}
    >
      <spriteMaterial
        map={texture}
        transparent
        toneMapped={false}
        depthWrite={false}
      />
    </sprite>
  );
}

function Chair({
  index,
  number,
  selected,
  next,
  onSelect,
}: {
  index: number;
  number?: number;
  selected: boolean;
  next: boolean;
  onSelect: () => void;
}) {
  const shirt = coats[index % coats.length],
    tone = skin[index % skin.length];
  return (
    <group
      position={[(index - 1.5) * 1.68, 0, -0.08]}
      rotation={[0, -0.05, 0]}
      onClick={
        number === undefined
          ? undefined
          : (e) => {
              e.stopPropagation();
              onSelect();
            }
      }
    >
      <Block
        at={[0, 0.08, 0]}
        size={[1.4, 0.06, 1.57]}
        color={selected ? "#69b997" : "#dce8df"}
      />
      {[-0.48, 0.48].flatMap((x) =>
        [-0.44, 0.44].map((z) => (
          <Block
            key={x + ":" + z}
            at={[x, 0.35, z]}
            size={[0.08, 0.54, 0.08]}
            color="#485952"
            r={0.025}
          />
        )),
      )}
      <Block at={[0, 0.62, 0]} size={[1.12, 0.16, 1.04]} color="#155b50" />
      <Block at={[0, 1.03, -0.48]} size={[1.12, 0.8, 0.15]} color="#1e6d5e" />
      {number !== undefined && (
        <>
          <TokenLabel number={number} next={next} selected={selected} />
          <Block
            at={[0, 1.18, -0.12]}
            size={[0.61, 0.77, 0.4]}
            color={shirt}
            r={0.17}
          />
          <Oval at={[0, 1.82, -0.12]} size={[0.244, 0.29, 0.23]} color={tone} />
          <Oval
            at={[0, 1.96, -0.16]}
            size={[0.25, 0.158, 0.229]}
            color="#342b28"
          />
          {[-1, 1].map((side) => (
            <group key={side}>
              <Oval
                at={[side * 0.351, 1.22, -0.1]}
                size={[0.108, 0.25, 0.11]}
                color={shirt}
              />
              <Block
                at={[side * 0.34, 0.98, 0.105]}
                size={[0.145, 0.139, 0.42]}
                color={shirt}
              />
              <Oval
                at={[side * 0.34, 0.97, 0.322]}
                size={[0.082, 0.064, 0.095]}
                color={tone}
              />
              <Block
                at={[side * 0.165, 0.76, 0.247]}
                size={[0.266, 0.25, 0.66]}
                color="#344752"
                r={0.1}
              />
              <Block
                at={[side * 0.165, 0.47, 0.53]}
                size={[0.214, 0.53, 0.215]}
                color="#344752"
                r={0.08}
              />
              <Block
                at={[side * 0.165, 0.194, 0.615]}
                size={[0.238, 0.15, 0.385]}
                color="#293a3e"
                r={0.06}
              />
              <Oval
                at={[side * 0.079, 1.837, 0.092]}
                size={[0.02, 0.024, 0.017]}
                color="#332923"
              />
            </group>
          ))}
        </>
      )}
    </group>
  );
}
function Plant({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.25, 0.185, 0.46, 24]} />
        <meshStandardMaterial color="#cc886d" />
      </mesh>
      {Array.from({ length: 7 }, (_, i) => (
        <group key={i} rotation={[0, i * 2.4, 0]}>
          <mesh
            position={[0.137, 0.63 + i * 0.045, 0]}
            rotation={[0, 0, -0.55]}
            scale={[0.09, 0.35, 0.145]}
          >
            <sphereGeometry args={[1, 12, 8]} />
            <meshStandardMaterial color={i % 2 ? "#489267" : "#276b52"} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
function fitCamera(
  camera: { zoom: number; updateProjectionMatrix: () => void },
  width: number,
  height: number,
) {
  camera.zoom = Math.min(width / 11.3, height / 5.55);
  camera.updateProjectionMatrix();
}
function Fit() {
  const { size, camera, invalidate } = useThree();
  useLayoutEffect(() => {
    if ("zoom" in camera) {
      fitCamera(camera, size.width, size.height);
      invalidate();
    }
  }, [size, camera, invalidate]);
  return null;
}
export default function WaitingRoomScene({
  numbers,
  next,
  selected,
  pick,
}: {
  numbers: number[];
  next?: number;
  selected: number | undefined;
  pick: (number: number) => void;
}) {
  return (
    <Canvas
      frameloop="demand"
      orthographic
      camera={{ position: [4.1, 4.3, 12], zoom: 59, near: 0.1, far: 60 }}
      dpr={[1, 1.5]}
      fallback={
        <div className="waiting-fallback">
          Select a patient from the seat list below.
        </div>
      }
    >
      <Fit />
      <color attach="background" args={["#ecf3ee"]} />
      <hemisphereLight args={["#f9fff9", "#8c9a8f", 1.7]} />
      <directionalLight intensity={2.05} position={[2, 7, 5]} />
      <Block
        at={[0, -0.2, 0]}
        size={[9.45, 0.4, 3.6]}
        color="#7b9487"
        r={0.15}
      />
      <Block
        at={[0, -0.035, 0]}
        size={[9.35, 0.13, 3.49]}
        color="#efe2cd"
        r={0.1}
      />
      {Array.from({ length: 8 }, (_, i) => (
        <Block
          key={i}
          at={[i * 1.04 - 3.64, 0.033, 0]}
          size={[0.013, 0.006, 3.36]}
          color="#c6b9a6"
          r={0.003}
        />
      ))}
      <Block at={[0, 0.98, -1.66]} size={[9.31, 1.96, 0.15]} color="#e0e7db" />
      {Array.from({ length: 22 }, (_, i) => (
        <Block
          key={i}
          at={[-4.48 + i * 0.115, 0.98, -1.564]}
          size={[0.054, 1.89, 0.05]}
          color="#9eae9b"
          r={0.015}
        />
      ))}
      <Block
        at={[1.92, 1.16, -1.565]}
        size={[3.26, 1.13, 0.1]}
        color="#f7f2e9"
      />
      <Block
        at={[1.92, 1.16, -1.5]}
        size={[3.05, 0.94, 0.06]}
        color="#a7cbbf"
      />
      <Block
        at={[1.92, 1.16, -1.46]}
        size={[0.045, 0.97, 0.034]}
        color="#f3eee3"
      />
      <Block
        at={[1.92, 1.16, -1.46]}
        size={[3.08, 0.045, 0.034]}
        color="#f3eee3"
      />
      <Plant x={-3.94} z={0.58} />
      <Plant x={3.91} z={-0.66} />
      {Array.from({ length: 4 }, (_, index) => (
        <Chair
          key={index}
          index={index}
          next={index === 0 && next === numbers[index]}
          number={numbers[index]}
          selected={numbers[index] !== undefined && numbers[index] === selected}
          onSelect={() => pick(numbers[index])}
        />
      ))}
      <ContactShadows
        position={[0, 0.047, 0]}
        opacity={0.36}
        scale={10}
        blur={2.2}
        far={2.4}
        frames={1}
      />
      <OrbitControls
        target={[0, 0.8, 0]}
        makeDefault
        enablePan={false}
        enableZoom={false}
        enableDamping={false}
        minPolarAngle={0.46}
        maxPolarAngle={1.22}
        minAzimuthAngle={-0.7}
        maxAzimuthAngle={0.8}
      />
    </Canvas>
  );
}
