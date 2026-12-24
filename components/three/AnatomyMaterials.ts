import {
  Color,
  FrontSide,
  MeshStandardMaterial,
  Vector4,
  type Texture,
} from "three";

/**
 * Brand material for the supplied lymphatic-system model.
 *
 * The model is ONE surface mesh with ONE material: its "translucent body with
 * an internal lymphatic network" look is painted into the diffuse texture. We
 * therefore keep the real geometry, UVs, diffuse and normal map, and re-grade
 * the texture in the shader:
 *   - lymph mask = how much greener a texel is than its red/blue channels
 *     (painted lymph ≈ 0.45 in linear space, body ≈ 0.0)
 *   - body luminance from the same texel keeps the baked anatomical shading,
 *     remapped into an ivory → sage range
 *   - a fresnel edge gives the frosted, sculptural silhouette
 * Nothing is added that the texture does not already contain.
 */

export type AnatomyUniforms = {
  uNetwork: { value: number };
  uOutline: { value: number };
  uRegion: { value: Vector4 };
  uRegionAmt: { value: number };
  uFade: { value: number };
  uPulse: { value: number };
};

const BODY = new Color("#e9ebe4");
const BODY_SHADE = new Color("#93a89e");
const LYMPH = new Color("#04533b");
const LYMPH_LIT = new Color("#0e8a62");
const RIM = new Color("#f2f8f4");

export function createAnatomyMaterial(map: Texture | null, normalMap: Texture | null) {
  const uniforms: AnatomyUniforms = {
    uNetwork: { value: 0 },
    uOutline: { value: 0 },
    uRegion: { value: new Vector4(0, 0, 0, 0.1) },
    uRegionAmt: { value: 0 },
    uFade: { value: 0 },
    uPulse: { value: 0 },
  };

  const material = new MeshStandardMaterial({
    map,
    normalMap,
    roughness: 0.43,
    metalness: 0,
    transparent: true,
    depthWrite: true,
    side: FrontSide,
  });
  material.name = "anatomy-brand";

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, {
      uBody: { value: BODY },
      uBodyShade: { value: BODY_SHADE },
      uLymph: { value: LYMPH },
      uLymphLit: { value: LYMPH_LIT },
      uRim: { value: RIM },
    });

    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObj;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position;");

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
varying vec3 vObj;
uniform float uNetwork, uOutline, uRegionAmt, uFade, uPulse;
uniform vec4 uRegion;
uniform vec3 uBody, uBodyShade, uLymph, uLymphLit, uRim;`,
      )
      .replace(
        "#include <map_fragment>",
        /* glsl */ `#include <map_fragment>
vec3 tex = diffuseColor.rgb;
float aLymph = smoothstep(0.04, 0.22, tex.g - max(tex.r, tex.b));
float shade = smoothstep(0.02, 0.42, dot(tex, vec3(0.2126, 0.7152, 0.0722)));
float aRegion = uRegionAmt * (1.0 - smoothstep(uRegion.w * 0.45, uRegion.w, distance(vObj, uRegion.xyz)));
float aGlow = clamp(uNetwork + uPulse + aRegion * 1.2, 0.0, 1.0);
vec3 bodyCol = mix(uBodyShade, uBody, shade);
bodyCol = mix(bodyCol, uLymphLit, aRegion * 0.16);
diffuseColor.rgb = mix(bodyCol, mix(uLymph, uLymphLit, aGlow), aLymph);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.26, aLymph);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `#include <normal_fragment_maps>
float aFres = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.6);
diffuseColor.a = mix(0.72, 1.0, max(aLymph * 0.9, aFres)) * uFade;
diffuseColor.rgb = mix(diffuseColor.rgb, uLymphLit, pow(aFres, 1.4) * 0.35 * uOutline);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
totalEmissiveRadiance += uLymphLit * aLymph * (0.02 + 0.3 * aGlow);
float aEdge = pow(aFres, 1.6 - 0.6 * uOutline);
totalEmissiveRadiance += uRim * aFres * 0.28 * (1.0 - uOutline);
totalEmissiveRadiance += uLymphLit * aEdge * 0.9 * uOutline;`,
      );
  };
  material.customProgramCacheKey = () => "anatomy-brand-v1";

  return { material, uniforms };
}
