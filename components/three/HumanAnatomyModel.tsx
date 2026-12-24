"use client";

import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import {
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Vector3,
  type BufferGeometry,
  type MeshStandardMaterial,
} from "three";
import { BODY_HEIGHT } from "@/lib/anatomy-camera-config";
import { createAnatomyMaterial, type AnatomyUniforms } from "./AnatomyMaterials";

export const ANATOMY_MODEL_URL = "/models/human-anatomy.glb";

/** A point on the real mesh surface, in the mesh's own (raw) space. */
export type SurfacePoint = { p: Vector3; n: Vector3 };

export type AnatomyModelHandle = {
  mesh: Mesh;
  uniforms: AnatomyUniforms;
  /** Raw-space point for (h, x) on the body's centre plane — for region glows. */
  regionPoint: (h: number, x: number) => Vector3;
  /** Raycast from the front onto the actual surface at (h, x). */
  surfacePoint: (h: number, x: number) => SurfacePoint | null;
  /** Raw-space length of one body height. */
  rawHeight: number;
};

/**
 * The supplied lymphatic-system model (single mesh, single material).
 * Normalised to BODY_HEIGHT with the soles at y = 0 and centred on x/z; the
 * cached geometry itself is never modified.
 */
export const HumanAnatomyModel = forwardRef<AnatomyModelHandle>(function HumanAnatomyModel(
  _,
  ref,
) {
  const gltf = useGLTF(ANATOMY_MODEL_URL, false);
  const meshRef = useRef<Mesh>(null);

  const source = useMemo(() => {
    let found: Mesh | null = null;
    gltf.scene.traverse((o) => {
      if (!found && (o as Mesh).isMesh) found = o as Mesh;
    });
    if (!found) throw new Error("Anatomy model contains no mesh");
    const mesh = found as Mesh;
    const geometry = mesh.geometry as BufferGeometry;
    const original = mesh.material as MeshStandardMaterial;
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!.clone();
    return { geometry, map: original.map, normalMap: original.normalMap, box };
  }, [gltf]);

  const { material, uniforms } = useMemo(
    () => createAnatomyMaterial(source.map, source.normalMap),
    [source],
  );
  useEffect(() => () => material.dispose(), [material]);

  const { box } = source;
  const rawHeight = box.max.y - box.min.y;
  const scale = BODY_HEIGHT / rawHeight;
  const center = box.getCenter(new Vector3());
  const halfWidth = (box.max.x - box.min.x) / 2;

  useImperativeHandle(
    ref,
    () => {
      const probe = new Mesh(source.geometry, new MeshBasicMaterial({ side: DoubleSide }));
      const ray = new Raycaster();
      const regionPoint = (h: number, x: number) =>
        new Vector3(center.x + x * halfWidth, box.min.y + h * rawHeight, center.z);
      const surfacePoint = (h: number, x: number): SurfacePoint | null => {
        const y = box.min.y + h * rawHeight;
        // Nudge inward if the requested x misses (e.g. between arm and torso).
        for (let step = 0; step < 8; step++) {
          const px = center.x + x * halfWidth * (1 - step * 0.04);
          ray.set(new Vector3(px, y, box.max.z + 1), new Vector3(0, 0, -1));
          const hit = ray.intersectObject(probe, false)[0];
          if (hit?.face) return { p: hit.point.clone(), n: hit.face.normal.clone() };
        }
        return null;
      };
      return { mesh: meshRef.current!, uniforms, regionPoint, surfacePoint, rawHeight };
    },
    [source.geometry, uniforms, center, halfWidth, box, rawHeight],
  );

  return (
    <mesh
      ref={meshRef}
      name="human-lymphatic-system"
      geometry={source.geometry}
      material={material}
      scale={scale}
      position={[-center.x * scale, -box.min.y * scale, -center.z * scale]}
      renderOrder={2}
    />
  );
});

