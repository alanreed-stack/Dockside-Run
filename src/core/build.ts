import * as T from 'three';
import { scene } from './scene';

/** Flat textured ground patch. */
export function ground(w: number, d: number, x: number, z: number, y: number, tex: T.Texture, unitSize: number, rough: number, relief?: T.Texture) {
  const t = tex.clone(); t.needsUpdate = true; t.repeat.set(w / unitSize, d / unitSize); let bm: T.Texture | null = null;
  if (relief) { bm = relief.clone(); bm.needsUpdate = true; bm.repeat.copy(t.repeat); }
  const o = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({ map: t, roughness: rough, bumpMap: bm, bumpScale: .8 }));
  o.rotation.x = -Math.PI / 2; o.position.set(x + w / 2, y, z + d / 2); o.receiveShadow = true; scene.add(o);
}

/** Instanced scenery. Each entry is [x, y, z, sx, sy, sz, rotY]. */
export type Inst = number[];
export function many(geo: T.BufferGeometry, m: T.Material, list: Inst[], cast = true) {
  const o = new T.InstancedMesh(geo, m, list.length), d = new T.Object3D();
  list.forEach((p, i) => { d.position.set(p[0], p[1], p[2]); d.scale.set(p[3], p[4], p[5]); d.rotation.set(0, p[6] || 0, 0); d.updateMatrix(); o.setMatrixAt(i, d.matrix); });
  o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; scene.add(o);
}
