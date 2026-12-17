// Golden peaches: 30 collectibles hidden on sidewalks and trails all over the city. Each one pays a little,
// and every tenth pays a bonus. Which ones Jo has found is saved, so they stay found between visits.
// The spots come from the road graph with a fixed seed, so peach #12 is always in the same place.
import * as T from 'three';
import { S } from '../state';
import { scene } from '../core/scene';
import { edges, nodes, edgePoint } from './roadgraph';
import { solid } from './collision';
import { terrainH } from './terrain';
import { toast } from '../ui/hud';
import { post } from '../ui/feed';
import { beep } from '../audio/sound';
import { saveGarage } from '../missions/shop';
import { progress } from '../missions/challenges';

export const PEACH_COUNT = 30, PEACH_PAY = 250;
const KEY = 'dockside-peaches', SEE = 1600;
/** Bonus for the 10th, 20th and 30th peach. */
export const MILESTONES: Record<number, number> = { 10: 1000, 20: 2500, 30: 10000 };

export const peaches: { x: number; y: number }[] = [];
export const found = new Set<number>();
let group: T.Group[] = [];

/** A small seeded random generator (mulberry32), so the spots never move between loads. */
function seeded(a: number) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** Picks the spots: edge midpoints spread across the map (farthest-point sampling), then moved onto the sidewalk. */
function plan() {
  const rnd = seeded(1996), pool = edges.filter(e => (e.ground || e.kind === 'trail') && e.len > 80);
  const mid = pool.map(e => ({ e, x: (nodes[e.a].x + nodes[e.b].x) / 2, y: (nodes[e.a].y + nodes[e.b].y) / 2 }));
  const near = mid.map(() => 1e18), used = new Set<number>();
  let last = mid[(rnd() * mid.length) | 0];
  for (let guard = 0; peaches.length < PEACH_COUNT && guard < 400; guard++) {
    const spot = sidewalk(last.e, rnd); if (spot) peaches.push(spot);
    let bi = -1, bd = -1;
    mid.forEach((m, i) => { near[i] = Math.min(near[i], Math.hypot(m.x - last.x, m.y - last.y)); if (used.has(i)) return; const d = near[i] * (.75 + rnd() * .5); if (d > bd) { bd = d; bi = i; } });
    used.add(bi); last = mid[bi];
  }
}

/** A free spot on the sidewalk of an edge (a trail peach sits at the trail's edge), or null if buildings or
 *  ramp pillars crowd every try. */
function sidewalk(e: (typeof edges)[number], rnd: () => number) {
  const s0 = .25 + rnd() * .5, side0 = rnd() < .5 ? -1 : 1;
  for (const f of [0, .15, -.15, .3, -.3]) for (const side of [side0, -side0]) {
    const s = e.len * Math.max(.1, Math.min(.9, s0 + f));
    for (let lat = e.kind === 'trail' ? 6 : e.half + 4; lat >= 0; lat -= 4) { const q = edgePoint(e, s, side * lat); if (!solid(q.x, q.y, 8)) return q; }
  }
  return null;
}

function load() { try { for (const i of JSON.parse(localStorage.getItem(KEY) || '[]')) if (i >= 0 && i < PEACH_COUNT) found.add(i); } catch (e) { /* storage blocked */ } }
function save() { try { localStorage.setItem(KEY, JSON.stringify([...found])); } catch (e) { /* storage blocked */ } }

export function buildPeaches() {
  plan(); load();
  const skin = new T.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff8a1e', emissiveIntensity: .55, roughness: .35, metalness: .3 });
  const leafM = new T.MeshStandardMaterial({ color: '#3fae4f', emissive: '#1d5e25', emissiveIntensity: .4, roughness: .6 });
  const halo = new T.MeshBasicMaterial({ color: '#ffcf6b', transparent: true, opacity: .35, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  const body = new T.SphereGeometry(4, 16, 12), leaf = new T.SphereGeometry(2, 8, 6), ring = new T.RingGeometry(5.5, 8, 24);
  group = peaches.map((p, i) => {
    const g = new T.Group(), b = new T.Mesh(body, skin); b.scale.set(1, .92, 1); g.add(b);
    const l = new T.Mesh(leaf, leafM); l.scale.set(1.4, .35, .7); l.position.set(1.6, 3.9, 0); l.rotation.z = -.5; g.add(l);
    const h = new T.Mesh(ring, halo); h.name = 'halo'; g.add(h);
    g.position.set(p.x, terrainH(p.x, p.y) + 9, p.y); g.scale.setScalar(1.4); g.visible = false; g.userData.i = i; scene.add(g); return g;
  });
}

/** Spins the peaches near the player; far ones are hidden. */
export function tickPeaches(now: number, cam?: T.Camera) {
  const { player } = S;
  for (const g of group) {
    const i = g.userData.i, p = peaches[i];
    if (found.has(i)) { g.visible = false; continue; }
    const d = Math.hypot(p.x - player.x, p.y - player.y);
    g.visible = d < SEE;
    if (!g.visible) continue;
    g.rotation.y = now * 1.6 + i; g.position.y = terrainH(p.x, p.y) + 9 + Math.sin(now * 2.5 + i) * 1.5;
    if (cam) g.getObjectByName('halo')!.lookAt(cam.position);
  }
}

/** Picks up a peach when Jo, or her car, touches it. Runs in the game update. */
export function checkPeaches() {
  const { player } = S, r = player.inCar ? 30 : 20;
  if (player.layer !== 0) return;
  for (let i = 0; i < peaches.length; i++) if (!found.has(i) && Math.abs(peaches[i].x - player.x) < r && Math.hypot(peaches[i].x - player.x, peaches[i].y - player.y) < r) collect(i);
}

export function collect(i: number) {
  if (found.has(i)) return;
  found.add(i); save(); progress('peach');
  const n = found.size, bonus = MILESTONES[n] || 0;
  S.cash += PEACH_PAY + bonus; saveGarage();
  beep(988, .08); setTimeout(() => beep(1319, .12), 90);
  toast(bonus ? `Golden peach ${n} of ${PEACH_COUNT}! Bonus $${bonus.toLocaleString()}` : `Golden peach ${n} of ${PEACH_COUNT} · +$${PEACH_PAY}`);
  if (n === PEACH_COUNT) post('all 30 golden peaches?? somebody give Jo the key to the city 🍑👑', '@peachwatch');
  else if (bonus) post(`spotted Jo grabbing golden peach #${n}. the hunt is ON 🍑`, '@peachwatch');
}

/** Peaches within this distance show on the minimap, so the hunt is warm/cold rather than a checklist. */
export const nearbyPeaches = (x: number, y: number, d = 350) => peaches.filter((p, i) => !found.has(i) && Math.hypot(p.x - x, p.y - y) < d);
export const resetPeaches = () => { found.clear(); save(); };
