import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from "three";

// Average fine surface detail when several threads or brush marks occupy one pixel.
export function surfaceTexture(data: Uint8Array, width: number, height: number, repeats: number) {
  const map = new DataTexture(data, width, height);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(repeats, 1);
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}
