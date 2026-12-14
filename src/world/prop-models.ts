// Street props from downloaded models (lamps, hydrants, benches, trash cans, utility boxes).
// Each map chunk has two versions: the models, shown near the camera, and the cheap shapes drawn in code,
// shown farther out. That keeps the triangle count low enough for phones while close-ups look real.
import * as T from 'three';
import { scene } from '../core/scene';
import { getModels, Model } from '../core/assets';
import { settings } from '../core/settings';

export const CHUNK = 1000;
interface Chunk { x: number; z: number; near: T.Object3D[]; far: T.Object3D[]; shown?: boolean }
const chunks = new Map<string, Chunk>();

function chunkAt(x: number, z: number) {
  const i = Math.floor(x / CHUNK), j = Math.floor(z / CHUNK), k = i + ',' + j;
  let c = chunks.get(k);
  if (!c) chunks.set(k, c = { x: (i + .5) * CHUNK, z: (j + .5) * CHUNK, near: [], far: [] });
  return c;
}

/** The downloaded model for a prop kind, if there is one. */
export const propModel = (kind: string): Model | undefined => getModels(kind)[0];

/** Places copies of a model, one per entry [x, y, z, rotY], as instanced meshes per chunk. */
export function placeModel(model: Model, list: number[][], cast = true) {
  const groups = new Map<Chunk, number[][]>();
  for (const p of list) { const c = chunkAt(p[0], p[2]); (groups.get(c) || groups.set(c, []).get(c)!).push(p); }
  model.scene.updateMatrixWorld(true);
  const d = new T.Object3D();
  for (const [c, items] of groups) {
    model.scene.traverse(o => {
      const mesh = o as T.Mesh; if (!mesh.isMesh) return;
      const im = new T.InstancedMesh(mesh.geometry, mesh.material, items.length);
      items.forEach((p, n) => { d.position.set(p[0], p[1], p[2]); d.rotation.set(0, p[3] || 0, 0); d.updateMatrix(); im.setMatrixAt(n, d.matrix.multiply(mesh.matrixWorld)); });
      im.computeBoundingSphere(); im.castShadow = cast; im.receiveShadow = true; im.visible = false;
      scene.add(im); c.near.push(im);
    });
  }
}

/** Registers code-drawn stand-ins (made with manyChunked at CHUNK size) as the far version of their chunk. */
export function farVersion(meshes: T.InstancedMesh[]) {
  for (const m of meshes) { const s = m.geometry.boundingSphere!.center; chunkAt(s.x, s.z).far.push(m); }
}

/** Registers any object as the near (detailed) or far version of the chunk holding (x, z). */
export function chunkVersion(o: T.Object3D, x: number, z: number, near: boolean) {
  const c = chunkAt(x, z); if (near) { o.visible = false; c.near.push(o); } else c.far.push(o);
}

/** Every frame: models near the camera, code shapes beyond. */
export function updatePropLod(cx: number, cz: number) {
  const r = Math.min(600, settings.gfx.draw * .2) + CHUNK * .7;
  for (const c of chunks.values()) {
    if (!c.near.length) continue;
    const near = Math.hypot(c.x - cx, c.z - cz) < r;
    if (near === c.shown) continue;
    c.shown = near;
    for (const o of c.near) o.visible = near;
    for (const o of c.far) o.visible = !near;
  }
}
