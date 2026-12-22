// Per-frame drawing: syncs meshes to game objects, moves the camera, then renders.
import { RIFLE } from './combat/arsenal';
import * as T from 'three';
import { drawExhaust } from './vehicles/car-anim';
import { dressTruck } from './vehicles/truck-dress';
import { tickBillboards } from './world/billboards';
import { takePhoto } from './ui/camera';
import { tickPeaches } from './world/peaches';
import { drawDrops } from './world/dropped-cash';
import { reduced } from './ui/access';
import { drawTrains, ride } from './vehicles/train';
import { RX, railH } from './world/rail';
import { tickWind } from './world/props';
import { wx } from './core/look';
import { angDiff } from './config';
import { S, Car, Ped } from './state';
import { damageCar, drawSmoke } from './vehicles/damage-view';
import { drawHeli } from './police/heli-view';
import { camera } from './core/renderer';
import { scene, sky, sun, sunDir } from './core/scene';
import { box } from './core/materials';
import { render } from './core/post';
import { solid } from './world/collision';
import { heightAt } from './world/roadgraph';
import { terrainH } from './world/terrain';
import { paintLights } from './world/traffic-lights';
import { carMesh, motion, swingDoor } from './vehicles/car-mesh';
import { tyres } from './vehicles/tyres';
import { personMesh, walk } from './characters/person-mesh';
import { drawCombat, pose } from './combat/combat-view';
import { drawMarker } from './missions/marker';
import { sound } from './audio/sound';
import { drawMinimap } from './ui/minimap';
import { lodSwap } from './core/lod';
import { settings } from './core/settings';
import { updateDaylight } from './core/daylight';
import { updateWeather } from './core/weather';
import { updatePropLod } from './world/prop-models';
import { updateReflections } from './core/reflections';
import { dressing } from './ui/wardrobe';
import { drawBodyShops } from './world/body-shops';
import { drawGlow } from './vehicles/underglow';
import { drawTrials } from './world/trial-view';
import { drawEncounter } from './missions/encounters';
import { move as joMove, JOG } from './characters/jo-move';

let me: T.Group;
const meshes = new Map<Car | Ped, T.Object3D>();
let camA = -Math.PI / 2, camT = performance.now(), aimK = 0, stuntK = 0;

/** Creates the player's person mesh and returns it. */
export function initPlayerMesh() { me = personMesh(true); scene.add(me); return me; }

const layerOf = (o: { layer?: number }) => o.layer || 0;
/** Nose-up angle of a car on a slope or ramp. */
const pitch = (o: Car) => { const c = Math.cos(o.a) * 15, s = Math.sin(o.a) * 15, l = layerOf(o); return Math.atan2(heightAt(o.x + c, o.y + s, l) - heightAt(o.x - c, o.y - s, l), 30); };

function sync<O extends Car | Ped>(o: O, make: (o: O) => T.Object3D) {
  let m = meshes.get(o); if (!m) { m = make(o); meshes.set(o, m); scene.add(m); }
  m.position.set(o.x, o.type ? heightAt(o.x, o.y, layerOf(o as Car)) + ((o as Car).air || 0) : terrainH(o.x, o.y), o.y); m.rotation.y = -o.a; m.userData.live = true;
  // cull by distance from the camera, and use the baked copy past the detail range
  const d = Math.hypot(o.x - camera.position.x, o.y - camera.position.z), car = !!o.type, far = settings.gfx.draw;
  m.visible = d < (car ? Math.min(1500, far * .6) : Math.min(600, far * .25));
  if (m.visible && !m.userData.rigged) lodSwap(m, car ? m.userData.detail : m.userData.body, d, car ? 260 : 140, car);
  return m;
}

export function draw() {
  const { player, cars, peds, cops } = S;
  const now = performance.now(), dt = Math.min(.05, (now - camT) / 1000); camT = now;
  for (const m of meshes.values()) m.userData.live = false;
  for (const c of cars) {
    const m = sync(c, carMesh); m.rotation.z = c.jump ? Math.max(-.5, Math.min(.35, Math.atan2(c.jump.vh, Math.abs(c.v) + 1) * .7)) : pitch(c); motion(c, m, dt);
    if (c.truck !== undefined) dressTruck(m, c.truck);
    damageCar(c, m, dt);
    if (cops.includes(c)) {
      let l = m.userData.lights;
      if (!l) { l = m.userData.lights = [-4.5, 4.5].map(z => box(m, 5, 2.6, 8, -4, 23.2, z, new T.MeshBasicMaterial())); box(m, 20, 7, 23.6, -1, 9.5, 0, '#14181d'); }
      const f = (now / 160) & 1; l[0].material.color.set(f ? '#ff3b30' : '#2f6bff'); l[1].material.color.set(f ? '#2f6bff' : '#ff3b30');
    }
  }
  for (const p of peds) { const m = sync(p, () => personMesh(false, p.shirt)); if (m.userData.rigged) { m.userData.act = p.down && p.down < 1.1 && !p.dead ? 'getup' : p.act || null; if (m.visible) walk(m, p.x, p.y, !!p.down); if (p.dead && p.down < 2) m.position.y -= (2 - p.down) * 3; } else if (p.down) { m.rotation.z = Math.PI / 2; m.position.y += 1.6; } else { m.rotation.z = 0; walk(m, p.x, p.y); } }
  for (const [o, m] of meshes) if (!m.userData.live) { scene.remove(m); meshes.delete(o); }
  const inCar = player.inCar, a = inCar ? inCar.a : player.a;
  const ph = heightAt(player.x, player.y, player.layer) + (inCar?.air || 0);
  // on a motorbike Jo rides it, seated and leaning with the bike
  const bike = inCar && inCar.kind === 'bike' ? meshes.get(inCar) : null; me.rotation.order = 'YXZ';
  // getting in: Jo stays at the door for a moment, reaching for the handle, before she's inside
  const mv = S.fx, useT = S.clock - mv.useAt, boarding = inCar && mv.entering && mv.useCar === inCar && useT < .4 && !bike;
  me.visible = (!inCar || !!bike || boarding) && !ride.on; me.userData.riding = !!bike;
  if (boarding) { me.position.set(mv.ex, heightAt(mv.ex, mv.ey, player.layer), mv.ey); me.rotation.set(0, -Math.atan2(inCar.y - mv.ey, inCar.x - mv.ex), 0); }
  else if (bike) { me.position.set(player.x - Math.cos(inCar.a) * 4, ph + bike.userData.seat - 2, player.y - Math.sin(inCar.a) * 4); me.rotation.set(bike.userData.body.rotation.x, -inCar.a, 0); }
  else {
    // a jump arcs up and lands with a little dip at the knees; running, she leans into her turns
    const j = S.clock - mv.jumpAt, hop = j < .6 ? Math.sin(j / .6 * Math.PI) * 7 : j < .78 ? -Math.sin((j - .6) / .18 * Math.PI) * 1.2 : 0;
    me.position.set(player.x, ph + hop, player.y); me.rotation.set(reduced() ? 0 : -Math.max(-.07, Math.min(.07, joMove.lean)), -player.a, 0);
  }
  me.userData.back = !inCar && joMove.v < -1; me.userData.speed = inCar ? undefined : Math.abs(joMove.v);
  // the door Jo used swings open and shut on the side she got in or out
  const dc = mv.useCar, dm = dc && dc.kind !== 'bike' && meshes.get(dc);
  if (dm) { const sx = mv.entering ? mv.ex : player.x, sy = mv.entering ? mv.ey : player.y; swingDoor(dm, useT, -(sx - dc.x) * Math.sin(dc.a) + (sy - dc.y) * Math.cos(dc.a) > 0 ? 1 : -1); }
  pose(); walk(me, player.x, player.y, S.ko > 0);
  drawGlow(inCar && meshes.get(inCar), !!bike, now / 1000);

  // chase camera, pulled in when a building is in the way
  camA += angDiff(a, camA) * (1 - Math.pow(.02, dt));
  const fx = Math.cos(camA), fz = Math.sin(camA), speed = inCar ? Math.abs(inCar.v) : 0;
  // aiming on foot eases into an over-the-shoulder view: closer, lower, over her right shoulder
  aimK += ((S.aiming ? 1 : 0) - aimK) * (1 - Math.pow(.001, dt));
  const onBike = inCar && inCar.kind === 'bike', big = inCar && inCar.kind === 'boxtruck' ? 1.25 : 1;
  let dist = inCar ? (onBike ? 58 : 108 * big) + speed * .1 : 40 - aimK * 12 + Math.max(0, joMove.v - JOG) * .16; const high = inCar ? (onBike ? 28 : 46 * big) : 25 - aimK * 7, want = dist;
  while (dist > 8 && player.layer === 0 && solid(player.x - fx * dist, player.y - fz * dist, 4)) dist -= 6;
  const sx = inCar ? 0 : -fz * aimK * 15, sz = inCar ? 0 : fx * aimK * 15; // over the right shoulder
  const cx = player.x - fx * dist + sx, cz = player.y - fz * dist + sz, ch = Math.max(ph, terrainH(cx, cz));
  camera.position.set(cx, ch + high + (want - dist) * .6, cz);
  // off a stunt ramp the camera swings out to the side to watch the car fly
  stuntK += ((inCar?.jump && (inCar.air || 0) > 6 && !reduced() ? 1 : 0) - stuntK) * (1 - Math.pow(.08, dt));
  if (stuntK > .01) { let side = 60; while (side > 0 && solid(camera.position.x - fz * side * stuntK, camera.position.z + fx * side * stuntK, 4)) side -= 10; camera.position.add(new T.Vector3(-fz * side * stuntK, -24 * stuntK, fx * side * stuntK)); camera.position.y = Math.max(camera.position.y, terrainH(camera.position.x, camera.position.z) + 8); camera.lookAt(player.x, ph + 6, player.y); }
  camera.lookAt(player.x + fx * (inCar ? 60 : 30) + sx, ph + (inCar ? 16 : 13), player.y + fz * 60 + sz);
  if (ride.on) { const t = ride.on, h = railH(t.y); camera.position.set(RX + 75, h + 32, t.y - t.dir * 120); camera.lookAt(RX, h + 6, t.y + t.dir * 50); }
  if (dressing.on) { camera.position.set(player.x - 4, ph + 16, player.y - 34); camera.lookAt(player.x - 9, ph + 10, player.y); } // facing Jo at her locker
  const fc = (window as any).__docksideCam; if (fc) { camera.position.set(fc[0], fc[1], fc[2]); camera.lookAt(fc[3], fc[4], fc[5]); } // ?test screenshots only
  // recoil: a little kick up (and a shake for the big ones), skipped with reduced motion
  if (S.kick > 0 && !reduced() && !fc) { camera.rotateX(S.kick * .018); if (S.kick > .8) camera.rotateZ((Math.random() - .5) * S.kick * .012); }
  // the marksman rifle zooms in while aiming
  const scope = S.aiming && S.wi === RIFLE, fov = scope ? 30 : reduced() ? 62 : 62 + speed * .035;
  if (Math.abs(camera.fov - fov) > .1) { camera.fov = reduced() ? fov : camera.fov + (fov - camera.fov) * Math.min(1, dt * 10); camera.updateProjectionMatrix(); }
  sky.position.copy(camera.position);
  sun.target.position.set(player.x + fx * 220, ph, player.y + fz * 220); sun.position.copy(sun.target.position).addScaledVector(sunDir, 1100);
  updateDaylight(dt, inCar ? { x: inCar.x, y: inCar.y, z: ph, a: inCar.a } : null); updateWeather(dt);
  updatePropLod(camera.position.x, camera.position.z); updateReflections(); drawMarker(now);
  paintLights(); drawCombat(now); drawSmoke(dt); drawExhaust(dt); tickWind(now / 1000, wx.rain); tickBillboards(now / 1000); tickPeaches(now / 1000, camera); drawDrops(now); drawBodyShops(now); drawTrials(now); drawEncounter(now); drawTrains(); drawHeli(now, dt); sound(tyres(dt)); render(speed); takePhoto();
  drawMinimap(a);
}
