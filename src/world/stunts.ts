// Stunt jumps: ten yellow kicker ramps on long straight streets around town. Hit one fast enough and the car
// leaves the ground; the landing pays by distance, and the first clean landing off each ramp pays a bonus.
// Which ramps Jo has cleared is saved. Slow traffic just rolls up and over them.
// The spots come from the road graph with a fixed seed, so ramp #3 is always in the same place.
import * as T from 'three';
import { S, Car } from '../state';
import { scene } from '../core/scene';
import { canvasTex } from '../core/materials';
import { edges, nodes, edgePoint, kickers, heightAt, underRamp, LANE, type GEdge } from './roadgraph';
import { solid, tryMove } from './collision';
import { terrainH } from './terrain';
import { zone } from './districts';
import { earn } from '../missions/jobs';
import { progress } from '../missions/challenges';
import { toast } from '../ui/hud';
import { post } from '../ui/feed';
import { beep, bang } from '../audio/sound';
import { hurtCar } from '../combat/weapons';
import { reduced } from '../ui/access';

export const STUNT_COUNT = 10, UNIQUE = 500, ALL_BONUS = 5000;
const KEY = 'dockside-stunts', UP = 46, DOWN = 16, H = 10, LAUNCH = 150, G = 170, RUN = 420;
export const cleared = new Set<number>();
export { kickers };
let best = 0;

function seeded(a: number) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** A ramp on the right-hand lanes of an edge (heading a to b, or b to a when dir is -1), if the run-out
 *  after it is clear road. */
function fit(e: GEdge, dir: 1 | -1) {
  const half = e.lanes * LANE / 2, lat = half / 2, s0 = 70, at = (s: number) => dir > 0 ? edgePoint(e, s, lat) : edgePoint(e, e.len - s, -lat);
  if (e.len < s0 + UP + DOWN + RUN * .8) return null;
  for (let s = s0 - 40; s < Math.min(e.len, s0 + UP + DOWN + RUN); s += 12) {
    const q = at(s); if (solid(q.x, q.y, 14) || underRamp(q.x, q.y, 20)) return null;
  }
  const p = at(s0);
  return { x: p.x, y: p.y, dx: e.dx * dir, dy: e.dy * dir, w: half / 2 - 2, up: UP, down: DOWN, h: H };
}

/** Ten ramps spread across the map (farthest-point sampling over the edges that can hold one). */
function plan() {
  const rnd = seeded(7331), [gx, gy] = zone('garage').rect;
  const pool = edges.filter(e => e.ground && Math.hypot((nodes[e.a].x + nodes[e.b].x) / 2 - gx, (nodes[e.a].y + nodes[e.b].y) / 2 - gy) > 300)
    .flatMap(e => [fit(e, 1), fit(e, -1)]).filter(Boolean) as (typeof kickers)[number][];
  if (!pool.length) return;
  const near = pool.map(() => 1e18); let last = pool[(rnd() * pool.length) | 0];
  while (kickers.length < Math.min(STUNT_COUNT, pool.length)) {
    kickers.push(last); let bi = -1, bd = -1;
    pool.forEach((k, i) => { near[i] = Math.min(near[i], Math.hypot(k.x - last.x, k.y - last.y)); const d = near[i] * (.8 + rnd() * .4); if (d > bd && !kickers.includes(k)) { bd = d; bi = i; } });
    if (bi < 0) break; last = pool[bi];
  }
}

function load() { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const i of v.cleared || []) if (i >= 0 && i < STUNT_COUNT) cleared.add(i); best = v.best || 0; } catch (e) { /* storage blocked */ } }
function save() { try { localStorage.setItem(KEY, JSON.stringify({ cleared: [...cleared], best })); } catch (e) { /* storage blocked */ } }
export const bestJump = () => best;

/** Builds the ramps: a yellow wedge with black chevrons, and a pair of small arrow boards beside the lane. */
export function buildStunts() {
  plan(); load();
  const tex = canvasTex(64, 128, x => {
    x.fillStyle = '#f2c21b'; x.fillRect(0, 0, 64, 128); x.fillStyle = '#1b1d21';
    for (let y = -32; y < 160; y += 32) { x.beginPath(); x.moveTo(0, y + 16); x.lineTo(32, y); x.lineTo(64, y + 16); x.lineTo(64, y + 30); x.lineTo(32, y + 14); x.lineTo(0, y + 30); x.fill(); }
  });
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  const top = new T.MeshStandardMaterial({ map: tex, roughness: .6, side: T.DoubleSide }), side = new T.MeshStandardMaterial({ color: '#3a3d42', roughness: .8, side: T.DoubleSide });
  for (const k of kickers) {
    const g = terrainH(k.x, k.y), w = k.w, L = k.up + k.down;
    // profile in the ramp's own frame: u along, v across, height up; built as one closed wedge
    const P = (u: number, v: number, h: number) => [u, h, v];
    const v = [P(0, -w, 0), P(k.up, -w, k.h), P(L, -w, 0), P(0, w, 0), P(k.up, w, k.h), P(L, w, 0)].flat();
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 0, 3, 0, 4, 1, 0, 1, 3, 1, 4], 2));
    geo.setIndex([0, 4, 1, 0, 3, 4, 1, 5, 2, 1, 4, 5]); geo.computeVertexNormals();
    const sideGeo = new T.BufferGeometry(); sideGeo.setAttribute('position', new T.Float32BufferAttribute(v, 3)); sideGeo.setIndex([0, 1, 2, 3, 5, 4]); sideGeo.computeVertexNormals();
    const m = new T.Group(); m.add(new T.Mesh(geo, top), new T.Mesh(sideGeo, side));
    m.children.forEach(c => { c.castShadow = c.receiveShadow = true; });
    m.position.set(k.x, g + .15, k.y); m.rotation.y = -Math.atan2(k.dy, k.dx); scene.add(m);
    // arrow boards 80 back from the ramp on the curb side, so a driver can line up
    for (const s of [-1, 1]) {
      const bx = k.x - k.dx * 80 - k.dy * s * (w + 10), by = k.y - k.dy * 80 + k.dx * s * (w + 10);
      if (solid(bx, by, 2)) continue;
      const post_ = new T.Mesh(new T.BoxGeometry(1, 10, 1), side); post_.position.set(bx, terrainH(bx, by) + 5, by); scene.add(post_);
      const board = new T.Mesh(new T.BoxGeometry(8, 5, .6), top); board.position.set(bx, terrainH(bx, by) + 11, by); board.rotation.y = -Math.atan2(k.dy, k.dx) + Math.PI / 2; scene.add(board);
    }
  }
}

/** Where a car is in a ramp's frame: u along from its foot, v across. */
const frame = (k: (typeof kickers)[number], x: number, y: number) => { const rx = x - k.x, ry = y - k.y; return { u: rx * k.dx + ry * k.dy, v: -rx * k.dy + ry * k.dx }; };

/** Slow-motion factor for the main loop: the frame rate stays, the world slows while the car is high up. */
export const timeScale = () => { const c = S.player.inCar; return c?.jump && (c.air || 0) > 8 && !reduced() ? .55 : 1; };

/** Per update for the player's car, before driving: launches off a ramp, or flies. True while in the air
 *  (then the car isn't driven: no grip, no gas, no steering until it lands). */
export function flying(c: Car, dt: number) {
  if (c.jump) { air(c, dt); return !!c.jump; }
  if ((c.layer || 0) !== 0 || c.kind === 'boxtruck') return false;
  for (let i = 0; i < kickers.length; i++) {
    const k = kickers[i], f = frame(k, c.x, c.y), along = c.vx * k.dx + c.vy * k.dy;
    if (f.u < k.up - 12 || f.u > k.up + 2 || Math.abs(f.v) > k.w || along < LAUNCH) continue;
    const h = heightAt(c.x, c.y, 0);
    c.jump = { h, vh: along * .26 + 20, x0: c.x, y0: c.y, t: 0, i, top: 0 }; c.air = 0; bang(.05, 220, .2);
    return false; // this frame still drives off the lip
  }
  return false;
}

function air(c: Car, dt: number) {
  const j = c.jump!; j.t += dt; j.vh -= G * dt; j.h += j.vh * dt;
  const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt;
  if (tryMove(0, c.x, c.y, nx, ny, 14) === 0) { c.x = nx; c.y = ny; }
  else { c.vx *= -.3; c.vy *= -.3; c.v *= -.3; hurtCar(c, 6, false); beep(90, .15); }
  const ground = heightAt(c.x, c.y, 0); c.air = Math.max(0, j.h - ground); j.top = Math.max(j.top, c.air);
  if (j.h > ground) return;
  // touchdown: a hard landing knocks the car about a bit
  const dist = Math.hypot(c.x - j.x0, c.y - j.y0), ft = Math.round(dist * .328), clean = j.t > .45 && Math.abs(c.v) > 60;
  if (j.vh < -190) hurtCar(c, (-j.vh - 190) * .08, false);
  bang(.1, 140, .18); c.air = 0; c.jump = undefined;
  if (!clean) return;
  const pay = Math.round(dist * .5 / 5) * 5, fresh = !cleared.has(j.i);
  let msg = `Stunt jump: ${ft} ft, ${j.t.toFixed(1)} s in the air · $${pay}`;
  if (fresh) { cleared.add(j.i); msg += ` · new ramp ${cleared.size} of ${kickers.length}, +$${UNIQUE}`; }
  if (dist > best) best = dist;
  progress('jump');
  earn(pay + (fresh ? UNIQUE : 0)); toast(msg); beep(1100, .08);
  if (fresh && cleared.size === kickers.length) { earn(ALL_BONUS); setTimeout(() => toast(`Every stunt ramp cleared! Bonus $${ALL_BONUS}`), 2300); post('somebody just cleared every ramp in the city. legend'); }
  else if (ft > 140) post(`just watched a car fly ${ft} feet off a ramp`);
  save();
}

/** Clears the saved ramps (New game). */
export function resetStunts() { cleared.clear(); best = 0; }

/** Ramps near a point, for the minimap. */
export const nearbyKickers = (x: number, y: number, r = 1400) => kickers.map((k, i) => ({ k, i })).filter(({ k }) => Math.hypot(k.x - x, k.y - y) < r);
