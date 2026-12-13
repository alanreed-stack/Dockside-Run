// Level of detail: far away, a jointed person or car is swapped for a baked copy with one mesh per material.
// That turns 30-50 draw calls per object into 6-10, and people also get lower-polygon parts.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** High-detail geometry -> cheaper stand-in used when baking. */
export const lowGeo = new Map<T.BufferGeometry, T.BufferGeometry>();

const inv = new T.Matrix4(), rel = new T.Matrix4();

/** Bakes every visible mesh under root (except those marked userData.noBake) into one mesh per material. */
export function bake(root: T.Object3D, shadows = true) {
  root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert();
  const byMat = new Map<T.Material, T.BufferGeometry[]>();
  root.traverse(o => {
    if (!(o as T.Mesh).isMesh || o.userData.noBake || !o.visible) return;
    const mesh = o as T.Mesh, src = lowGeo.get(mesh.geometry) || mesh.geometry;
    let g = src.index ? src.toNonIndexed() : src.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    rel.multiplyMatrices(inv, mesh.matrixWorld); g.applyMatrix4(rel);
    const m = mesh.material as T.Material; (byMat.get(m) || byMat.set(m, []).get(m)).push(g);
  });
  const out = new T.Group();
  for (const [m, list] of byMat) {
    const g = mergeGeometries(list, false); list.forEach(x => x.dispose()); if (!g) continue;
    const o = new T.Mesh(g, m); o.castShadow = shadows; o.receiveShadow = true; out.add(o);
  }
  return out;
}

/**
 * Shows the detailed or the baked version of an object by distance.
 * detail holds the detailed parts; the baked copy is made the first time it is needed.
 */
export function lodSwap(m: T.Object3D, detail: T.Object3D, dist: number, near: number, shadows = true) {
  const u = m.userData, far = dist > near;
  if (far && !u.low) { const show = detail.visible; detail.visible = true; u.low = bake(detail, shadows); detail.visible = show; u.low.matrix.copy(detail.matrix); u.low.matrixAutoUpdate = false; detail.parent!.add(u.low); }
  detail.visible = !far; if (u.low) u.low.visible = far;
}
