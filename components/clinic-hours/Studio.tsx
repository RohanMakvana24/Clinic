import { memo, useMemo, useEffect } from "react";
import { Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { CanvasTexture, Vector2 } from "three";
import { brass } from "./ClockFace";

export default memo(function Studio({ small }: { small: boolean }) {
  const contact = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const c = canvas.getContext("2d")!,
      gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "#2b1e12e6");
    gradient.addColorStop(0.52, "#3925127a");
    gradient.addColorStop(1, "#38261800");
    c.fillStyle = gradient;
    c.fillRect(0, 0, 128, 128);
    return new CanvasTexture(canvas);
  }, []);
  useEffect(() => () => contact.dispose(), [contact]);
  const profile = useMemo(
    () =>
      [
        [0, 0],
        [2.74, 0],
        [2.8, 0.06],
        [2.8, 0.36],
        [2.77, 0.42],
        [2.72, 0.43],
        [0, 0.43],
      ].map(([x, y]) => new Vector2(x, y)),
    [],
  );
  return (
    <>
      <color attach="background" args={["#f9f6ef"]} />
      <Environment frames={1} resolution={small ? 64 : 128}>
        <color attach="background" args={["#23221e"]} />
        <Lightformer
          position={[-5, 2, 1]}
          rotation-y={Math.PI / 2}
          scale={[4, 7, 1]}
          intensity={4}
        />
        <Lightformer
          position={[4, 0, 2]}
          rotation-y={-Math.PI / 2}
          scale={[2, 6, 1]}
          intensity={3}
        />
        <Lightformer
          position={[0, 4, 0]}
          rotation-x={Math.PI / 2}
          scale={[8, 3, 1]}
          intensity={4}
        />
        <Lightformer
          position={[-2, 1, 5]}
          rotation-y={Math.PI}
          scale={[1.15, 8, 1]}
          intensity={2.25}
        />
        <Lightformer
          position={[2, -1, 5]}
          rotation-y={Math.PI}
          scale={[0.8, 6, 1]}
          intensity={2.1}
        />
        <Lightformer
          position={[0, -3, 0]}
          rotation-x={-Math.PI / 2}
          scale={[6, 3, 1]}
          intensity={1.05}
        />
      </Environment>
      <hemisphereLight intensity={0.95} groundColor="#ead8bd" />
      <directionalLight
        position={[-3, 6, 7]}
        color="#fff2de"
        intensity={1.98}
        castShadow
        shadow-mapSize={[small ? 512 : 1024, small ? 512 : 1024]}
        shadow-radius={5}
        shadow-normalBias={0.012}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-camera-left={-5}
        shadow-camera-right={5}
      />
      <directionalLight position={[4, 4, -5]} color="#fafff8" intensity={1.8} />
      <mesh position={[0, 2, 4.3]} rotation-y={Math.PI} receiveShadow>
        <cylinderGeometry args={[9, 9, 16, 64, 1, true, -1.55, 3.1]} />
        <meshStandardMaterial color="#fff5e5" side={2} />
      </mesh>
      <group position-y={-3.08}>
        <mesh rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[36, 36]} />
          <meshStandardMaterial color="#efe5d2" roughness={0.82} />
        </mesh>
        <mesh position-y={0.005} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[8, 7]} />
          <meshBasicMaterial map={contact} transparent depthWrite={false} />
        </mesh>
        <mesh castShadow receiveShadow>
          <latheGeometry args={[profile, 96]} />
          <meshStandardMaterial color="#fcf7e9" roughness={0.65} />
        </mesh>
        <mesh position-y={0.128} rotation-x={Math.PI / 2}>
          <torusGeometry args={[2.799, 0.016, 8, 96]} />
          <meshStandardMaterial {...brass} />
        </mesh>
        <mesh position-y={0.433} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[5, 2.5]} />
          <meshBasicMaterial map={contact} transparent depthWrite={false} />
        </mesh>
        <RoundedBox
          position-y={0.514}
          args={[3.06, 0.157, 1.23]}
          radius={0.077}
          smoothness={2}
          castShadow
        >
          <meshStandardMaterial {...brass} />
        </RoundedBox>
        <RoundedBox
          position-y={0.607}
          args={[2.83, 0.08, 1.07]}
          radius={0.04}
          smoothness={2}
        >
          <meshStandardMaterial color="#103428" roughness={0.4} />
        </RoundedBox>
        {[-1, 1].map((i) => (
          <mesh key={i} position={[i * 0.84, 0.815, 0]} castShadow>
            <cylinderGeometry args={[0.175, 0.225, 0.38, 36]} />
            <meshStandardMaterial {...brass} />
          </mesh>
        ))}
      </group>
    </>
  );
});
