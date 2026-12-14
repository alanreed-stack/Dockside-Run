// Small geometry builder: collect triangles, then make one mesh. Points are [x, height, y].
import * as T from 'three';
import { scene } from './scene';

export type P3 = [number, number, number];
export const UP: P3 = [0, 1, 0];
const cross = (a: P3, b: P3, c: P3): P3 => {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
};

export class Geo {
  p: number[] = []; uv: number[] = [];
  tri(a: P3, b: P3, c: P3, ua: number[] = [0, 0], ub: number[] = [0, 0], uc: number[] = [0, 0]) {
    this.p.push(...a, ...b, ...c); this.uv.push(...ua, ...ub, ...uc);
  }
  /** Quad a-b-c-d, counter-clockwise seen from the front. */
  quad(a: P3, b: P3, c: P3, d: P3, ua?: number[], ub?: number[], uc?: number[], ud?: number[]) {
    this.tri(a, b, c, ua, ub, uc); this.tri(a, c, d, ua, uc, ud);
  }
  /** Like tri/quad, but flips the winding so the face points along dir. */
  triF(dir: P3, a: P3, b: P3, c: P3, ua?: number[], ub?: number[], uc?: number[]) {
    const n = cross(a, b, c);
    if (n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] < 0) this.tri(a, c, b, ua, uc, ub); else this.tri(a, b, c, ua, ub, uc);
  }
  quadF(dir: P3, a: P3, b: P3, c: P3, d: P3, ua?: number[], ub?: number[], uc?: number[], ud?: number[]) {
    this.triF(dir, a, b, c, ua, ub, uc); this.triF(dir, a, c, d, ua, uc, ud);
  }
  /** Vertical wall a-b (bottom) to c-d (top) facing dir; keeps the texture readable from the front. */
  wallF(dir: P3, a: P3, b: P3, c: P3, d: P3, ua?: number[], ub?: number[], uc?: number[], ud?: number[]) {
    const n = cross(a, b, c);
    if (n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] < 0) this.quad(b, a, d, c, ua, ub, uc, ud); else this.quad(a, b, c, d, ua, ub, uc, ud);
  }
  get empty() { return this.p.length === 0; }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
  /** Adds the mesh to the scene (nothing if empty). */
  add(m: T.Material, shadow = true) {
    if (this.empty) return null;
    const o = new T.Mesh(this.geometry(), m); o.receiveShadow = true; o.castShadow = shadow; scene.add(o); return o;
  }
}

/** One Geo per map chunk, so far-away chunks get culled. */
export class ChunkedGeo {
  chunks = new Map<string, Geo>();
  constructor(public size = 1000) {}
  at(x: number, y: number) {
    const k = `${Math.floor(x / this.size)},${Math.floor(y / this.size)}`;
    let g = this.chunks.get(k); if (!g) { g = new Geo(); this.chunks.set(k, g); } return g;
  }
  add(m: T.Material, shadow = true) { const out: T.Mesh[] = []; for (const g of this.chunks.values()) { const o = g.add(m, shadow); if (o) out.push(o); } return out; }
}
