// Small life on every car: turn signals that blink before a turn or a lane change, hazards on wrecks,
// white reversing lamps, exhaust puffs when a car pulls away or sits idling, and a little engine shake at a stop.
import * as T from 'three';
import { Car } from '../state';
import { scene } from '../core/scene';
import { camera } from '../core/renderer';
import { puffTex, lin } from '../core/materials';

const ambOff = new T.MeshStandardMaterial({ color: lin('#7a4a10'), emissive: lin('#ff9a1a'), emissiveIntensity: .05 });
const ambOn = new T.MeshStandardMaterial({ color: lin('#ffb347'), emissive: lin('#ffa020'), emissiveIntensity: 3 });
const revOff = new T.MeshStandardMaterial({ color: lin('#8a8a86'), emissive: lin('#ffffff'), emissiveIntensity: 0 });
const revOn = new T.MeshStandardMaterial({ color: lin('#ffffff'), emissive: lin('#ffffff'), emissiveIntensity: 2.4 });
const lampG = new T.BoxGeometry(1, 1, 1);

let puffs: T.Sprite[] = [], puffN = 0;
const tmp = new T.Vector3();

/** Builds the extra lamps on a car body, once. Returns false for bikes and anything without a body. */
function rig(m: T.Object3D) {
  const u = m.userData; if (u.sig) return true; if (!u.body || u.bike) return false;
  const bb: T.Box3 | undefined = u.bb;
  const fx = bb ? bb.max.x : 23, rx = bb ? bb.min.x : -23.4, zw = bb ? (bb.max.z - bb.min.z) * .44 : 10.5;
  const y = bb ? bb.min.y + (bb.max.y - bb.min.y) * .36 : 10, h = bb ? 1.4 : 2;
  const lamp = (x: number, z: number, w: number, mat0: T.Material) => {
    const l = new T.Mesh(lampG, mat0); l.scale.set(.9, h, w); l.position.set(x, y, z); l.userData.noBake = true; u.body.add(l); return l;
  };
  // [front, rear] per side: index 0 is the -z side, 1 the +z side
  u.sig = [-1, 1].map(s => [lamp(fx + .15, s * zw, 1.6, ambOff), lamp(rx - .15, s * zw, 1.6, ambOff)]);
  u.rev = [-1, 1].map(s => lamp(rx - .2, s * zw * .45, 1.8, revOff));
  u.exhaust = { x: rx - 1, y: bb ? bb.min.y + 2.4 : 4.5, z: zw * .55 };
  return true;
}

/** Called each frame from motion() with the car's measured speed and acceleration. */
export function carLife(c: Car, m: T.Object3D, dt: number, speed: number, accel: number) {
  const u = m.userData;
  if (c.kind === 'bike' || !rig(m)) return;
  const now = performance.now(), blink = ((now / 340) | 0) & 1;
  const wreck = c.type === 'wreck', hazard = wreck || (c.type === 'parked' && (c.hp ?? 100) < 40);
  const sig = c.sig || 0;
  for (let i = 0; i < 2; i++) {
    const on = blink && (hazard || (i === 0 ? sig < 0 : sig > 0));
    for (const l of u.sig[i]) l.material = on ? ambOn : ambOff;
  }
  const rev = !wreck && speed < -3;
  for (const l of u.rev) l.material = rev ? revOn : revOff;

  // exhaust: a puff or two when pulling away hard, now and then at idle, only near the camera
  const live = c.type === 'traffic' || c.type === 'player' || c.type === 'cop' || c.type === 'npc';
  const near = Math.hypot(c.x - camera.position.x, c.y - camera.position.z) < 380;
  if (live && near) {
    const rate = accel > 120 && speed < 160 ? 14 : Math.abs(speed) < 4 ? 1.6 : 0;
    if (rate && Math.random() < rate * dt) {
      if (!puffs.length) initPuffs();
      const p = puffs[puffN++ % puffs.length], e = u.exhaust;
      tmp.set(e.x, e.y, e.z); u.body.localToWorld(tmp); p.position.copy(tmp);
      p.userData.age = 0; p.userData.vx = -Math.cos(c.a) * 14; p.userData.vz = -Math.sin(c.a) * 14; p.userData.big = accel > 120 ? 1 : .6;
    }
    // engine shake while stopped with the motor running
    if (Math.abs(speed) < 3) u.body.rotation.x += Math.sin(now / 28 + c.x) * .0025;
  }
}

function initPuffs() {
  const tex = puffTex();
  puffs = Array.from({ length: 48 }, () => {
    const p = new T.Sprite(new T.SpriteMaterial({ map: tex, color: '#b9b6b2', transparent: true, depthWrite: false, opacity: 0 }));
    p.userData.age = 9; p.scale.setScalar(0); scene.add(p); return p;
  });
}

/** Drifts and fades the exhaust puffs. */
export function drawExhaust(dt: number) {
  for (const p of puffs) {
    const u = p.userData, a = u.age += dt; if (a > 1.4) { if (p.material.opacity) p.material.opacity = 0; continue; }
    p.material.opacity = Math.max(0, .42 * u.big * (1 - a / 1.4)); p.scale.setScalar((2.5 + a * 9) * u.big);
    p.position.x += u.vx * dt; p.position.z += u.vz * dt; p.position.y += 5 * dt; u.vx *= .96; u.vz *= .96;
  }
}
