// Pedestrians walking the sidewalks of the road graph, and the player walking on foot.
import { feedEvent } from '../ui/feed';
import { R } from '../config';
import { benchSpots } from '../world/props';
import { S, Ped, Car, keys } from '../state';
import { nodes, edges, edgePoint, project, GEdge, SIDEWALK } from '../world/roadgraph';
import { solid, tryMove } from '../world/collision';
import { beep } from '../audio/sound';
import { addHeat } from '../police/police';
import { hangOut } from '../world/events';

const walkable = edges.filter(e => e.walk);
const lat = (e: GEdge, side: number) => e.kind === 'trail' ? side * 5 : side * (e.half + SIDEWALK / 2);
const sidewalk = (e: GEdge, dir: number, s: number, side: number) => edgePoint(e, dir > 0 ? s : e.len - s, lat(e, side) * dir);

/** New pedestrian on a random sidewalk, preferably within [near, far] of the player. */
export function ped(near = 0, far = 1200): Ped {
  const p0 = S.player; let e: GEdge, s = 0;
  for (let k = 0; k < 40; k++) {
    e = walkable[(Math.random() * walkable.length) | 0]; s = Math.random() * e.len;
    const q = edgePoint(e, s), d = p0 ? Math.hypot(q.x - p0.x, q.y - p0.y) : (near + far) / 2;
    if (d >= near && d <= far) break;
  }
  const dir = Math.random() < .5 ? 1 : -1, side = Math.random() < .5 ? -1 : 1, q = sidewalk(e, dir, s, side);
  return { x: q.x, y: q.y, a: Math.atan2(e.dy * dir, e.dx * dir), v: R(18, 34), c: `hsl(${Math.random() * 360} 55% 65%)`, scare: 0, e: e.id, dir, s, side, mode: 'walk' };
}

export function walkPlayer(dt: number) {
  const { player } = S;
  player.a += ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * 2.8 * dt;
  const m = (keys.up ? 1 : 0) - (keys.down ? .6 : 0);
  if (m) {
    const roll = S.clock - S.fx.rollAt < .7, v = roll ? 150 : S.aiming || S.crouch ? 50 : 105, nx = player.x + Math.cos(player.a) * m * v * dt, ny = player.y + Math.sin(player.a) * m * v * dt;
    const x0 = player.x, y0 = player.y;
    let l = tryMove(player.layer, player.x, player.y, nx, player.y, 7); if (l >= 0) { player.x = nx; player.layer = l; }
    l = tryMove(player.layer, player.x, player.y, player.x, ny, 7); if (l >= 0) { player.y = ny; player.layer = l; }
    // walking straight into a wall: after a moment she leans on it and pushes
    S.fx.push = m > 0 && Math.hypot(player.x - x0, player.y - y0) < .05 ? S.fx.push + dt : 0;
  } else S.fx.push = 0;
}

/** At the end of a sidewalk: choose the next street at that corner and walk to its start. */
function turnCorner(p: Ped) {
  const e = edges[p.e], end = nodes[p.dir > 0 ? e.b : e.a];
  const opts = end.edges.filter(i => i !== e.id && edges[i].walk);
  const ni = opts.length ? opts[(Math.random() * opts.length) | 0] : e.id, ne = edges[ni];
  const dir = ni === e.id ? -p.dir : ne.a === end.id ? 1 : -1, s = ne.kind === 'trail' ? 0 : Math.min(ne.len / 2, end.r + 4);
  const q = sidewalk(ne, dir, s, p.side);
  p.next = { e: ni, dir, s, lane: 0 }; p.mode = 'go'; p.tx = q.x; p.ty = q.y;
}
/** Back to the nearest sidewalk after running away. */
function rejoin(p: Ped) {
  let best = walkable[0], bd = 1e18, bs = 0, bl = 0;
  for (const e of walkable) { const q = project(e, p.x, p.y), s = Math.max(0, Math.min(e.len, q.s)), pt = edgePoint(e, s), d = (pt.x - p.x) ** 2 + (pt.y - p.y) ** 2; if (d < bd) { bd = d; best = e; bs = s; bl = q.lat; } }
  const side = bl >= 0 ? 1 : -1, q = edgePoint(best, bs, lat(best, side));
  p.next = { e: best.id, dir: 1, s: bs, lane: 0 }; p.side = side; p.mode = 'go'; p.tx = q.x; p.ty = q.y;
}

function step(p: Ped, speed: number, dt: number) {
  if (p.mode === 'free') {
    const nx = p.x + Math.cos(p.a) * speed * dt, ny = p.y + Math.sin(p.a) * speed * dt;
    if (solid(nx, ny, 5)) p.a += Math.PI / 2 + Math.random(); else { p.x = nx; p.y = ny; }
    if (!p.scare) rejoin(p);
  } else if (p.mode === 'go') {
    const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy); p.a = Math.atan2(dy, dx);
    if (d < speed * dt + 1) {
      p.x = p.tx; p.y = p.ty;
      if (p.seat) { p.a = p.seat[2]; p.act = 'sit'; p.actT = 6 + Math.random() * 10; p.seat = undefined; p.tx = p.back[0]; p.ty = p.back[1]; return; }
      Object.assign(p, { e: p.next.e, dir: p.next.dir, s: p.next.s, mode: 'walk' });
    }
    else { p.x += dx / d * speed * dt; p.y += dy / d * speed * dt; }
  } else {
    const e = edges[p.e]; p.s += speed * dt;
    const endR = e.kind === 'trail' ? 0 : nodes[p.dir > 0 ? e.b : e.a].r + 4;
    if (p.s >= e.len - endR) { turnCorner(p); return; }
    const q = sidewalk(e, p.dir, p.s, p.side); p.a = Math.atan2(q.y - p.y, q.x - p.x) || p.a; p.x = q.x; p.y = q.y;
  }
}

/** A pause in someone's walk: sit on a bench close by, talk with whoever is near, dance a little, or just stand. */
function idle(p: Ped) {
  const bench = benchSpots.find(b => Math.hypot(b[0] - p.x, b[1] - p.y) < 45 && !S.peds.some(o => o.act === 'sit' && Math.hypot(o.x - b[0], o.y - b[1]) < 6));
  if (bench && p.mode === 'walk') {
    // walk over to it; step() sits them down on arrival and later walks them back to this spot
    p.seat = bench; p.next = { e: p.e, dir: p.dir, s: p.s, lane: 0 }; p.back = [p.x, p.y]; p.mode = 'go'; p.tx = bench[0]; p.ty = bench[1]; return;
  }
  const friend = S.peds.find(o => o !== p && !o.down && !o.actT && !o.scare && Math.hypot(o.x - p.x, o.y - p.y) < 40);
  if (friend && Math.random() < .7) {
    // face each other and talk for a while
    const t = 4 + Math.random() * 5; p.a = Math.atan2(friend.y - p.y, friend.x - p.x); friend.a = p.a + Math.PI;
    p.act = friend.act = 'chat'; p.actT = friend.actT = t; return;
  }
  const r = Math.random();
  p.act = r < .12 ? 'dance' : r < .45 ? 'chat' : 'wait'; p.actT = 2.5 + Math.random() * 3;
}

/** A bystander hit by gunfire, a car or the bat dies: they fall and stay down, with no blood (PG-13), and fade
 * away after a while. It always costs Jo heat. */
export function kill(p: Ped, from: number) {
  p.dead = true; p.down = 14; p.a = from; p.scare = 0; p.act = undefined; p.actT = 0; p.hang = undefined; p.hangId = undefined; p.seat = undefined;
  addHeat(1); feedEvent('down');
}

export function updatePeds(dt: number, inCar: Car | null) {
  const { peds, player } = S;
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i];
    if (p.dead) { p.down -= dt; if (p.down <= 0) peds[i] = ped(500, 1200); continue; } // gone: someone new walks in far away
    if (p.down) { p.down -= dt; if (p.down <= 0) { p.down = 0; p.scare = 4; p.mode = 'free'; } continue; } // knocked down: gets back up and runs off
    if (Math.hypot(p.x - player.x, p.y - player.y) > 1500) { peds[i] = ped(500, 1200); continue; }
    p.scare = Math.max(0, p.scare - dt);
    if (inCar && (inCar.layer || 0) === 0 && Math.abs(inCar.v) > 60 && (inCar.air || 0) < 6) {
      const d = Math.hypot(p.x - inCar.x, p.y - inCar.y);
      if (d < 20) { feedEvent('runover'); beep(520, .08); kill(p, Math.atan2(p.y - inCar.y, p.x - inCar.x)); p.a = Math.atan2(p.y - inCar.y, p.x - inCar.x); p.x += Math.cos(p.a) * 14; p.y += Math.sin(p.a) * 14; continue; }
      if (d < 70) { p.scare = 1; p.mode = 'free'; p.a = Math.atan2(p.y - inCar.y, p.x - inCar.x); p.actT = 0; p.act = undefined; }
    }
    if (p.hang) { if (p.scare) { p.hang = undefined; p.hangId = undefined; p.act = undefined; p.actT = 0; } else { hangOut(p, dt); continue; } }
    // a little life on the sidewalk: ducking at gunfire, stopping to stare at someone who is down, or to chat
    if (p.actT > 0) { p.actT -= dt; if (p.actT <= 0) p.act = undefined; else continue; }
    if (!p.scare && Math.random() < dt * .4) {
      const hurt = peds.find(o => o.down && Math.hypot(o.x - p.x, o.y - p.y) < 160);
      if (hurt) { p.act = 'gawk'; p.actT = 3 + Math.random() * 3; p.a = Math.atan2(hurt.y - p.y, hurt.x - p.x); continue; }
      if (Math.random() < .08) { idle(p); continue; }
    }
    if (p.scare && p.mode !== 'free') { p.mode = 'free'; p.seat = undefined; }
    step(p, p.v * (p.scare ? 3 : 1), dt);
  }
}
