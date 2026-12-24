"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Color,
  DoubleSide,
  Group,
  LatheGeometry,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  ShaderMaterial,
  Vector2,
} from "three";
import type { SceneEffect } from "@/lib/services-data";
import { easeOutCubic, track, type AnatomyRuntime } from "./anatomy-runtime";
import type { AnatomyModelHandle } from "./HumanAnatomyModel";
import { PLATFORM_HEIGHT, PLATFORM_RADIUS } from "./AnatomyPlatform";

const EMERALD = new Color("#046c4b");

/** Small apothecary bottle, lathed — the minimal "consultation" symbol. */
function bottleGeometries() {
  const body = new LatheGeometry(
    (
      [
        [0, 0],
        [0.05, 0],
        [0.056, 0.006],
        [0.058, 0.02],
        [0.058, 0.118],
        [0.052, 0.138],
        [0.03, 0.152],
        [0.022, 0.158],
        [0.022, 0.172],
        [0, 0.172],
      ] as const
    ).map(([r, y]) => new Vector2(r, y)),
    48,
  );
  const cap = new LatheGeometry(
    (
      [
        [0, 0.168],
        [0.027, 0.168],
        [0.029, 0.172],
        [0.029, 0.206],
        [0.026, 0.21],
        [0, 0.21],
      ] as const
    ).map(([r, y]) => new Vector2(r, y)),
    40,
  );
  return { body, cap };
}

const shieldVertex = /* glsl */ `
uniform float uHeight;
varying float vY;
varying float vRim;
void main() {
  vY = position.y + 0.5 * uHeight;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 n = normalize(normalMatrix * normal);
  vRim = 1.0 - abs(dot(n, normalize(-mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`;
const shieldFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uAmt;
uniform float uHeight;
varying float vY;
varying float vRim;
void main() {
  float h = vY / uHeight;
  // Strongest at the podium, dissolving upward — an aura, not a wall.
  float band = smoothstep(0.0, 0.03, h) * pow(1.0 - smoothstep(0.0, 0.85, h), 1.6);
  float a = (0.015 + 0.3 * pow(vRim, 4.0)) * band * uAmt;
  gl_FragColor = vec4(uColor, a);
}`;

/** Scale every material under `group` by `k`, relative to its base opacity. */
function fade(group: Group, k: number) {
  group.traverse((o) => {
    const m = (o as Mesh).material as Material | undefined;
    if (!m) return;
    const base = (m.userData.base as number | undefined) ?? 1;
    if (m instanceof ShaderMaterial) m.uniforms.uAmt.value = base * k;
    else m.opacity = base * k;
  });
}

const SHIELD_R = 0.6;
const SHIELD_H = 1.9;

type Props = {
  runtimeRef: RefObject<AnatomyRuntime>;
  modelRef: RefObject<AnatomyModelHandle | null>;
};

/**
 * Decorative, per-service scene accents. All are metaphors placed around the
 * model — none alter or add anatomy.
 */
export function AnatomyEffects({ runtimeRef, modelRef }: Props) {
  const pulseA = useRef<Mesh>(null);
  const pulseB = useRef<Mesh>(null);
  const shield = useRef<Group>(null);
  const bottle = useRef<Group>(null);
  const amt = useRef<Record<Exclude<SceneEffect, null>, number>>({
    pulse: 0,
    "slow-pulse": 0,
    bottle: 0,
    child: 0,
    shield: 0,
    family: 0,
  });

  const res = useMemo(() => {
    const ring = new MeshBasicMaterial({
      color: EMERALD,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: DoubleSide,
      forceSinglePass: true,
    });
    const ring2 = ring.clone();
    const shieldMat = new ShaderMaterial({
      vertexShader: shieldVertex,
      fragmentShader: shieldFragment,
      uniforms: { uColor: { value: EMERALD }, uAmt: { value: 0 }, uHeight: { value: SHIELD_H } },
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      forceSinglePass: true,
    });
    const shieldRing = new MeshBasicMaterial({ color: EMERALD, transparent: true, opacity: 0 });
    shieldRing.userData.base = 0.55;
    const glass = new MeshPhysicalMaterial({
      color: new Color("#0b6a4e"),
      roughness: 0.08,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.5,
      transparent: true,
      opacity: 0,
    });
    glass.userData.base = 0.86;
    const ivory = new MeshPhysicalMaterial({
      color: new Color("#f6f2ea"),
      roughness: 0.45,
      clearcoat: 0.3,
      transparent: true,
      opacity: 0,
    });
    return { ring, ring2, shieldMat, shieldRing, glass, ivory, ...bottleGeometries() };
  }, []);
  useEffect(
    () => () => {
      for (const v of Object.values(res)) v.dispose();
    },
    [res],
  );

  // Compile every effect's shader up front: three skips invisible objects
  // when compiling, which would otherwise stall the first switch to them.
  const gl = useThree((st) => st.gl);
  const scene = useThree((st) => st.scene);
  const camera = useThree((st) => st.camera);
  useEffect(() => {
    const groups = [pulseA.current, pulseB.current, shield.current, bottle.current];
    for (const g of groups) if (g) g.visible = true;
    gl.compile(scene, camera);
    for (const g of groups) if (g) g.visible = false;
  }, [gl, scene, camera]);

  useFrame((_, delta) => {
    const rt = runtimeRef.current;
    const dt = Math.min(delta, 0.05);
    const a = amt.current;
    for (const k of Object.keys(a) as (keyof typeof a)[]) {
      a[k] = track(rt, a[k], rt.service.effect === k ? 1 : 0, rt.reduced ? 1e3 : 4.5, dt);
    }
    const t = performance.now() / 1000;
    const still = rt.reduced;
    const ready = Math.min(1, Math.max(0, (rt.reveal.v - 0.6) / 0.4));

    // Floor pulses — "pulse" on the podium top, "slow-pulse" on the floor.
    const pulse = a.pulse * ready;
    const slow = a["slow-pulse"] * ready;
    // Slow ambient loops (pulses, aura drift) ride the ~30 fps idle tick;
    // only fades between services request full-rate frames (via track()).
    const rings: [Mesh | null, number][] = [
      [pulseA.current, 0],
      [pulseB.current, 0.5],
    ];
    for (const [mesh, offset] of rings) {
      if (!mesh) continue;
      const useSlow = slow > pulse;
      const strength = Math.max(pulse, slow);
      mesh.visible = strength > 0.001;
      if (!mesh.visible) continue;
      const period = useSlow ? 5.2 : 2.8;
      const k = still ? 0.55 + offset * 0.3 : ((t / period + offset) % 1 + 1) % 1;
      const fall = still ? 0.5 : (1 - k) ** (useSlow ? 1.4 : 2);
      if (useSlow) {
        mesh.position.y = -PLATFORM_HEIGHT + 0.003;
        mesh.scale.setScalar(PLATFORM_RADIUS + 0.05 + k * 0.85);
      } else {
        mesh.position.y = 0.0025;
        mesh.scale.setScalar(0.22 + k * 0.38);
      }
      (mesh.material as MeshBasicMaterial).opacity = (useSlow ? 0.3 : 0.4) * fall * strength;
    }
    // Slow-pulse also breathes the painted network very gently.
    const handle = modelRef.current;
    if (handle) {
      handle.uniforms.uPulse.value = still
        ? 0
        : slow * 0.14 * (0.5 - 0.5 * Math.cos((t / 5.2) * Math.PI * 2));
    }

    // Protective ring: grows up from the podium.
    const sh = shield.current;
    if (sh) {
      const v = a.shield * ready;
      sh.visible = v > 0.001;
      const e = easeOutCubic(v);
      sh.scale.set(1, Math.max(0.001, e), 1);
      fade(sh, e);
      if (!still && sh.visible) sh.rotation.y = t * 0.05;
    }

    // Bottle: rises onto its plinth.
    const b = bottle.current;
    if (b) {
      const v = a.bottle * ready;
      b.visible = v > 0.001;
      const e = easeOutCubic(v);
      b.position.y = -PLATFORM_HEIGHT - (1 - e) * 0.06;
      b.scale.setScalar(1.25 * (0.85 + 0.15 * e));
      fade(b, e);
      if (!still && b.visible) b.rotation.y = 0.4 + Math.sin(t * 0.4) * 0.25;
    }
  });

  return (
    <>
      <mesh ref={pulseA} rotation-x={-Math.PI / 2} material={res.ring} visible={false}>
        <ringGeometry args={[0.985, 1, 128]} />
      </mesh>
      <mesh ref={pulseB} rotation-x={-Math.PI / 2} material={res.ring2} visible={false}>
        <ringGeometry args={[0.985, 1, 128]} />
      </mesh>

      <group ref={shield} visible={false}>
        <mesh material={res.shieldMat} position-y={SHIELD_H / 2} renderOrder={3}>
          <cylinderGeometry args={[SHIELD_R, SHIELD_R, SHIELD_H, 96, 1, true]} />
        </mesh>
        <mesh rotation-x={Math.PI / 2} position-y={0.004} material={res.shieldRing}>
          <torusGeometry args={[SHIELD_R, 0.0035, 8, 128]} />
        </mesh>
        <mesh rotation-x={Math.PI / 2} position-y={0.05} material={res.shieldRing}>
          <torusGeometry args={[SHIELD_R, 0.0018, 8, 128]} />
        </mesh>
      </group>

      <group ref={bottle} position={[0.5, -PLATFORM_HEIGHT, 0.98]} visible={false}>
        <mesh material={res.ivory} position-y={0.025}>
          <cylinderGeometry args={[0.1, 0.106, 0.05, 48]} />
        </mesh>
        <group position-y={0.05}>
          <mesh geometry={res.body} material={res.glass} />
          <mesh geometry={res.cap} material={res.ivory} />
          <mesh position-y={0.07} material={res.ivory}>
            <cylinderGeometry args={[0.0595, 0.0595, 0.05, 48, 1, true]} />
          </mesh>
        </group>
      </group>
    </>
  );
}
