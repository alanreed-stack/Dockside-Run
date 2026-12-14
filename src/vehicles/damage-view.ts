// What car damage looks like: paint dulls and the body sags as hp drops, headlights break below 35 hp,
// grey smoke from the hood under 60 hp and black smoke under 30 (and from wrecks). No one inside gets hurt.
import * as T from 'three';
import { Car } from '../state';
import { scene } from '../core/scene';
import { camera } from '../core/renderer';
import { puffTex } from '../core/materials';

const PUFFS = 70, LIFE = 1.6;
let puffs: { s: T.Sprite; t: number; vy: number }[] = [], next = 0;
const grey = new T.Color('#9a9894'), black = new T.Color('#262422'), burnt = new T.Color('#2e2a26');

export function initDamageView() {
  puffs = Array.from({ length: PUFFS }, () => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: puffTex(), transparent: true, depthWrite: false, opacity: 0 }));
    s.visible = false; scene.add(s); return { s, t: 0, vy: 0 };
  });
}

function emit(x: number, y: number, z: number, dark: boolean) {
  const p = puffs[next]; next = (next + 1) % PUFFS;
  p.t = LIFE; p.vy = 14 + Math.random() * 8; p.s.visible = true; p.s.position.set(x + (Math.random() - .5) * 4, y, z + (Math.random() - .5) * 4);
  (p.s.material as T.SpriteMaterial).color.copy(dark ? black : grey);
}

/** Per car, each frame, after its mesh is placed. */
export function damageCar(c: Car, m: T.Object3D, dt: number) {
  const u = m.userData, hp = c.type === 'wreck' ? 0 : c.hp ?? 100, dmg = 1 - Math.max(0, hp) / 100;
  // paint: dull it toward soot as the damage builds (the key makes it update only when it changes)
  const key = c.color + '|' + Math.round(dmg * 8);
  if (u.hex !== key) { u.hex = key; u.paint.color.set(c.color).lerp(burnt, dmg * .55); }
  if (!u.leanK) u.body.scale.set(1 - dmg * .05, 1 - dmg * .1, 1);
  const lit = hp > 35; if (u.heads && u.heads[0].visible !== lit) { for (const h of u.heads) h.visible = lit; if (u.beam) u.beam.visible = lit; }
  if (hp >= 60 || !m.visible) return;
  // smoke from the hood, more often the worse it is; only near the camera
  if (Math.hypot(c.x - camera.position.x, c.y - camera.position.z) > 700) return;
  u.smoke = (u.smoke || 0) - dt;
  if (u.smoke <= 0) {
    u.smoke = hp < 30 ? .07 : .16;
    const hx = u.hoodX || 14, cos = Math.cos(c.a), sin = Math.sin(c.a);
    emit(c.x + cos * hx, m.position.y + (u.hoodY || 15), c.y + sin * hx, hp < 30);
  }
}

/** Rises, grows and fades every puff. */
export function drawSmoke(dt: number) {
  for (const p of puffs) {
    if (p.t <= 0) continue;
    p.t -= dt; if (p.t <= 0) { p.s.visible = false; continue; }
    const k = 1 - p.t / LIFE; p.s.position.y += p.vy * dt; p.s.scale.setScalar(7 + k * 26);
    (p.s.material as T.SpriteMaterial).opacity = Math.min(1, (1 - k) * 1.4) * .85;
  }
}
