import {
  BufferGeometry,
  BufferAttribute,
  DynamicDrawUsage,
  Vector3,
  Quaternion,
} from "three";
import { paths, route } from "./paths";

// Closed cross-section with two gently bowed faces and rolled selvedges.
function profile(divisions: number) {
  const ring: number[][] = [];
  for (const side of [1, -1]) {
    for (let j = 0; j <= divisions; j++) {
      const x = (2 * j) / divisions - 1;
      ring.push([side * x * 0.463, side * (0.037 + 0.022 * (1 - x * x))]);
    }
    for (let j = 1; j < 4; j++) {
      const theta = (j * Math.PI) / 4;
      ring.push([
        side * (0.463 + 0.037 * Math.sin(theta)),
        side * 0.037 * Math.cos(theta),
      ]);
    }
  }
  return ring;
}

export class Ribbon {
  readonly geometry = new BufferGeometry();
  private readonly ring: number[][];
  private readonly targets: Float32Array[];
  private readonly source: Float32Array;
  private readonly current: Float32Array;
  private readonly clearance: Float32Array;
  private readonly position: BufferAttribute;
  private readonly t = new Vector3();
  private readonly last = new Vector3();
  private readonly axis = new Vector3();
  private readonly normal = new Vector3();
  private readonly rotation = new Quaternion();
  private dest = -1;
  private elapsed = 0;
  private readonly offset: Float32Array;
  constructor(
    private readonly count: number,
    small: boolean,
  ) {
    this.clearance = new Float32Array(count + 1);
    this.offset = new Float32Array((count + 1) * 3);
    this.ring = profile(small ? 6 : 10);
    const size = this.ring.length;
    this.targets = paths(count);
    this.source = this.targets[0].slice();
    this.current = this.source.slice();
    const n = (count + 1) * size;
    this.position = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(
      DynamicDrawUsage,
    );
    const uv = new BufferAttribute(new Float32Array(n * 2), 2);
    const indices: number[] = [];
    for (let i = 0; i <= count; i++) {
      const u = i / count;
      this.current.set(
        [
          4.4 * u - 2.2,
          0.14 + 0.68 * Math.sin(u * 6.28),
          0.56 * Math.cos(u * 6.28),
          0.31,
          0.67 * Math.sin(7 * u),
        ],
        i * 5,
      );
      for (let j = 0; j < size; j++) {
        const a = i * size + j,
          b = i * size + ((j + 1) % size);
        uv.setXY(a, u, this.ring[j][0] + 0.5);
        if (i < count) indices.push(a, a + size, b, b, a + size, b + size);
      }
    }
    const end = count * size;
    for (let j = 1; j < size - 1; j++)
      indices.push(0, j, j + 1, end, end + j + 1, end + j);
    this.geometry.setIndex(indices);
    this.geometry.setAttribute("position", this.position);
    this.geometry.setAttribute("uv", uv);
    this.write();
  }
  update(index: number, dt: number, reduced: boolean) {
    if (index !== this.dest) {
      this.source.set(this.current);
      route(this.dest, index, this.offset);
      // A redirected transition begins at the exact displayed centerline.
      if (this.elapsed < 1 && this.dest >= 0) {
        const attenuation = this.elapsed * this.elapsed;
        for (let j = 0; j < this.offset.length; j++)
          this.offset[j] *= attenuation;
      }
      this.dest = index;
      this.elapsed = 0;
    } else if (this.elapsed === 1) return false;
    this.elapsed = reduced ? 1 : Math.min(1, this.elapsed + dt / 1.55);
    const t = this.elapsed,
      blend = t * t * (3 - 2 * t),
      open = Math.sin(Math.PI * blend);
    const target = this.targets[index],
      points = this.current;
    for (let i = 0; i <= this.count; i++) {
      const k = 5 * i,
        u = i / this.count;
      for (let a = 0; a < 5; a++)
        points[k + a] =
          this.source[k + a] * (1 - blend) + target[k + a] * blend;
      if (t < 1) {
        points[k] += open * this.offset[3 * i];
        points[k + 1] += open * (0.26 + this.offset[3 * i + 1]);
        points[k + 2] += open * this.offset[3 * i + 2];
        points[k + 3] *= 1 - 0.28 * open;
        points[k + 4] += 0.36 * open * Math.sin(2 * Math.PI * u);
      }
    }
    this.write();
    return t < 1;
  }
  // Let the strip taper through close passes instead of pushing one
  // face through another. Propagate each limit along both sides of the fold.
  private limitWidth() {
    const { current: p, count, clearance: w } = this;
    for (let i = 0; i <= count; i++) w[i] = p[i * 5 + 3];
    const gap = Math.ceil(count * 0.072);
    for (let i = 0; i <= count - gap; i++) {
      const a = i * 5;
      for (let j = i + gap; j <= count; j++) {
        const b = j * 5;
        const x = p[a] - p[b],
          y = p[a + 1] - p[b + 1],
          z = p[a + 2] - p[b + 2];
        const d = x * x + y * y + z * z;
        if (d > 0.33) continue;
        const cap = Math.max(0.013, 0.93 * Math.sqrt(d));
        w[i] = Math.min(w[i], cap);
        w[j] = Math.min(w[j], cap);
      }
    }
    const slope = 6 / count;
    for (let i = 1; i <= count; i++) w[i] = Math.min(w[i], w[i - 1] + slope);
    for (let i = count - 1; i >= 0; i--)
      w[i] = Math.min(w[i], w[i + 1] + slope);
  }
  private write() {
    this.limitWidth();
    // Preserve a small air gap above the top of the plinth (-2.08) even
    // when two different low arcs overlap midway through a transition.
    let low = 0;
    for (let i = 0; i <= this.count; i++)
      low = Math.min(low, this.current[5 * i + 1] - this.clearance[i] * 0.51);
    const rise = Math.max(0, -1.99 - low);
    const {
      current: p,
      t,
      last,
      axis,
      normal,
      rotation,
      ring,
      position,
    } = this;
    for (let i = 0; i <= this.count; i++) {
      const k = 5 * i,
        a = k ? k - 5 : k,
        b = i < this.count ? k + 5 : k;
      t.set(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]).normalize();
      if (t.lengthSq() < 0.5) t.copy(last);
      // Transport the prior width vector by the minimum rotation between tangents.
      if (!i) axis.set(-t.y, t.x, 0).normalize();
      else axis.applyQuaternion(rotation.setFromUnitVectors(last, t));
      normal.crossVectors(t, axis).normalize();
      axis.crossVectors(normal, t).normalize();
      last.copy(t);
      const twist = p[k + 4],
        cos = Math.cos(twist) * this.clearance[i],
        sin = Math.sin(twist) * this.clearance[i];
      for (let j = 0; j < ring.length; j++) {
        const x = ring[j][0],
          y = ring[j][1],
          u = x * cos - y * sin,
          v = x * sin + y * cos;
        position.setXYZ(
          i * ring.length + j,
          p[k] + axis.x * u + normal.x * v,
          p[k + 1] + rise + axis.y * u + normal.y * v,
          p[k + 2] + axis.z * u + normal.z * v,
        );
      }
    }
    position.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }
}
