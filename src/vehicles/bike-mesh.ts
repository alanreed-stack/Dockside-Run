// A code-built motorbike in the same low-poly style as the car kit: two spoked wheels, a painted tank and
// fairing, a seat, bars and lamps. Its userData matches carMesh's so motion() and damageCar() drive it too;
// leanK makes it lean far harder into turns than a car rolls.
import * as T from 'three';
import { Car } from '../state';
import { box, mat, lin } from '../core/materials';
import { addGlow } from '../core/look';

const tyre = new T.TorusGeometry(4.2, 1.5, 8, 18), hub = new T.CylinderGeometry(1.4, 1.4, 1.6, 8).rotateX(Math.PI / 2);
const headM = addGlow(new T.MeshStandardMaterial({ color: 0xffffff, emissive: lin('#fff2c0'), emissiveIntensity: 1 }), .6, 4);
const tailM = new T.MeshStandardMaterial({ color: lin('#801510'), emissive: lin('#ff2a1a'), emissiveIntensity: .7 });

export function bikeMesh(m: T.Group, c: Car, detail: T.Group, body: T.Group, paint: T.Material, beam: T.Mesh) {
  const dark = mat('#1d1f23', .6, .3), chrome = mat('#c9ced4', .25, .9), wheels: T.Object3D[] = [], fronts: T.Object3D[] = [];
  for (const [x, front] of [[12, true], [-11, false]] as [number, boolean][]) {
    const pivot = new T.Group(); pivot.position.set(x, 5.7, 0); body.add(pivot);
    const spin = new T.Group(); pivot.add(spin); spin.userData.axis = 'z'; wheels.push(spin); if (front) fronts.push(pivot);
    spin.add(new T.Mesh(tyre, mat('#15161a', .9))); spin.add(new T.Mesh(hub, chrome));
    for (const r of [0, 1.05, 2.1]) { const k = box(spin, .5, 7, .4, 0, 0, 0, '#8d939a'); k.rotation.z = r; k.userData.noBake = true; }
  }
  // frame, engine, tank, seat, tail
  box(body, 20, 2, 2.4, 0, 8.5, 0, dark); box(body, 7, 6, 5, -1, 8.5, 0, mat('#3a3d42', .4, .7));
  box(body, 9, 4.2, 6.4, 3.5, 13, 0, paint); box(body, 10, 1.8, 5.4, -5.5, 12.6, 0, mat('#121315', .8));
  box(body, 5, 2.4, 4.4, -11.5, 13, 0, paint); box(body, 12, 1.2, 1.2, -9, 7, 2.2, chrome);
  // forks, fairing, bars, lamps
  const fork = box(body, 1, 10, 3.6, 11, 10, 0, chrome); fork.rotation.z = .35;
  box(body, 4, 5, 6.8, 9.5, 15, 0, paint);
  box(body, 1, 1, 13, 7.6, 18, 0, dark);
  const heads = [box(body, 1, 2.2, 3, 11.8, 14.5, 0, headM)], tail = tailM.clone(); box(body, .8, 1.4, 3, -14.2, 13.4, 0, tail);
  body.scale.setScalar(1.3); // chunky, to match the big-headed people
  Object.assign(m.userData, { detail, body, tail, wheels, fronts, heads, beam, hoodX: 2, hoodY: 11, leanK: 5, seat: 14, px: c.x, py: c.y, pa: c.a, ps: 0, brake: 0, paint });
  return m;
}
