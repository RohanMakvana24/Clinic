import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
export function grain(wood = false) {
  const canvas = document.createElement("canvas");
  const n = wood ? 512 : 256;
  canvas.width = canvas.height = n;
  const c = canvas.getContext("2d")!;
  const pixels = c.createImageData(n, n),
    data = pixels.data,
    f = 1024 / n; // keep the vein pattern identical to the old 1024px texture
  let seed = 134;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 4294967296 - 0.5;
      const X = x * f,
        Y = y * f;
      const vein =
        Y +
        0.7 * Math.sin(X * 0.02 + Y * 0.14) +
        6 * Math.sin(X * 0.006 + Y * 0.03);
      const l = wood
        ? 194 +
          noise * 15 +
          8 * Math.sin(vein * 0.38) +
          6 * Math.cos(vein * 1.87) +
          8 * Math.sin(vein * 0.087)
        : 215 + noise * 74;
      data[i] = data[i + 1] = data[i + 2] = l;
      data[i + 3] = 255;
    }
  c.putImageData(pixels, 0, 0);
  const t = new CanvasTexture(canvas);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  return t;
}
