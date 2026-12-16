// Loose cash on the sidewalk: now and then a walker near Jo drops a few bills without noticing, and Jo can
// scoop them up on foot or by pulling up beside them. It comes from people going about their day, never
// from knocking anyone down (PG-13: civilians always cost the player).
import * as T from 'three';
import { S, Ped } from '../state';
import { scene } from '../core/scene';
import { canvasTex, lin } from '../core/materials';
import { terrainH } from './terrain';
import { earn } from '../missions/jobs';
import { toast } from '../ui/hud';
import { beep } from '../audio/sound';

export interface Drop { x: number; y: number; amt: number; t: number }
export const drops: Drop[] = [];
const MAX = 4, LIFE = 75;
let wait = 12;

/** A walker lets some bills fall where they stand. */
export function dropCash(p: Ped) {
  const r = Math.random(), amt = r < .08 ? 100 : r < .3 ? 40 + ((Math.random() * 4) | 0) * 5 : 5 + ((Math.random() * 6) | 0) * 5;
  const d = { x: p.x - Math.cos(p.a) * 4, y: p.y - Math.sin(p.a) * 4, amt, t: LIFE }; drops.push(d); return d;
}

/** Per update: maybe a new drop near Jo, old ones blow away, and Jo picks up any she reaches. */
export function tickDrops(dt: number) {
  const pl = S.player, car = pl.inCar;
  wait -= dt;
  if (wait <= 0) {
    wait = 20 + Math.random() * 25;
    const who = S.peds.filter(p => !p.down && !p.scare && !p.hang).filter(p => { const d = Math.hypot(p.x - pl.x, p.y - pl.y); return d > 60 && d < 380; });
    if (drops.length < MAX && who.length && (pl.layer || 0) === 0) dropCash(who[(Math.random() * who.length) | 0]);
  }
  for (const d of drops) d.t -= dt;
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    const reach = car ? (car.layer || 0) === 0 && Math.abs(car.v) < 160 && Math.hypot(d.x - car.x, d.y - car.y) < 22 : (pl.layer || 0) === 0 && Math.hypot(d.x - pl.x, d.y - pl.y) < 10;
    if (reach) { earn(d.amt); toast(`Found $${d.amt} on the sidewalk`); beep(1320, .06); drops.splice(i, 1); continue; }
    if (d.t <= 0 || Math.hypot(d.x - pl.x, d.y - pl.y) > 1600) drops.splice(i, 1);
  }
}

// a few folded bills that flutter a little, with a soft green glint so they can be spotted
let meshes: T.Group[] = [];
export function drawDrops(now: number) {
  if (!meshes.length) {
    const bill = canvasTex(64, 32, x => {
      x.fillStyle = '#7fb27a'; x.fillRect(0, 0, 64, 32); x.strokeStyle = '#3f6e3c'; x.lineWidth = 3; x.strokeRect(3, 3, 58, 26);
      x.fillStyle = '#3f6e3c'; x.beginPath(); x.arc(32, 16, 8, 0, 7); x.fill(); x.font = 'bold 12px system-ui'; x.fillText('$', 6, 20);
    });
    const bm = new T.MeshStandardMaterial({ map: bill, roughness: .8, side: T.DoubleSide }), glint = new T.MeshBasicMaterial({ color: lin('#9dffb0'), transparent: true, opacity: .35, depthWrite: false });
    const bg = new T.PlaneGeometry(6, 3), gg = new T.RingGeometry(4, 6, 20);
    meshes = Array.from({ length: MAX }, () => {
      const g = new T.Group();
      for (let k = 0; k < 3; k++) { const b = new T.Mesh(bg, bm); b.rotation.set(-Math.PI / 2 + (k - 1) * .15, 0, k * .9); b.position.set((k - 1) * 1.6, .25 + k * .12, (k % 2) * 1.2); b.castShadow = true; g.add(b); }
      const ring = new T.Mesh(gg, glint); ring.rotation.x = -Math.PI / 2; ring.position.y = .2; ring.name = 'glint'; g.add(ring);
      g.visible = false; scene.add(g); return g;
    });
  }
  meshes.forEach((g, i) => {
    const d = drops[i]; g.visible = !!d; if (!d) return;
    g.position.set(d.x, terrainH(d.x, d.y) + .35, d.y); g.rotation.y = Math.sin(now / 700 + i) * .25;
    const glint = g.getObjectByName('glint')!; glint.scale.setScalar(1 + .25 * Math.sin(now / 250 + i));
  });
}
