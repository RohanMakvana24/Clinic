import { PlaneGeometry } from "three";

export const width = 3.8,
  depth = 4.68;
const cols = 56,
  rows = 28;
export function sheet(back = false) {
  const g = new PlaneGeometry(width, depth, cols, rows);
  if (back) {
    const index = g.index!,
      uv = g.attributes.uv;
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i);
      index.setX(i, index.getX(i + 2));
      index.setX(i + 2, a);
    }
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  }
  bend(g, 0);
  return g;
}

// Integrate the tangent along each row to preserve the length of the paper.
// t=0 lies on the right, t=1 on the left. The spine stays fixed for every row.
export function bend(g: PlaneGeometry, t: number, lift = 0, offset = 0) {
  const pos = g.attributes.position,
    wave = Math.sin(Math.PI * t);
  for (let j = 0; j <= rows; j++) {
    const v = j / rows,
      z = (v - 0.5) * depth;
    const edge = Math.max(0, 0.13 - depth * Math.min(v, 1 - v));
    const length = width - 0.13 + Math.sqrt(0.13 ** 2 - edge ** 2);
    let x = 0,
      y = 0;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      if (i) {
        const s = (i - 0.5) / cols;
        const angle =
          Math.PI * t +
          wave *
            (1.28 * (s - 0.47) +
              0.38 * (v - 0.5) * s +
              0.24 * Math.sin(5 * s - 4 * t));
        x += (Math.cos(angle) * length) / cols;
        y += (Math.sin(angle) * length) / cols;
      }
      const arch =
        0.13 * (1 - Math.exp(-22 * u)) -
        0.09 * u +
        0.028 * u ** 9 +
        0.005 * Math.sin(10 * v + 3 * u) * u;
      const curl = lift * 0.27 * u ** 9 * v ** 6;
      pos.setXYZ(
        j * (cols + 1) + i,
        x,
        y + arch + curl + offset,
        z - wave * 0.16 * u * u * (v - 0.25),
      );
    }
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
}
