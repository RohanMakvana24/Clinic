import { memo, useMemo, useEffect } from "react";
import { Environment, Lightformer } from "@react-three/drei";
import { CanvasTexture, Vector2 } from "three";

export default memo(function Exhibition({ small }: { small: boolean }) {
  const shadow = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const c = canvas.getContext("2d")!,
      grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "#13382aaa");
    grad.addColorStop(0.46, "#21453548");
    grad.addColorStop(1, "#3b4e3600");
    c.fillStyle = grad;
    c.fillRect(0, 0, 128, 128);
    return new CanvasTexture(canvas);
  }, []);
  useEffect(() => () => shadow.dispose(), [shadow]);
  const podium = useMemo(
    () =>
      [
        [0, 0],
        [2.58, 0],
        [2.62, 0.04],
        [2.62, 0.24],
        [2.61, 0.27],
        [2.58, 0.29],
        [0, 0.29],
      ].map(([x, y]) => new Vector2(x, y)),
    [],
  );
  return (
    <>
      <color attach="background" args={["#faf8f4"]} />
      <Environment resolution={small ? 64 : 128} frames={1}>
        <color attach="background" args={["#646960"]} />
        <Lightformer
          position={[-4, 2, 0]}
          rotation-y={Math.PI / 2}
          scale={[4, 6, 1]}
          intensity={3}
        />
        <Lightformer
          position={[3, 2, -3]}
          rotation-y={-0.78}
          scale={[1.2, 8, 1]}
          intensity={5}
        />
        <Lightformer
          position={[0, 5, 1]}
          rotation-x={Math.PI / 2}
          scale={[9, 2, 1]}
          intensity={3}
        />
        <Lightformer
          position={[1, 1, 5]}
          rotation-y={Math.PI}
          scale={[1, 6, 1]}
          intensity={2}
        />
      </Environment>
      <hemisphereLight intensity={1.04} color="#fffdfa" groundColor="#c6bfa9" />
      <directionalLight
        color="#fff4df"
        intensity={2.35}
        position={[-5, 7, 4]}
        castShadow
        shadow-mapSize={[small ? 512 : 1024, small ? 512 : 1024]}
        shadow-normalBias={0.009}
        shadow-radius={6}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-bottom={-4}
        shadow-camera-top={4}
      />
      <directionalLight color="#effff9" intensity={2.1} position={[3, 3, -5]} />
      <group position-y={-2.37}>
        <mesh rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[40, 40]} />
          <meshStandardMaterial color="#ece4d6" roughness={0.82} />
        </mesh>
        <mesh position={[0, 4, 3]} rotation-y={Math.PI} receiveShadow>
          <cylinderGeometry args={[8, 8, 9, 64, 1, true, -1.56, 3.12]} />
          <meshStandardMaterial color="#fff8ea" side={2} />
        </mesh>
        {!small && (
          <mesh position={[4.8, 4, -3.5]} rotation-y={-0.57}>
            <boxGeometry args={[3.8, 8, 0.14]} />
            <meshStandardMaterial color="#c4d7ca" />
          </mesh>
        )}
        <mesh position-y={0.008} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[8, 7]} />
          <meshBasicMaterial map={shadow} transparent depthWrite={false} />
        </mesh>
        <mesh receiveShadow castShadow>
          <latheGeometry args={[podium, 96]} />
          <meshStandardMaterial color="#faf4e8" roughness={0.61} />
        </mesh>
        <mesh rotation-x={Math.PI / 2} position-y={0.075}>
          <torusGeometry args={[2.62, 0.009, 6, 96]} />
          <meshStandardMaterial
            metalness={0.76}
            roughness={0.32}
            color="#bc9d6d"
          />
        </mesh>
        <mesh position-y={0.294} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[4.6, 2.1]} />
          <meshBasicMaterial
            map={shadow}
            transparent
            depthWrite={false}
            opacity={0.72}
          />
        </mesh>
      </group>
    </>
  );
});
