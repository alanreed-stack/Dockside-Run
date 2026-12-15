// A food truck's look: a lit name board on the roof and a striped awning over the serving window.
import * as T from 'three';
import { canvasTex, box } from '../core/materials';
import { addGlow } from '../core/look';
import { TRUCKS, truckSpots } from '../world/events';

const signs = new Map<number, T.Material>();
function signMat(i: number) {
  if (signs.has(i)) return signs.get(i)!;
  const t = TRUCKS[i], map = canvasTex(512, 96, x => {
    x.fillStyle = '#16120f'; x.fillRect(0, 0, 512, 96); x.strokeStyle = t.ac; x.lineWidth = 6; x.strokeRect(6, 6, 500, 84);
    x.fillStyle = t.ac; x.shadowColor = t.ac; x.shadowBlur = 14; x.font = '900 46px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(t.name, 256, 50, 480);
  });
  const m = addGlow(new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, roughness: .4 }), .35, 2.2); signs.set(i, m); return m;
}
let stripes: T.Material | null = null;

/** Adds the food truck parts to a car mesh, once. */
export function dressTruck(m: T.Object3D, i: number) {
  const u = m.userData; if (u.truck) return; u.truck = true;
  const body: T.Object3D = u.body || m, bb: T.Box3 = u.bb || new T.Box3(new T.Vector3(-23, 0, -12), new T.Vector3(23, 18, 12));
  const len = bb.max.x - bb.min.x, cx = (bb.max.x + bb.min.x) / 2, side = truckSpots[i]?.side || 1, zw = side > 0 ? bb.max.z : bb.min.z;
  box(body, len * .72, 7, 1.2, cx - len * .05, bb.max.y + 4.5, 0, signMat(i));
  box(body, 1.4, 4, 1.4, cx - len * .3, bb.max.y + 1, 0, '#2a2a2a'); box(body, 1.4, 4, 1.4, cx + len * .2, bb.max.y + 1, 0, '#2a2a2a');
  stripes ||= new T.MeshStandardMaterial({ roughness: .8, map: canvasTex(64, 16, x => { for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? '#f4efe3' : TRUCKS[i].ac; x.fillRect(k * 8, 0, 8, 16); } }) });
  const aw = box(body, len * .5, .6, 8, cx, bb.max.y * .78, zw + side * 4, stripes); aw.rotation.x = side * .28;
}
