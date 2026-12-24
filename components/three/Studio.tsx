import { ContactShadows, Environment, Lightformer } from "@react-three/drei";

/**
 * Invisible floor that only shows shadows, so the instrument sits directly on
 * the hero's own warm background — no table edge, no backdrop.
 */
function ShadowCatcher() {
  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[40, 40]} />
      <shadowMaterial transparent opacity={0.14} color="#3a2a1d" />
    </mesh>
  );
}

export default function Studio({ small }: { small: boolean }) {
  return (
    <>
      <Environment resolution={small ? 64 : 128} frames={1}>
        <color attach="background" args={["#222524"]} />
        <Lightformer
          intensity={3.6}
          color="#fff1dc"
          position={[0, 5, 0]}
          rotation-x={Math.PI / 2}
          scale={[8, 2, 1]}
        />
        <Lightformer
          intensity={3}
          position={[-5, 1, 0]}
          rotation-y={Math.PI / 2}
          scale={[3, 4, 1]}
        />
        <Lightformer
          intensity={4.2}
          color="#dcecff"
          position={[5, 1, 0]}
          rotation-y={-Math.PI / 2}
          scale={[1.4, 8, 1]}
        />
        <Lightformer intensity={3} position={[0, 1, -5]} scale={[9, 1, 1]} />
        <Lightformer
          intensity={1.4}
          position={[-2, 0.2, 5]}
          rotation-y={Math.PI}
          scale={[0.6, 5, 1]}
        />
        <Lightformer
          intensity={5}
          position={[2, 0, 5]}
          rotation-y={Math.PI}
          scale={[1, 5, 1]}
        />
        <Lightformer
          intensity={1.45}
          position={[0, -4, 0]}
          rotation-x={-Math.PI / 2}
          scale={[8, 8, 1]}
        />
      </Environment>
      <hemisphereLight intensity={0.63} color="#fffbf7" groundColor="#d7c6ae" />
      <directionalLight
        position={[-7, 6, -3]}
        intensity={4.1}
        color="#fff5e9"
        castShadow
        shadow-mapSize={[small ? 512 : 1024, small ? 512 : 1024]}
        shadow-normalBias={0.012}
        shadow-radius={4}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
      />
      <directionalLight position={[3, 3, -6]} intensity={0.42} />
      <ShadowCatcher />
    </>
  );
}

/**
 * Soft contact shadow, baked once. It lives inside the rotating model group,
 * so when the visitor drags the instrument the shadow turns with it.
 */
export function BakedContactShadow({ small }: { small: boolean }) {
  return (
    <ContactShadows
      frames={1}
      position={[0, 0.006, -1]}
      resolution={small ? 256 : 512}
      scale={13}
      blur={2.6}
      far={2.4}
      opacity={0.62}
      color="#2b2018"
    />
  );
}
