"use client";

import { forwardRef, useEffect, useMemo } from "react";
import {
  CanvasTexture,
  Color,
  DoubleSide,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Vector2,
  type Group,
} from "three";

/** Platform top sits at y = 0 (the soles); everything below is podium. */
export const PLATFORM_RADIUS = 0.72;
export const PLATFORM_HEIGHT = 0.124;

/** Two-tier podium, rounded edges, built as one lathe. */
function podiumGeometry() {
  const p: [number, number][] = [
    [0, 0],
    [0.7, 0],
    [0.714, 0.004],
    [0.72, 0.014],
    [0.72, 0.05],
    [0.714, 0.059],
    [0.7, 0.063],
    [0.64, 0.063],
    [0.631, 0.068],
    [0.627, 0.078],
    [0.627, 0.112],
    [0.622, 0.12],
    [0.61, 0.124],
    [0, 0.124],
  ];
  const g = new LatheGeometry(
    p.map(([r, y]) => new Vector2(r, y - PLATFORM_HEIGHT)),
    128,
  );
  g.computeVertexNormals();
  return g;
}

/** Soft radial shadow + sage pool on the floor around the podium. */
function floorTexture() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(30,56,46,0.30)");
  g.addColorStop(0.27, "rgba(30,56,46,0.24)");
  g.addColorStop(0.33, "rgba(30,56,46,0.09)");
  g.addColorStop(0.6, "rgba(30,56,46,0.025)");
  g.addColorStop(1, "rgba(30,56,46,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new CanvasTexture(c);
}

const TICKS = 96;

type Props = { small: boolean };

/**
 * Podium, emerald accent ring, slowly turning engraved tick ring, floor pool
 * and the concentric background rings. The group ref lets the director fade
 * and scale it in during the entrance.
 */
export const AnatomyPlatform = forwardRef<Group, Props>(function AnatomyPlatform(
  { small },
  ref,
) {
  const res = useMemo(() => {
    const podium = podiumGeometry();
    const stone = new MeshPhysicalMaterial({
      color: new Color("#f6f2ea"),
      roughness: 0.5,
      clearcoat: 0.35,
      clearcoatRoughness: 0.4,
      sheen: 0.3,
      sheenColor: new Color("#e6efe9"),
    });
    const accent = new MeshPhysicalMaterial({
      color: new Color("#046c4b"),
      roughness: 0.3,
      metalness: 0.35,
    });
    const tickMat = new MeshBasicMaterial({
      color: new Color("#046c4b"),
      transparent: true,
      opacity: 0.32,
    });
    const floor = floorTexture();
    const floorMat = new MeshBasicMaterial({
      map: floor,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    const ringMat = new MeshBasicMaterial({
      color: new Color("#2e5c4c"),
      transparent: true,
      opacity: 0.16,
      side: DoubleSide,
      depthWrite: false,
      // Flat rings: one pass is identical, and avoids three's per-frame
      // back/front program switch for transparent double-sided materials.
      forceSinglePass: true,
    });
    return { podium, stone, accent, tickMat, floor, floorMat, ringMat };
  }, []);

  useEffect(
    () => () => {
      for (const v of Object.values(res)) v.dispose();
    },
    [res],
  );

  // Engraved tick ring: one instanced draw call.
  const ticks = useMemo(() => {
    const m = new InstancedMesh(undefined, res.tickMat, TICKS);
    const mat = new Matrix4();
    for (let i = 0; i < TICKS; i++) {
      const a = (i / TICKS) * Math.PI * 2;
      const long = i % 8 === 0;
      mat.makeRotationY(-a);
      mat.setPosition(Math.cos(a) * 0.55, 0.0015, Math.sin(a) * 0.55);
      m.setMatrixAt(i, mat.multiply(new Matrix4().makeScale(long ? 1.8 : 1, 1, 1)));
    }
    return m;
  }, [res.tickMat]);
  useEffect(() => () => ticks.dispose(), [ticks]);

  return (
    <group ref={ref} name="architecture">
      {/* Floor pool and podium shadow */}
      <mesh
        rotation-x={-Math.PI / 2}
        position-y={-PLATFORM_HEIGHT + 0.001}
        material={res.floorMat}
        renderOrder={-2}
      >
        <planeGeometry args={[5, 5]} />
      </mesh>

      {/* Podium */}
      <mesh geometry={res.podium} material={res.stone} />
      {/* Emerald accent ring on the lower tier */}
      <mesh rotation-x={Math.PI / 2} position-y={-0.061} material={res.accent}>
        <torusGeometry args={[0.668, 0.0045, 10, small ? 96 : 160]} />
      </mesh>
      {/* Fine inlay line on the top surface */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.0008} material={res.accent}>
        <ringGeometry args={[0.586, 0.59, small ? 96 : 160]} />
      </mesh>
      <primitive object={ticks} name="ticks">
        <boxGeometry attach="geometry" args={[0.02, 0.001, 0.0035]} />
      </primitive>

      {/* Background rings — depth, not a portal */}
      <group name="rings" position={[0, 0.95, -0.85]}>
        <mesh material={res.ringMat}>
          <ringGeometry args={[1.02, 1.024, 160]} />
        </mesh>
        <mesh name="arc" material={res.ringMat} rotation-z={0.6}>
          <ringGeometry args={[1.24, 1.243, 160, 1, 0, Math.PI * 1.35]} />
        </mesh>
        <mesh material={res.ringMat}>
          <ringGeometry args={[1.5, 1.503, 160]} />
        </mesh>
      </group>
    </group>
  );
});
