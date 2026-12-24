"use client";

import { Environment, Lightformer } from "@react-three/drei";

/**
 * Product-photography lighting: a large soft key from front-left, a gentle
 * fill, two cool rim strips behind the figure and a warm floor bounce. The
 * environment is procedural (Lightformers), rendered once, so there is no
 * HDR download and no per-frame cost.
 */
export function AnatomyLighting({ small }: { small: boolean }) {
  return (
    <>
      <Environment resolution={small ? 64 : 128} frames={1}>
        <color attach="background" args={["#1f2523"]} />
        {/* Key softbox */}
        <Lightformer
          intensity={3.2}
          position={[-3.5, 3, 4]}
          rotation={[0, -0.7, 0]}
          scale={[4, 5, 1]}
          color="#fffaf2"
        />
        {/* Fill */}
        <Lightformer
          intensity={1.2}
          position={[4, 1.2, 3]}
          rotation={[0, 0.9, 0]}
          scale={[3, 4, 1]}
          color="#f3f7f4"
        />
        {/* Rim strips */}
        <Lightformer
          intensity={4}
          position={[-3, 1.4, -3.5]}
          rotation={[0, Math.PI - 0.6, 0]}
          scale={[0.6, 6, 1]}
          color="#e7f4ee"
        />
        <Lightformer
          intensity={4}
          position={[3, 1.4, -3.5]}
          rotation={[0, Math.PI + 0.6, 0]}
          scale={[0.6, 6, 1]}
          color="#e7f4ee"
        />
        {/* Overhead + floor bounce */}
        <Lightformer intensity={2} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[6, 6, 1]} />
        <Lightformer
          intensity={0.8}
          position={[0, -3, 0]}
          rotation-x={-Math.PI / 2}
          scale={[8, 8, 1]}
          color="#efe6d8"
        />
      </Environment>
      <hemisphereLight intensity={0.55} color="#fffdf8" groundColor="#d9d2c4" />
      <directionalLight position={[-2.5, 4, 3.5]} intensity={1.6} color="#fff6ea" />
      <directionalLight position={[2.5, 2, -3]} intensity={1.1} color="#e4f3ec" />
      <directionalLight position={[-2.5, 2, -3]} intensity={0.8} color="#e4f3ec" />
    </>
  );
}
