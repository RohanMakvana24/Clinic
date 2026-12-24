import { CatmullRomCurve3, Vector3 } from "three";
type Point = [number, number, number];
// Successive crossings pass in front of or behind one another in depth.
const heart: Point[] = [
  [0.48, -1.62, 0.67],
  [-0.75, -0.87, 0.45],
  [-1.92, 0.36, 0.07],
  [-2, 1.3, -0.22],
  [-1.45, 1.95, -0.36],
  [-0.68, 1.9, -0.22],
  [0.04, 1.2, 0.06],
  [0.86, 2, 0.33],
  [1.78, 1.92, 0.3],
  [2.17, 1.14, 0.03],
  [1.95, 0.22, -0.39],
  [0.94, -0.8, -0.61],
  [-0.5, -1.76, -0.45],
];
const people: Point[] = [
  [-2.38, -1.27, 0.2],
  [-2.22, -0.49, 0.39],
  [-1.69, 0.02, 0.34],
  [-0.95, 0.53, 0.27],
  [-0.57, 1.17, 0.22],
  [-0.75, 1.83, 0.12],
  [-1.36, 1.97, -0.19],
  [-1.74, 1.34, -0.45],
  [-1.46, 0.63, -0.52],
  [-0.56, -0.24, -0.35],
  [0.04, -1.36, 0.03],
  [0.67, -0.23, 0.47],
  [1.6, 0.65, 0.54],
  [1.78, 1.33, 0.36],
  [1.42, 1.92, 0.04],
  [0.8, 1.86, -0.24],
  [0.54, 1.2, -0.38],
  [0.95, 0.53, -0.47],
  [1.81, -0.07, -0.42],
  [2.21, -0.61, -0.16],
  [2.31, -1.28, 0.22],
];
const infinity: Point[] = Array.from({ length: 33 }, (_, i) => {
  const a = (i / 32 - 0.5) * Math.PI * 2.028;
  return [
    2.41 * Math.sin(a),
    0.18 + 1.24 * Math.sin(2 * a),
    0.76 * Math.cos(a) +
      0.25 * Math.sin(a) +
      0.31 * (i === 0 ? 1 : i === 32 ? -1 : 0),
  ];
});
const brand: Point[] = [
  [-1.68, -1.53, -0.1],
  [-0.97, 0.05, -0.21],
  [-0.25, 1.64, -0.08],
  [0.03, 1.9, 0],
  [0.33, 1.61, 0.09],
  [1.22, -0.37, -0.13],
  [1.71, -1.29, -0.23],
  [1.97, -1.43, -0.26],
  [2.15, -1.11, -0.31],
  [1.84, -0.83, -0.45],
  [1.19, -0.93, -0.75],
  [-0.53, -1.28, -0.82],
  [-1.95, -1.36, -0.61],
  [-2.24, -1.23, -0.26],
  [-1.96, -0.98, 0.18],
  [-0.93, -0.73, 0.53],
  [0.61, -0.31, 0.73],
  [1.67, 0.24, 0.6],
  [1.91, 0.81, 0.34],
  [1.44, 1.14, 0.15],
];
export function paths(segments: number) {
  return [heart, people, infinity, brand].map((list, index) => {
    const curve = new CatmullRomCurve3(
      list.map(([x, y, z]) => new Vector3(x, y, z)),
    );
    curve.arcLengthDivisions = 1000;
    const points = curve.getSpacedPoints(segments);
    const values = new Float32Array((segments + 1) * 5);
    points.forEach((p, i) => {
      const u = i / segments;
      p.toArray(values, 5 * i);
      values[5 * i + 3] =
        [0.39, 0.244, 0.438, 0.375][index] *
        (1 - 0.19 * Math.cos(2 * Math.PI * u));
      values[5 * i + 4] =
        0.84 * Math.sin(u * Math.PI * [4, 5, 4, 6][index] + 0.44) +
        0.21 * Math.sin(u * 19);
    });
    return values;
  });
}

// Offsets for adjacent and direct jumps. Each axis is specified by a ramp
// and up to three sine/cosine pairs along the strand. Tuned for clearance between
// folds; reverse trips use the same spatial route. Zero denotes the entrance.
const offsets: Record<number, number[][]> = {
  1: [
    [0.36, 0.68, -0.87, -0.78, 0.2],
    [0.92, 0.05, -0.41, -0.13, 0.52],
    [0.24, 0.05, -0.35, 1.78, -0.2],
  ],
  12: [
    [0.09, 0.06, 0, 0.03, -0],
    [-0.04, -0.03, -0.01, -0, -0.01],
    [-0.05, -0.03, 0, -0.02, -0.07],
  ],
  13: [
    [-0.17, -0.11, 0.01, 0.31, -0.03],
    [-0.1, -0.08, -0.02, -0.09, -0],
    [-0.19, -0.13, -0.02, -0.13, 0.76],
  ],
  14: [
    [0.11, -0.9, -0.41, 0.37, 0.05],
    [0.15, 0.6, 0.19, 0.24, 0.79],
    [0.2, -0.38, 0.46, -1.16, 0.1],
  ],
  23: [
    [0.47, 0.35, 0, 0.32, -0.12],
    [-0.07, -0.06, 0, 0.37, 0.09],
    [0.06, 0.05, 0.36, 0.04, 0.38],
  ],
  24: [
    [0.08, 0.12, -0.05, -0.4, -0.2, -0.16, 0.31],
    [-1.21, -0.03, 0.13, -0.84, 0.91, 0.23, -0.55],
    [-0.68, -0.13, 0.44, 0.4, -1.29, 0.02, -0.06],
  ],
  34: [
    [0.51, 0.63, 0.41, 0.2, 0.76],
    [0.01, -0.06, 1.12, 0, -0],
    [0.47, -0.23, 0.34, -0.74, -0.91],
  ],
  4: [
    [0.03, 0.07, 0.38, -0.1, -0.08],
    [-0.02, 0.3, 0.38, -0.05, 0.35],
    [0.04, 0.21, -0.19, -0.33, -0.48],
  ],
};
export function route(from: number, to: number, buffer: Float32Array) {
  const waves = offsets[10 * (Math.min(from, to) + 1) + Math.max(from, to) + 1];
  const count = buffer.length / 3 - 1;
  for (let i = 0; i <= count; i++) {
    const u = i / count,
      a = u * 2 * Math.PI;
    for (let j = 0; j < 3; j++) {
      const w = waves?.[j];
      buffer[3 * i + j] = w
        ? w[0] * (2 * u - 1) +
          w[1] * Math.sin(a) +
          w[2] * Math.cos(a) +
          w[3] * Math.sin(2 * a) +
          w[4] * Math.cos(2 * a) +
          (w[5] ?? 0) * Math.sin(3 * a) +
          (w[6] ?? 0) * Math.cos(3 * a)
        : 0;
    }
  }
}
