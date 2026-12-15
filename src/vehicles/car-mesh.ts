// Car model built from extruded profiles, plus suspension and wheel animation.
import * as T from 'three';
import { angDiff } from '../config';
import { Car } from '../state';
import { canvasTex, std, mat, part, box, lin } from '../core/materials';
import { addGlow } from '../core/look';
import { lowGeo } from '../core/lod';
import { getModels, Model } from '../core/assets';
import { paintKey, carMaterial } from './car-paint';
import { cls } from './classes';
import { bikeMesh } from './bike-mesh';
import { carLife } from './car-anim';

// side profile extruded across the width, with rounded edges
function hull(pts: number[][], width: number, bevel: number) {
  const s = new T.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) s.lineTo(p[0], p[1]);
  const make = (seg: number) => new T.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: seg }).translate(0, 0, -(width - bevel * 2) / 2);
  const g = make(3); lowGeo.set(g, make(1)); return g;
}
const bodyG = hull([[-21, 5], [-22, 9], [-21, 13], [-12, 14], [8, 13.6], [19, 11.5], [22, 8.5], [21, 5]], 23, 2);
const glassG = hull([[-14, 14], [-9, 20.5], [2, 20.8], [10, 14]], 19.5, 1);
const roofG = hull([[-9.5, 20.6], [-8, 21.6], [1, 21.8], [3, 20.8]], 18.5, .8);
const tire = new T.CylinderGeometry(5.2, 5.2, 4.4, 20), rim = new T.CylinderGeometry(2.9, 2.9, 4.7, 10);
lowGeo.set(tire, new T.CylinderGeometry(5.2, 5.2, 4.4, 8)); lowGeo.set(rim, new T.CylinderGeometry(2.9, 2.9, 4.7, 6));
const glassM = std({ color: '#1a2833', roughness: .05, metalness: .9, envMapIntensity: 1.6 });
const headM = addGlow(new T.MeshStandardMaterial({ color: 0xffffff, emissive: lin('#fff2c0'), emissiveIntensity: 1 }), .6, 4);
const tailM = new T.MeshStandardMaterial({ color: lin('#801510'), emissive: lin('#ff2a1a'), emissiveIntensity: .7 });
const blobG = new T.PlaneGeometry(54, 28);
let blobM: T.MeshBasicMaterial;
/** Headlight glow on the road ahead; daylight.ts fades it in after dark. */
export let beamM: T.MeshBasicMaterial;
const beamG = new T.PlaneGeometry(90, 40).translate(68, 0, 0);

/** Needs the renderer, so it runs after initRenderer. */
export function initCarMeshes() {
  blobM = new T.MeshBasicMaterial({
    transparent: true, depthWrite: false, map: canvasTex(64, 64, x => {
      const g = x.createRadialGradient(32, 32, 8, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.65)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    }),
  });
  beamM = new T.MeshBasicMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0, color: lin('#fff0cc'),
    polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -20, map: canvasTex(128, 64, x => {
      // a fan of light that is brightest just ahead of the bumper
      const g = x.createRadialGradient(0, 32, 4, 0, 32, 128); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo(0, 26); x.lineTo(128, 0); x.lineTo(128, 64); x.lineTo(0, 38); x.fill();
    }),
  });
  beamM.visible = false;
}

export function carMesh(c: Car) {
  const m = new T.Group(), paint = new T.MeshPhysicalMaterial({ color: lin(c.color), roughness: .35, metalness: .6, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.5 });
  const blob = new T.Mesh(blobG, blobM); blob.rotation.x = -Math.PI / 2; blob.position.y = .6; m.add(blob);
  const beam = new T.Mesh(beamG, beamM); beam.rotation.x = -Math.PI / 2; beam.position.y = .9; beam.renderOrder = 2; m.add(beam);
  const detail = new T.Group(), body = new T.Group(); m.add(detail); detail.add(body);
  if (c.kind === 'bike') return bikeMesh(m, c, detail, body, paint, beam);
  const cop = c.type === 'cop', all = cop && getModels('police').length ? getModels('police') : getModels('cars');
  // the models that fit the vehicle's class (any car if none do)
  const fit = cls(c).models, fits = fit ? all.filter(x => fit.test('/' + x.entry.file)) : [], models = fits.length ? fits : all;
  const pick = c.type === 'player' ? models.find(x => /sedan-sports/.test(x.entry.file)) : null; // the player's starting car is always the sports sedan
  if (models.length) return modelCar(m, c, pick || models[(Math.random() * models.length) | 0], detail, body, paint, !cop);
  const tail = tailM.clone(), wheels: T.Group[] = [], fronts: T.Group[] = [];
  for (const [g, x] of [[bodyG, paint], [glassG, glassM], [roofG, paint]] as [T.BufferGeometry, T.Material][]) part(body, g, x, 1, 1, 1, 0, 0, 0);
  box(body, 1.4, 7, 19, -4, 17.3, 0, paint);
  for (const x of [-13.5, 13.5]) for (const z of [-10.6, 10.6]) {
    const pivot = new T.Group(), spin = new T.Group(); pivot.position.set(x, 5.2, z); pivot.add(spin); detail.add(pivot); wheels.push(spin); if (x > 0) fronts.push(pivot);
    part(spin, tire, mat('#15161a', .9), 1, 1, 1, 0, 0, 0).rotation.x = Math.PI / 2; part(spin, rim, mat('#c9ced4', .25, .9), 1, 1, 1, 0, 0, 0).rotation.x = Math.PI / 2;
    for (const r of [0, 1.05, 2.1]) { const k = box(spin, .8, 5.4, .3, 0, 0, Math.sign(z) * 2.45, '#4a4f55'); k.rotation.z = r; k.userData.noBake = true; }
  }
  const heads: T.Mesh[] = [];
  for (const z of [-7, 7]) { heads.push(box(body, 1.2, 2.6, 5, 22.8, 10, z, headM)); box(body, 1.2, 2.6, 6, -23.2, 11, z, tail); }
  for (const z of [-12.6, 12.6]) box(body, 3, 2.2, 2.4, 7, 15, z, paint);
  box(body, 2, 3.4, 22, 21.6, 6, 0, '#1b1e22'); box(body, 2, 3.4, 22, -21.8, 6, 0, '#1b1e22'); box(body, .6, 2.4, 7, -23.4, 8, 0, '#e9e9e2');
  Object.assign(m.userData, { detail, body, tail, wheels, fronts, heads, beam, hoodX: 14, hoodY: 15, px: c.x, py: c.y, pa: c.a, ps: 0, brake: 0 });
  m.userData.paint = paint; return m;
}

/**
 * A car from a downloaded model. Its paint (a material named in the manifest, or else the body's main
 * palette colour) takes the car's colour. Nodes named wheel* spin, and front ones steer.
 */
function modelCar(m: T.Group, c: Car, model: Model, detail: T.Group, body: T.Group, paint: T.MeshPhysicalMaterial, recolour: boolean) {
  const copy = model.scene.clone(true), key = recolour && !model.entry.paint && !/taxi/.test(model.entry.file) ? paintKey(model.scene) : null;
  const swaps = new Map<T.Material, T.Material>(), wheelSwaps = new Map<T.Material, T.Material>(), wheels: T.Object3D[] = [], fronts: T.Object3D[] = [];
  const kh = realism(copy, model.entry.file);
  copy.traverse(o => {
    if (/^wheel/i.test(o.name) && !/^wheel/i.test(o.parent?.name || '')) { o.rotation.order = 'YXZ'; o.userData.axis = model.entry.axle || 'x'; wheels.push(o); if (/front/i.test(o.name)) fronts.push(o); }
    const mesh = o as T.Mesh; if (!mesh.isMesh) return;
    const onWheel = /^wheel/i.test(o.name) || /^wheel/i.test(o.parent?.name || ''), map = onWheel ? wheelSwaps : swaps;
    const swap = (x: T.Material) => {
      if (model.entry.paint) return x.name === model.entry.paint ? paint : x;
      if (!(x as T.MeshStandardMaterial).map) return x;
      return map.get(x) || map.set(x, carMaterial(x as T.MeshStandardMaterial, onWheel ? null : key, paint.color, onWheel)).get(x)!;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });
  body.add(copy);
  // head and tail lamps on the model's bumpers, so traffic lights up at night and brakes show
  const bb = new T.Box3().setFromObject(copy), tail = tailM.clone(), hy = bb.min.y + (bb.max.y - bb.min.y) * .36, zw = (bb.max.z - bb.min.z) * .32;
  const heads: T.Mesh[] = [];
  for (const z of [-zw, zw]) { heads.push(box(body, .8, 1.8, 4, bb.max.x + .1, hy, z, headM)); box(body, .8, 1.8, 4.6, bb.min.x - .1, hy + 1, z, tail); }
  Object.assign(m.userData, { detail, body, tail, wheels, fronts, heads, beam: m.children[1], hoodX: bb.max.x * .6, hoodY: bb.max.y * .8, px: c.x, py: c.y, pa: c.a, ps: 0, brake: 0, paint, bb, wheelR: 5.2 * kh });
  return m;
}

/**
 * The Kenney cars are toy-shaped: about 60% as wide as long, half as tall and on huge wheels. This slims
 * the body and lowers the roof (keeping the length), and shrinks the wheels to match, so they read as real
 * cars on the road. Trucks and vans keep more of their height. Returns the wheel scale.
 */
function realism(copy: T.Object3D, file: string) {
  const big = /truck|garbage|delivery|van/.test(file), kw = big ? .82 : .76, kh = big ? .86 : .74;
  const root = copy.children[0]; if (!root) return 1;
  for (const o of root.children) {
    if (/^wheel/i.test(o.name)) { o.scale.multiplyScalar(kh); o.position.x *= kw; o.position.y *= kh; }
    else { o.scale.x *= kw; o.scale.y *= kh; o.position.x *= kw; o.position.y *= kh; }
  }
  copy.updateMatrixWorld(true);
  return kh;
}

/** Spins wheels, steers front wheels, leans the body and lights brake lights. */
export function motion(c: Car, m: T.Object3D, dt: number) {
  const u = m.userData, dx = c.x - u.px, dy = c.y - u.py; u.px = c.x; u.py = c.y;
  let moved = dx * Math.cos(c.a) + dy * Math.sin(c.a); if (Math.abs(moved) > 40) moved = 0;
  const speed = moved / (dt || .016), turn = angDiff(c.a, u.pa) / (dt || .016); u.pa = c.a;
  const accel = (speed - u.ps) / (dt || .016); u.ps += (speed - u.ps) * .5;
  for (const w of u.wheels) w.rotation[w.userData.axis || 'z'] -= moved / (u.wheelR || 5.2);
  const steer = Math.max(-.5, Math.min(.5, turn * 22 / Math.max(40, Math.abs(speed)))); for (const f of u.fronts) f.rotation.y += (-steer - f.rotation.y) * .25;
  const k = Math.min(1, dt * 7);
  const lean = u.leanK || 1; // bikes lean into turns
  u.body.rotation.x += (Math.max(-.07 * lean, Math.min(.07 * lean, -turn * speed * .00011 * lean)) - u.body.rotation.x) * k;
  u.body.rotation.z += (Math.max(-.04, Math.min(.04, accel * .00012)) - u.body.rotation.z) * k;
  u.brake = accel < -60 ? .25 : Math.max(0, u.brake - dt); u.tail.emissiveIntensity = u.brake || Math.abs(speed) < 3 ? 2.2 : .55;
  // suspension: a knock (a crash, a ram, a hard stop) bounces the body on its springs and it settles
  if (u.by0 === undefined) { u.by0 = u.body.position.y; u.bob = 0; u.bobV = 0; u.lh = 0; }
  if ((c.hit || 0) > u.lh + .3) u.bobV -= 30; if (accel < -900) u.bobV -= 8; u.lh = c.hit || 0;
  const sdt = Math.min(dt, .033); u.bobV += (-u.bob * 160 - u.bobV * 9) * sdt; u.bob += u.bobV * sdt;
  u.body.position.y = u.by0 + Math.max(-1.6, Math.min(1.2, u.bob)) + (Math.abs(speed) > 60 ? Math.sin(performance.now() / 47 + c.x) * .06 : 0);
  carLife(c, m, dt, u.ps, accel);
}

/** A driver's door, swung open and shut over 0.6 s after Jo gets in or out. side: +1 or -1, which side of the car. */
export function swingDoor(m: T.Object3D, t: number, side: number) {
  const u = m.userData; if (!u.body) return;
  if (!u.door) {
    let bb: T.Box3 = u.bb; if (!bb) bb = new T.Box3().setFromObject(u.body.children[0] || u.body);
    const len = bb.max.x - bb.min.x, h = bb.max.y - bb.min.y, L = len * .27, pivot = new T.Group();
    const panel = new T.Mesh(new T.BoxGeometry(L, h * .36, .5), u.paint || mat('#888', .5));
    panel.position.set(-L / 2, 0, 0); pivot.add(panel); pivot.userData = { x: bb.min.x + len * .6, y: bb.min.y + h * .42, z: bb.max.z + .2, zmin: bb.min.z - .2 };
    pivot.visible = false; u.body.add(pivot); u.door = pivot;
  }
  const d = u.door, k = t / .6; d.visible = k >= 0 && k < 1;
  if (!d.visible) return;
  d.position.set(d.userData.x, d.userData.y, side > 0 ? d.userData.z : d.userData.zmin);
  d.rotation.y = side * Math.sin(k * Math.PI) * 1.05;
}
