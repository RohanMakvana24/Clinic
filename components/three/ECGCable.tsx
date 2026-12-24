import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  CatmullRomCurve3,
  Color,
  Mesh,
  ShaderMaterial,
  TubeGeometry,
  Vector3,
} from "three";
import { CHEST_POS, rubber } from "./Stethoscope";

/**
 * Heartbeat trace laid flat on the table. It slips out from under the
 * chestpiece's front-right edge and runs right, in front of the tubing, into
 * the open space of the composition. "Up" on the trace is away from the
 * camera (−z); amplitudes are exaggerated to offset the camera's ~28°
 * downward foreshortening.
 */
const Y = 0.075;
const Z = 2.95;
const TRACE: [number, number][] = [
  [-1.15, 2.7],
  [-0.55, Z],
  [0.15, Z],
  [0.35, Z - 0.22], // P
  [0.55, Z],
  [0.72, Z],
  [0.84, Z + 0.16], // Q
  [1.04, Z - 0.78], // R
  [1.24, Z + 0.26], // S
  [1.4, Z],
  [1.68, Z - 0.28], // T
  [1.96, Z],
  [5.6, Z],
];

export type ECGCableHandle = {
  /** 0 → pulse leaves the chestpiece, 1 → pulse has left the visible trace. */
  setPulse: (head: number, strength: number) => void;
};

const vertex = /* glsl */ `
  varying float vT;
  void main() {
    vT = uv.x;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform float uHead;
  uniform float uStrength;
  uniform vec3 uColor;
  varying float vT;
  void main() {
    float d = vT - uHead;
    float core = exp(-d * d * 2200.0);
    float tail = d < 0.0 ? exp(d * 22.0) * 0.32 : 0.0;
    float a = (core + tail) * uStrength * 0.75;
    gl_FragColor = vec4(uColor * a, a);
  }
`;

export const ECGCable = forwardRef<ECGCableHandle>(function ECGCable(_, ref) {
  const curve = useMemo(
    () =>
      new CatmullRomCurve3(
        TRACE.map(([x, z]) => new Vector3(x, Y, z)),
        false,
        "centripetal",
      ),
    [],
  );
  const cable = useMemo(() => new TubeGeometry(curve, 360, 0.075, 14, false), [curve]);
  const glow = useMemo(() => new TubeGeometry(curve, 360, 0.115, 14, false), [curve]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: {
          uHead: { value: -1 },
          uStrength: { value: 0 },
          uColor: { value: new Color("#3ccf98") },
        },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [],
  );
  const glowMesh = useRef<Mesh>(null);

  useImperativeHandle(ref, () => ({
    setPulse(head, strength) {
      material.uniforms.uHead.value = head;
      material.uniforms.uStrength.value = strength;
      if (glowMesh.current) glowMesh.current.visible = strength > 0.001;
    },
  }));

  useEffect(
    () => () => {
      cable.dispose();
      glow.dispose();
      material.dispose();
    },
    [cable, glow, material],
  );

  return (
    <group>
      <mesh geometry={cable} castShadow receiveShadow>
        <meshPhysicalMaterial {...rubber} />
      </mesh>
      <mesh ref={glowMesh} geometry={glow} material={material} visible={false} renderOrder={2} />
    </group>
  );
});

/** Soft emerald ring that spreads across the table on each heartbeat. */
export const Ripple = forwardRef<Mesh>(function Ripple(_, ref) {
  return (
    <mesh
      ref={ref}
      position={[CHEST_POS[0], 0.012, CHEST_POS[2]]}
      rotation-x={-Math.PI / 2}
      visible={false}
      renderOrder={1}
    >
      <ringGeometry args={[1.0, 1.06, 96]} />
      <meshBasicMaterial color="#0b7a55" transparent opacity={0} depthWrite={false} />
    </mesh>
  );
});
