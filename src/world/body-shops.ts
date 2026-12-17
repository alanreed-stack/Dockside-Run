// Fresh Coat body shops: four drive-through paint bays on streets around town. Pull in under the arch, stop,
// and for $150 the crew repaints the car, fixes the dents and swaps the plates, so the police lose track of
// it. It only works when the cops can't see you pull in; with them watching, the crew waves you off.
// The spots come from the road graph with a fixed seed, so the shops never move between visits.
import * as T from 'three';
import { S } from '../state';
import { scene } from '../core/scene';
import { canvasTex, lin } from '../core/materials';
import { edges, edgePoint, kickers } from './roadgraph';
import { solid } from './collision';
import { terrainH } from './terrain';
import { zone } from './districts';
import { earn } from '../missions/jobs';
import { progress } from '../missions/challenges';
import { toast } from '../ui/hud';
import { post } from '../ui/feed';
import { beep, bang } from '../audio/sound';

export const PRICE = 150, SHOP_COUNT = 4, HOLD = 1.2;
export const PAINTS = ['#c0392b', '#2e86de', '#27ae60', '#f39c12', '#8e44ad', '#ecf0f1', '#1b1d21', '#16a085', '#d35400', '#7f8c8d', '#e84393', '#f1c40f'];
export interface Shop { x: number; y: number; dx: number; dy: number; half: number; len: number }
export const shops: Shop[] = [];
const state = { at: -1, t: 0, cool: 0, puff: 0 };
let puffs: T.Mesh[] = [];

function seeded(a: number) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** Four bays spread across the map, on straight streets clear of stunt ramps and the garage. */
function plan() {
  const rnd = seeded(4242), [gx, gy] = zone('garage').rect;
  const pool = edges.filter(e => e.ground && e.len > 260).map(e => { const p = edgePoint(e, e.len / 2); return { e, x: p.x, y: p.y }; })
    .filter(c => Math.hypot(c.x - gx, c.y - gy) > 500 && kickers.every(k => Math.hypot(k.x - c.x, k.y - c.y) > 450))
    .filter(c => { for (const s of [-1, 1]) { const q = edgePoint(c.e, c.e.len / 2, s * (c.e.half + 6)); if (solid(q.x, q.y, 3)) return false; } return true; });
  if (!pool.length) return;
  const near = pool.map(() => 1e18); let last = pool[(rnd() * pool.length) | 0];
  while (shops.length < Math.min(SHOP_COUNT, pool.length)) {
    shops.push({ x: last.x, y: last.y, dx: last.e.dx, dy: last.e.dy, half: last.e.half, len: 60 });
    let bi = -1, bd = -1;
    pool.forEach((c, i) => { near[i] = Math.min(near[i], Math.hypot(c.x - last.x, c.y - last.y)); const d = near[i] * (.8 + rnd() * .4); if (d > bd) { bd = d; bi = i; } });
    if (bi < 0 || bd <= 0) break; last = pool[bi];
  }
}

/** The arch: two striped posts at the curbs, a beam with the sign, and a purple pad on the road. */
export function buildBodyShops() {
  plan();
  const sign = canvasTex(256, 64, x => {
    x.fillStyle = '#5b2a86'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#ffd34d'; x.font = 'bold 34px system-ui'; x.textAlign = 'center'; x.fillText('FRESH COAT', 128, 34);
    x.fillStyle = '#fff'; x.font = 'bold 15px system-ui'; x.fillText(`PAINT · DENTS · $${PRICE}`, 128, 56);
  });
  const signM = new T.MeshStandardMaterial({ map: sign, emissive: '#ffffff', emissiveMap: sign, emissiveIntensity: .35 });
  const postM = new T.MeshStandardMaterial({ color: lin('#5b2a86'), roughness: .5 }), padM = new T.MeshStandardMaterial({ color: lin('#7a4fb0'), roughness: .8, transparent: true, opacity: .55, depthWrite: false });
  const puffM = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .5, depthWrite: false });
  for (const s of shops) {
    const g = new T.Group(), h = terrainH(s.x, s.y), w = s.half * 2 + 8;
    const post = (side: number) => { const p = new T.Mesh(new T.BoxGeometry(3, 34, 3), postM); p.position.set(0, 17, side * (s.half + 4)); p.castShadow = true; g.add(p); };
    post(-1); post(1);
    const beam = new T.Mesh(new T.BoxGeometry(3, 3, w), postM); beam.position.y = 34; g.add(beam);
    for (const side of [-1, 1]) { const b = new T.Mesh(new T.BoxGeometry(.6, 11, w * .55), signM); b.position.set(side * 1.9, 40, 0); b.rotation.y = side > 0 ? 0 : Math.PI; g.add(b); }
    const pad = new T.Mesh(new T.PlaneGeometry(s.len, s.half * 2), padM); pad.rotation.x = -Math.PI / 2; pad.position.y = .4; pad.renderOrder = 1; g.add(pad);
    g.position.set(s.x, h, s.y); g.rotation.y = -Math.atan2(s.dy, s.dx); scene.add(g);
  }
  puffs = Array.from({ length: 10 }, () => { const m = new T.Mesh(new T.SphereGeometry(6, 8, 6), puffM.clone()); m.visible = false; scene.add(m); return m; });
}

/** Which bay a point is in, or -1. */
export function bayAt(x: number, y: number) {
  return shops.findIndex(s => { const rx = x - s.x, ry = y - s.y; return Math.abs(rx * s.dx + ry * s.dy) < s.len / 2 && Math.abs(-rx * s.dy + ry * s.dx) < s.half; });
}

/** Per update: a car stopped in a bay gets resprayed after a moment, if the police can't see it. */
export function tickBodyShops(dt: number) {
  state.cool = Math.max(0, state.cool - dt); state.puff = Math.max(0, state.puff - dt);
  const c = S.player.inCar, at = c && (c.layer || 0) === 0 ? bayAt(c.x, c.y) : -1;
  if (at < 0 || state.cool > 0) { state.at = -1; state.t = 0; return; }
  if (at !== state.at) { state.at = at; state.t = 0; toast(`Fresh Coat: stop under the arch for a new paint job ($${PRICE})`); }
  if (Math.abs(c.v) > 40) { state.t = 0; return; }
  state.t += dt; if (state.t < HOLD) return;
  state.t = 0; state.cool = 8;
  if (S.heat > 0 && !S.searching) { toast('Fresh Coat: "Not with the cops watching! Lose them first."'); beep(200, .15); return; }
  if (S.cash < PRICE) { toast(`Fresh Coat: "It's $${PRICE}, friend. Come back with cash."`); beep(200, .15); return; }
  earn(-PRICE); progress('respray');
  const options = PAINTS.filter(p => p !== c.color); c.color = options[(Math.random() * options.length) | 0]; c.hp = 100;
  const hot = S.heat > 0; S.heat = 0; S.seen = null; S.searching = false;
  toast(hot ? `New paint, new plates. The cops lost you. -$${PRICE}` : `Fresh paint and the dents knocked out. -$${PRICE}`);
  bang(.08, 1800, .6); setTimeout(() => bang(.06, 1500, .5), 250); beep(880, .08);
  state.puff = 1.4; if (hot) post('cops just lost a car right in front of me?? it changed colour. this city');
}

/** The spray cloud while a car is being done. */
export function drawBodyShops(now: number) {
  const s = shops[state.at], c = S.player.inCar;
  puffs.forEach((m, i) => {
    m.visible = state.puff > 0 && !!s && !!c; if (!m.visible) return;
    const k = 1 - state.puff / 1.4, a = i * 2.4 + now / 400;
    m.position.set(c.x + Math.cos(a) * (14 + k * 10), terrainH(c.x, c.y) + 6 + (i % 3) * 5 + k * 8, c.y + Math.sin(a) * (14 + k * 10));
    m.scale.setScalar(.6 + k * 1.2); (m.material as T.MeshBasicMaterial).opacity = .5 * (1 - k); (m.material as T.MeshBasicMaterial).color.set(c.color);
  });
}

export const bodyShopState = state;
