import { memo, useMemo, type Ref } from "react";
import { useTexture } from "@react-three/drei";
import { CatmullRomCurve3, Group, Vector2, Vector3 } from "three";

type Point = [number, number, number];
const steel = { color: "#d6d9da", metalness: 0.95, roughness: 0.165 };
export const rubber = {
  color: "#00573f",
  roughness: 0.31,
  clearcoat: 0.12,
  clearcoatRoughness: 0.3,
};
const gasket = { color: "#112522", roughness: 0.48 };

function Hose({
  points,
  radius,
  metal = false,
}: {
  points: Point[];
  radius: number;
  metal?: boolean;
}) {
  const curve = useMemo(
    () => new CatmullRomCurve3(points.map((p) => new Vector3(...p))),
    [points],
  );
  return (
    <mesh castShadow receiveShadow>
      <tubeGeometry args={[curve, points.length * 10, radius, 24, false]} />
      {metal ? (
        <meshStandardMaterial {...steel} />
      ) : (
        <meshPhysicalMaterial {...rubber} />
      )}
    </mesh>
  );
}

// Radial cross-sections, revolved around the vertical axis.
function Turned({
  profile,
  finish = steel,
}: {
  profile: number[][];
  finish?: typeof steel | typeof gasket;
}) {
  const path = useMemo(
    () => profile.map(([r, h]) => new Vector2(r, h)),
    [profile],
  );
  return (
    <mesh castShadow receiveShadow>
      <latheGeometry args={[path, 96]} />
      <meshStandardMaterial {...finish} />
    </mesh>
  );
}

/** Chestpiece centre on the table — the ECG cable and ripple originate here. */
export const CHEST_POS: [number, number, number] = [-1.55, 0, 2.02];
export const CHEST_RADIUS = 1.19;

function Chestpiece({ chestRef }: { chestRef?: Ref<Group> }) {
  const logo = useTexture("/images/aastha-clinic-icon.png");
  return (
    <group ref={chestRef} position={CHEST_POS}>
      <Turned
        finish={rubber}
        profile={[
          [0, 0.01],
          [1.09, 0.01],
          [1.16, 0.04],
          [1.19, 0.08],
          [1.19, 0.14],
          [1.17, 0.18],
          [1.12, 0.2],
          [0, 0.2],
        ]}
      />
      <Turned
        profile={[
          [0, 0.16],
          [1.1, 0.16],
          [1.12, 0.18],
          [1.11, 0.21],
          [1.07, 0.23],
          [0.78, 0.29],
          [0.66, 0.34],
          [0.63, 0.38],
          [0.63, 0.42],
          [0.61, 0.44],
          [0.6, 0.45],
          [0.6, 0.77],
          [0.62, 0.8],
          [0.78, 0.84],
          [0.83, 0.88],
          [0.85, 0.92],
          [0.85, 1.03],
          [0.84, 1.06],
          [0.81, 1.075],
          [0.78, 1.06],
          [0.76, 1],
          [0, 1],
        ]}
      />
      <Turned
        finish={gasket}
        profile={[
          [0.62, 1],
          [0.78, 1],
          [0.8, 1.055],
          [0.78, 1.09],
          [0.75, 1.105],
          [0.68, 1.105],
          [0.65, 1.09],
          [0.62, 1.05],
        ]}
      />
      <Turned
        finish={{ ...steel, roughness: 0.34 }}
        profile={[
          [0.66, 1],
          [0.66, 1.055],
          [0.64, 1.07],
          [0, 1.07],
        ]}
      />
      <mesh rotation-x={-Math.PI / 2} position-y={1.072}>
        <planeGeometry args={[0.61, 0.6]} />
        <meshStandardMaterial
          map={logo}
          color="#101212"
          transparent
          opacity={0.68}
          depthWrite={false}
        />
      </mesh>
      <group position-y={0.61} rotation-z={-Math.PI / 2}>
        <Turned
          profile={[
            [0.19, 0.5],
            [0.19, 1.16],
            [0.18, 1.18],
            [0.16, 1.19],
            [0.16, 1.21],
            [0.195, 1.22],
            [0.2, 1.24],
            [0.2, 1.44],
            [0.185, 1.47],
            [0, 1.47],
          ]}
        />
        <Turned
          finish={rubber}
          profile={[
            [0.19, 1.43],
            [0.225, 1.44],
            [0.24, 1.48],
            [0.225, 1.66],
          ]}
        />
      </group>
    </group>
  );
}

function Earpieces() {
  return (
    <group position={[0.7, 0.22, -1.3]} rotation-y={-0.31}>
      {[-1, 1].map((s) => (
        <group key={s} scale-x={s}>
          <Hose
            points={[
              [0, 0, 0],
              [0.45, 0, -0.32],
              [1.15, 0, -0.88],
              [1.7, 0, -1.42],
            ]}
            radius={0.185}
          />
          <Hose
            metal
            points={[
              [1.65, 0, -1.37],
              [2.25, 0.04, -2],
              [2.85, 0.26, -2.95],
              [2.96, 0.42, -3.55],
              [2.77, 0.55, -3.99],
              [2.32, 0.65, -4.3],
              [1.4, 0.65, -4.65],
            ]}
            radius={0.128}
          />
          <group position={[1.98, 0.65, -4.43]} rotation-y={-0.36}>
            <group rotation-z={Math.PI / 2}>
              <Turned
                finish={rubber}
                profile={[
                  [0.12, 0],
                  [0.18, 0.02],
                  [0.2, 0.08],
                  [0.225, 0.31],
                  [0.29, 0.54],
                  [0.31, 0.68],
                  [0.29, 0.78],
                  [0.24, 0.85],
                  [0.18, 0.87],
                  [0.1, 0.85],
                  [0.085, 0.69],
                ]}
              />
              <Turned
                finish={gasket}
                profile={[
                  [0, 0.71],
                  [0.1, 0.71],
                ]}
              />
            </group>
          </group>
        </group>
      ))}
      <mesh castShadow scale={[0.34, 0.216, 0.32]}>
        <sphereGeometry />
        <meshPhysicalMaterial {...rubber} />
      </mesh>
    </group>
  );
}

function Stethoscope({ chestRef }: { chestRef?: Ref<Group> }) {
  return (
    <>
      <Chestpiece chestRef={chestRef} />
      <Hose
        radius={0.225}
        points={[
          [-0.09, 0.61, 2.02],
          [0.94, 0.49, 1.81],
          [2.32, 0.28, 1.27],
          [3.03, 0.23, 0.62],
          [3.07, 0.23, 0.16],
          [2.6, 0.23, -0.4],
          [1.6, 0.23, -0.68],
          [0.86, 0.23, -0.87],
          [0.7, 0.22, -1.3],
        ]}
      />
      <Earpieces />
    </>
  );
}
export default memo(Stethoscope);
