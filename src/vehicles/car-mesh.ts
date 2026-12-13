// Car model built from extruded profiles, plus suspension and wheel animation.
import * as T from 'three';
import { angDiff } from '../config';
import { Car } from '../state';
import { canvasTex, std, mat, part, box, lin } from '../core/materials';

// side profile extruded across the width, with rounded edges
function hull(pts: number[][], width: number, bevel: number) {
  const s = new T.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) s.lineTo(p[0], p[1]);
  const g = new T.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3 }); g.translate(0, 0, -(width - bevel * 2) / 2); return g;
}
const bodyG = hull([[-21, 5], [-22, 9], [-21, 13], [-12, 14], [8, 13.6], [19, 11.5], [22, 8.5], [21, 5]], 23, 2);
const glassG = hull([[-14, 14], [-9, 20.5], [2, 20.8], [10, 14]], 19.5, 1);
const roofG = hull([[-9.5, 20.6], [-8, 21.6], [1, 21.8], [3, 20.8]], 18.5, .8);
const tire = new T.CylinderGeometry(5.2, 5.2, 4.4, 20), rim = new T.CylinderGeometry(2.9, 2.9, 4.7, 10);
const glassM = std({ color: '#1a2833', roughness: .05, metalness: .9, envMapIntensity: 1.6 });
const headM = new T.MeshStandardMaterial({ color: 0xffffff, emissive: lin('#fff2c0'), emissiveIntensity: 1 });
const tailM = new T.MeshStandardMaterial({ color: lin('#801510'), emissive: lin('#ff2a1a'), emissiveIntensity: .7 });
const blobG = new T.PlaneGeometry(56, 34);
let blobM: T.MeshBasicMaterial;

/** Needs the renderer, so it runs after initRenderer. */
export function initCarMeshes() {
  blobM = new T.MeshBasicMaterial({
    transparent: true, depthWrite: false, map: canvasTex(64, 64, x => {
      const g = x.createRadialGradient(32, 32, 8, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.65)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    }),
  });
}

export function carMesh(c: Car) {
  const m = new T.Group(), paint = new T.MeshPhysicalMaterial({ color: lin(c.color), roughness: .35, metalness: .6, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.5 });
  const blob = new T.Mesh(blobG, blobM); blob.rotation.x = -Math.PI / 2; blob.position.y = .6; m.add(blob);
  const body = new T.Group(); m.add(body); const tail = tailM.clone(), wheels: T.Group[] = [], fronts: T.Group[] = [];
  for (const [g, x] of [[bodyG, paint], [glassG, glassM], [roofG, paint]] as [T.BufferGeometry, T.Material][]) part(body, g, x, 1, 1, 1, 0, 0, 0);
  box(body, 1.4, 7, 19, -4, 17.3, 0, paint);
  for (const x of [-13.5, 13.5]) for (const z of [-10.6, 10.6]) {
    const pivot = new T.Group(), spin = new T.Group(); pivot.position.set(x, 5.2, z); pivot.add(spin); m.add(pivot); wheels.push(spin); if (x > 0) fronts.push(pivot);
    part(spin, tire, mat('#15161a', .9), 1, 1, 1, 0, 0, 0).rotation.x = Math.PI / 2; part(spin, rim, mat('#c9ced4', .25, .9), 1, 1, 1, 0, 0, 0).rotation.x = Math.PI / 2;
    for (const r of [0, 1.05, 2.1]) box(spin, .8, 5.4, .3, 0, 0, Math.sign(z) * 2.45, '#4a4f55').rotation.z = r;
  }
  for (const z of [-7, 7]) { box(body, 1.2, 2.6, 5, 22.8, 10, z, headM); box(body, 1.2, 2.6, 6, -23.2, 11, z, tail); }
  for (const z of [-12.6, 12.6]) box(body, 3, 2.2, 2.4, 7, 15, z, paint);
  box(body, 2, 3.4, 22, 21.6, 6, 0, '#1b1e22'); box(body, 2, 3.4, 22, -21.8, 6, 0, '#1b1e22'); box(body, .6, 2.4, 7, -23.4, 8, 0, '#e9e9e2');
  Object.assign(m.userData, { body, tail, wheels, fronts, px: c.x, py: c.y, pa: c.a, ps: 0, brake: 0 });
  m.userData.paint = paint; return m;
}

/** Spins wheels, steers front wheels, leans the body and lights brake lights. */
export function motion(c: Car, m: T.Object3D, dt: number) {
  const u = m.userData, dx = c.x - u.px, dy = c.y - u.py; u.px = c.x; u.py = c.y;
  let moved = dx * Math.cos(c.a) + dy * Math.sin(c.a); if (Math.abs(moved) > 40) moved = 0;
  const speed = moved / (dt || .016), turn = angDiff(c.a, u.pa) / (dt || .016); u.pa = c.a;
  const accel = (speed - u.ps) / (dt || .016); u.ps += (speed - u.ps) * .5;
  for (const w of u.wheels) w.rotation.z -= moved / 5.2;
  const steer = Math.max(-.5, Math.min(.5, turn * 22 / Math.max(40, Math.abs(speed)))); for (const f of u.fronts) f.rotation.y += (-steer - f.rotation.y) * .25;
  const k = Math.min(1, dt * 7);
  u.body.rotation.x += (Math.max(-.07, Math.min(.07, -turn * speed * .00011)) - u.body.rotation.x) * k;
  u.body.rotation.z += (Math.max(-.04, Math.min(.04, accel * .00012)) - u.body.rotation.z) * k;
  u.brake = accel < -60 ? .25 : Math.max(0, u.brake - dt); u.tail.emissiveIntensity = u.brake || Math.abs(speed) < 3 ? 2.2 : .55;
}
