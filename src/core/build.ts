import * as T from 'three';
import { scene } from './scene';

/** Instanced scenery. Each entry is [x, y, z, sx, sy, sz, rotY]. */
export type Inst = number[];
export function many(geo: T.BufferGeometry, m: T.Material, list: Inst[], cast = true) {
  if (!list.length) return;
  const o = new T.InstancedMesh(geo, m, list.length), d = new T.Object3D();
  list.forEach((p, i) => { d.position.set(p[0], p[1], p[2]); d.scale.set(p[3], p[4], p[5]); d.rotation.set(0, p[6] || 0, 0); d.updateMatrix(); o.setMatrixAt(i, d.matrix); });
  o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; scene.add(o);
}

/** Like many(), but split into map chunks with their own bounds so off-screen chunks are skipped. */
export function manyChunked(geo: T.BufferGeometry, m: T.Material, list: Inst[], cast = true, size = 1000) {
  const made: T.InstancedMesh[] = [];
  const groups = new Map<string, Inst[]>();
  for (const p of list) { const k = `${Math.floor(p[0] / size)},${Math.floor(p[2] / size)}`; (groups.get(k) || groups.set(k, []).get(k)).push(p); }
  const d = new T.Object3D();
  for (const [k, items] of groups) {
    const [i, j] = k.split(',').map(Number), g = geo.clone();
    g.boundingSphere = new T.Sphere(new T.Vector3((i + .5) * size, 40, (j + .5) * size), size * .75 + 120);
    const o = new T.InstancedMesh(g, m, items.length);
    items.forEach((p, n) => { d.position.set(p[0], p[1], p[2]); d.scale.set(p[3], p[4], p[5]); d.rotation.set(0, p[6] || 0, 0); d.updateMatrix(); o.setMatrixAt(n, d.matrix); });
    o.castShadow = cast; o.receiveShadow = true; scene.add(o); made.push(o);
  }
  return made;
}
