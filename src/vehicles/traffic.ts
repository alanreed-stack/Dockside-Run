// Car physics, AI traffic on the road graph, car-to-car bumps, and getting in or out.
import { R } from '../config';
import { S, Car, Nav } from '../state';
import { nodes, edges, edgePoint, heightAt, project, rampT, GEdge, laneWidth } from '../world/roadgraph';
import { solid, tryMove } from '../world/collision';
import { mustStop } from '../world/traffic-lights';
import { beep, honk } from '../audio/sound';
import { addHeat } from '../police/police';
import { hurtCar } from '../combat/weapons';
import { VKind, trafficKind, cls } from './classes';
import { topK, accelK, turnK, slideK } from '../missions/shop';
import { useTrain } from './train';
import { useLocker } from '../ui/wardrobe';
import { useProperty } from '../world/properties';

export function mkCar(x: number, y: number, a: number, color: string, type: string, kind?: VKind): Car {
  return { x, y, a, v: 0, vx: 0, vy: 0, color, type, hit: 0, layer: 0, kind: kind || (type === 'cop' ? 'cop' : type === 'player' ? 'sports' : trafficKind()) };
}

const drivable = edges.filter(e => e.drive);
const lanesPerDir = (e: GEdge) => Math.max(1, e.lanes / 2);
const startNode = (e: GEdge, dir: number) => nodes[dir > 0 ? e.a : e.b];
const endNode = (e: GEdge, dir: number) => nodes[dir > 0 ? e.b : e.a];
/** Point in a lane at distance s from the start of travel. */
export function lanePoint(n: Nav) {
  const e = edges[n.e], off = (n.lane + .5) * laneWidth(e);
  return n.dir > 0 ? edgePoint(e, n.s, off) : edgePoint(e, e.len - n.s, -off);
}
const navLayer = (n: Nav) => { const e = edges[n.e]; if (e.kind === 'ramp') { const p = lanePoint(n); return rampT(e, project(e, p.x, p.y).s) > .06 ? 1 : 0; } return e.elevated ? 1 : 0; };

/** New traffic car on a random road, preferably within [near, far] of the player. */
export function trafficCar(near = 0, far = 1e9) {
  const p0 = S.player;
  let e: GEdge, s = 0;
  for (let k = 0; k < 40; k++) {
    e = drivable[(Math.random() * drivable.length) | 0]; s = Math.random() * e.len;
    const q = edgePoint(e, s), d = p0 ? Math.hypot(q.x - p0.x, q.y - p0.y) : near;
    if (d >= near && d <= far) break;
  }
  const nav: Nav = { e: e.id, dir: Math.random() < .5 ? 1 : -1, s, lane: (Math.random() * lanesPerDir(e)) | 0 };
  const q = lanePoint(nav), c = mkCar(q.x, q.y, 0, ['#d9dee0', '#3d7ea6', '#b4483c', '#6c8f4e', '#222a30'][(Math.random() * 5) | 0], 'traffic');
  c.nav = nav; c.layer = navLayer(nav); c.a = Math.atan2(e.dy * nav.dir, e.dx * nav.dir); c.v = R(70, 120);
  if (e.elevated) c.v *= 1.6;
  return c;
}

/** Arcade car model with drift: gas and steer from -1 to 1. max is a sedan's top speed; the class scales it. */
export function drive(c: Car, dt: number, gas: number, steer: number, brake: number | boolean, max: number) {
  const me = c === S.player.inCar, base = cls(c), k = me ? { ...base, top: base.top * topK(), accel: base.accel * accelK(), turn: base.turn * turnK(), slide: base.slide * slideK() } : base;
  let hs = 1;
  if (me) {
    // the wheel turns in over a moment instead of snapping, pull fades as the engine nears top speed,
    // and the steering gets heavier the faster you go, so the car feels like it has some weight
    // (at parking speeds the wheel answers at once, so you can wriggle out of a tight spot)
    c.sw = Math.abs(c.v) < 80 ? steer : (c.sw || 0) + (steer - (c.sw || 0)) * Math.min(1, dt * (steer ? 12 : 18)); steer = c.sw;
    if (gas > 0) gas *= 1 - .5 * Math.min(1, Math.max(0, c.v) / (max * k.top)) ** 2;
    hs = 1 - .28 * Math.min(1, Math.abs(c.v) / 380);
  }
  c.v += gas * (gas > 0 ? k.accel : 200) * dt;
  c.v *= Math.pow(brake ? .12 : gas ? .8 : .45, dt);
  c.v = Math.max(-90, Math.min(max * k.top, c.v));
  c.a += steer * hs * Math.min(1, Math.abs(c.v) / 90) * (brake ? k.turn * 1.45 : k.turn) * dt * Math.sign(c.v);
  const grip = 1 - Math.pow(brake ? .15 : k.slide, dt);
  c.vx += (Math.cos(c.a) * c.v - c.vx) * grip; c.vy += (Math.sin(c.a) * c.v - c.vy) * grip;
  const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt, layer = tryMove(c.layer || 0, c.x, c.y, nx, ny, 14);
  if (layer < 0) { if (Math.abs(c.v) > 140) { if (c === S.car) beep(90, .15); hurtCar(c, (Math.abs(c.v) - 120) * .12, false); } c.v *= -.3; c.vx *= -.3; c.vy *= -.3;
    // nosed in with walls front and back: the player can still wiggle the wheel and pivot out
    if (c === S.player.inCar && steer) c.a += steer * 1.1 * dt; }
  else { c.x = nx; c.y = ny; c.layer = layer; }
}

/** E key: step out of the car, or take the nearest one. Taking a traffic car draws heat. */
export function useVehicle() {
  if (useTrain() || useLocker() || useProperty()) return;
  const { player, cars } = S, c = player.inCar;
  if (c) {
    for (const s of [-1, 1]) {
      const x = c.x + Math.cos(c.a + s * 1.57) * 26, y = c.y + Math.sin(c.a + s * 1.57) * 26;
      if (!solid(x, y, 7, c.layer || 0)) { Object.assign(S.fx, { useAt: S.clock, useCar: c, entering: false }); player.x = x; player.y = y; player.layer = c.layer || 0; player.inCar = null; player.a = c.a; c.v = 0; c.type = 'parked'; c.nav = undefined; return; }
    }
  } else {
    let near: Car | null = null, d = 46;
    for (const o of cars) {
      if (o.type === 'wreck' || (o.layer || 0) !== player.layer) continue;
      let q = Math.hypot(o.x - player.x, o.y - player.y); if (q >= 46) continue;
      if (S.job && Math.hypot(o.x - S.job.x, o.y - S.job.y) < 12) q -= 40; // the car the mission points at wins
      if (q < d) { d = q; near = o; }
    }
    if (near) { Object.assign(S.fx, { useAt: S.clock, useCar: near, entering: true, ex: player.x, ey: player.y }); if (near.type === 'traffic') addHeat(1); near.type = 'player'; near.nav = undefined; player.inCar = near; S.car = near; beep(330); }
  }
}

function pickNext(n: Nav) {
  const e = edges[n.e], end = endNode(e, n.dir);
  const options = end.edges.filter(i => i !== e.id && edges[i].drive);
  const ni = options.length ? options[(Math.random() * options.length) | 0] : e.id, ne = edges[ni];
  const dir = ni === e.id ? -n.dir : ne.a === end.id ? 1 : -1;
  return { e: ni, dir, s: 0, lane: Math.min(n.lane, lanesPerDir(ne) - 1) };
}

/** Which side a car turns to going from edge e (dir) onto nav n: +1 toward its local +z side, -1 the other, 0 straight on. */
function turnSide(e: GEdge, dir: number, n: Nav) {
  const ne = edges[n.e], ax = e.dx * dir, ay = e.dy * dir, bx = ne.dx * n.dir, by = ne.dy * n.dir;
  const cr = (ax * by - ay * bx) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1);
  return n.e === e.id ? 1 : Math.abs(cr) < .3 ? 0 : Math.sign(cr);
}

function steerTraffic(c: Car, dt: number, blocked: boolean) {
  const n = c.nav, e = edges[n.e], end = endNode(e, n.dir);
  const stop = blocked || c.hit > 0 || mustStop(end, e.dx * n.dir, e.dy * n.dir, e.len - n.s);
  // pick the next road a little early, so the blinker comes on before the turn
  if (!n.next && e.len - n.s < 110) { n.next = pickNext(n); c.sig = turnSide(e, n.dir, n.next); }
  if (!stop) n.s += c.v * dt;
  if (n.s >= e.len) {
    const over = n.s - e.len, nx = n.next || pickNext(n);
    Object.assign(n, { e: nx.e, dir: nx.dir, s: over, lane: nx.lane, next: undefined });
    if (edges[n.e].elevated !== e.elevated) c.v = edges[n.e].elevated ? Math.max(c.v, 150) : Math.min(c.v, 120);
  }
  if (c.sig && !n.next && !c.lc && n.s > 35) c.sig = 0; // turn done
  // stuck behind a car for a while on a road with room: signal, then move over a lane
  const per = lanesPerDir(edges[n.e]);
  if (blocked && per > 1 && !c.lc && edges[n.e].len - n.s > 70) {
    c.wait = (c.wait || 0) + dt;
    if (c.wait > 1.2) {
      const l2 = n.lane > 0 ? n.lane - 1 : n.lane + 1, q2 = lanePoint({ ...n, lane: l2, s: n.s }), fx = Math.cos(c.a), fy = Math.sin(c.a);
      const clear = !S.cars.some(o => { if (o === c) return false; const dx = o.x - q2.x, dy = o.y - q2.y, f = dx * fx + dy * fy; return f > -35 && f < 60 && Math.abs(dx * -fy + dy * fx) < 10; });
      if (clear) { const q1 = lanePoint(n); c.sig = Math.sign(-(q2.x - q1.x) * fy + (q2.y - q1.y) * fx) || 1; n.lane = l2; c.lc = 1.4; c.wait = 0; }
    }
  } else if (!blocked) c.wait = 0;
  if (c.lc) { c.lc = Math.max(0, c.lc - dt); if (!c.lc && !n.next) c.sig = 0; }
  const q = lanePoint(n), dx = q.x - c.x, dy = q.y - c.y, k = Math.min(1, dt * (c.lc ? 1.8 : 6));
  if (Math.hypot(dx, dy) > 1.5) c.a = c.lc ? Math.atan2(e.dy * n.dir, e.dx * n.dir) + Math.max(-.25, Math.min(.25, Math.atan2(dy, dx) - Math.atan2(e.dy * n.dir, e.dx * n.dir))) : Math.atan2(dy, dx);
  c.x += dx * k; c.y += dy * k; c.layer = navLayer(n);
}

/** Moves AI traffic along lanes, recycles cars far from the player, and resolves bumps. */
export function updateTraffic(dt: number, inCar: Car | null) {
  const { cars, player, cops } = S, layer = player.layer;
  for (const c of cars) {
    c.hit = Math.max(0, c.hit - dt);
    if (c.type !== 'traffic' || c === inCar || !c.nav) continue;
    if (Math.hypot(c.x - player.x, c.y - player.y) > 2300) { Object.assign(c, trafficCar(700, 1800), { color: c.color, kind: c.kind, hp: undefined }); continue; }
    const fx = Math.cos(c.a), fy = Math.sin(c.a), cl = c.layer || 0;
    const blocked = cars.some(o => {
      if (o === c || (o.layer || 0) !== cl) return false; const dx = o.x - c.x, dy = o.y - c.y, f = dx * fx + dy * fy; return f > 0 && f < 52 && Math.abs(dx * -fy + dy * fx) < 16;
    }) || (!player.inCar && layer === cl && (() => { const dx = player.x - c.x, dy = player.y - c.y, f = dx * fx + dy * fy; return f > 0 && f < 52 && Math.abs(dx * -fy + dy * fx) < 16; })());
    // a driver kept waiting by the player leans on the horn
    const byYou = (() => { const o = player.inCar || player; if ((player.inCar ? player.inCar.layer || 0 : layer) !== cl) return false; const dx = o.x - c.x, dy = o.y - c.y, f = dx * fx + dy * fy; return f > 0 && f < 52 && Math.abs(dx * -fy + dy * fx) < 16; })();
    c.honk = Math.max(0, (c.honk || 0) - dt);
    if (byYou && c.v < 5 && (c.wait || 0) > 1.6 && !c.honk && Math.hypot(c.x - player.x, c.y - player.y) < 400) { honk(); c.honk = 4 + Math.random() * 3; }
    if (byYou && blocked) c.wait = (c.wait || 0) + dt;
    steerTraffic(c, dt, blocked);
  }
  if (inCar) for (const c of cars) {
    if (c === inCar || (c.layer || 0) !== (inCar.layer || 0) || (inCar.air || 0) > 8) continue; const dx = c.x - inCar.x, dy = c.y - inCar.y, d = Math.hypot(dx, dy);
    if (d < 30 && d > 0) {
      // the lighter vehicle gives way: a bike bounces off a box truck, a box truck barely notices a bike
      const ma = cls(inCar).mass, mb = cls(c).mass, share = mb / (ma + mb) * 2;
      const push = (30 - d) * Math.min(1, share); const nx = inCar.x - dx / d * push, ny = inCar.y - dy / d * push;
      if (tryMove(inCar.layer || 0, inCar.x, inCar.y, nx, ny, 14) === (inCar.layer || 0)) { inCar.x = nx; inCar.y = ny; }
      // and the other car gets nudged too (less if it's heavier), so stopped traffic can't box the player in for good
      if (c.type !== 'player') { const give = (30 - d) * Math.min(1, cls(inCar).mass / (cls(inCar).mass + mb)), ox = c.x + dx / d * give, oy = c.y + dy / d * give; if (tryMove(c.layer || 0, c.x, c.y, ox, oy, 14) === (c.layer || 0)) { c.x = ox; c.y = oy; } }
      // only a car driving into the other one loses speed; backing or steering away from it must still work,
      // or a car wedged against stopped traffic can never get out
      const closing = (inCar.vx * dx + inCar.vy * dy) / d; if (closing <= 0) continue;
      if (!c.hit && Math.abs(inCar.v) > 110) { beep(110); if (cops.includes(c)) addHeat(.6); else addHeat(.1); const n = (Math.abs(inCar.v) - 80) * .18 * ma; hurtCar(c, n / mb); hurtCar(inCar, n * .5 / ma * mb); }
      const keep = 1 - .4 * Math.min(1.5, share); c.hit = 1; inCar.v *= keep; inCar.vx *= keep; inCar.vy *= keep;
    }
  }
}

/** Visual height of any car or the player. */
export const bodyHeight = (o: { x: number; y: number; layer?: number }) => heightAt(o.x, o.y, o.layer || 0);
