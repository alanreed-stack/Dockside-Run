// Heat (wanted level), police spawning and chase AI, losing them, getting busted, and the respray garage.
// Cops chase what they can see. Once they lose sight of you they search around where you were last seen
// (the red ring on the minimap); get out of that ring and stay unseen and the heat drops fast.
// At 4 stars a helicopter joins in, and at 5 stars roadblocks go up across the road ahead.
import { smokeBlocks } from '../combat/smoke';
import { feedEvent } from '../ui/feed';
import { angDiff, R } from '../config';
import { S, Car } from '../state';
import { roadPoint, nearestNode, route, nodes } from '../world/roadgraph';
import { sight } from '../world/collision';
import { zone } from '../world/districts';
import { beep } from '../audio/sound';
import { toast } from '../ui/hud';
import { earn } from '../missions/jobs';
import { mkCar, drive } from '../vehicles/traffic';

export function addHeat(n: number) {
  const before = Math.ceil(S.heat); S.heat = Math.min(5, S.heat + n); S.unseen = 0;
  S.seen = { x: S.player.x, y: S.player.y }; // a crime gives your position away
  const now = Math.ceil(S.heat);
  if (now > before) { feedEvent(now >= 5 ? 'star5' : now >= 4 ? 'star4' : now >= 3 ? 'star3' : 'star1'); toast(now === 4 ? 'Heat rising: helicopter inbound' : now === 5 ? 'Heat rising: roadblocks ahead' : 'Heat rising'); beep(220, .2); }
}

/** How far the search spreads from where you were last seen. */
export const searchRadius = () => 300 + S.heat * 40;

/** Can this cop (or the helicopter) see the player right now? */
function sees(c: { x: number; y: number; layer?: number }) {
  const { player } = S, d = Math.hypot(player.x - c.x, player.y - c.y);
  if ((c.layer || 0) !== player.layer) return d < 220;
  return d < 420 && (d < 60 || sight(c.x, c.y, player.x, player.y) && !smokeBlocks(c.x, c.y, player.x, player.y));
}

/** The helicopter at 4 stars and up. Returns true if it can see the player. */
function updateHeli(dt: number) {
  const { player } = S;
  if (S.heat <= 3) { if (S.heli) { S.heli.leave += dt; S.heli.h += dt * 40; if (S.heli.leave > 6) S.heli = null; } return false; }
  if (!S.heli) { const a = Math.random() * 6.3; S.heli = { x: player.x + Math.cos(a) * 900, y: player.y + Math.sin(a) * 900, h: 150, a: 0, leave: 0 }; }
  const h = S.heli, tx = S.seen ? S.seen.x : player.x, ty = S.seen ? S.seen.y : player.y, d = Math.hypot(tx - h.x, ty - h.y);
  h.leave = 0; h.h += (150 - h.h) * Math.min(1, dt);
  // flies at 190 u/s: a fast car on open road can outrun it
  if (d > 30) { const v = Math.min(d, 190 * dt); h.x += (tx - h.x) / d * v; h.y += (ty - h.y) / d * v; h.a += angDiff(Math.atan2(ty - h.y, tx - h.x), h.a) * Math.min(1, dt * 2); }
  return Math.hypot(player.x - h.x, player.y - h.y) < 240;
}

/** At 5 stars: two cruisers parked across the road a few blocks ahead of the player. */
function updateRoadblocks(dt: number) {
  const { player } = S;
  const old = (c: Car) => c.block && Math.hypot(c.x - player.x, c.y - player.y) > 1500;
  if (S.cops.some(old)) { S.cars = S.cars.filter(c => !old(c)); S.cops = S.cops.filter(c => !old(c)); }
  S.blockT -= dt;
  if (S.heat <= 4 || S.blockT > 0 || !player.inCar || Math.abs(player.inCar.v) < 60) return;
  S.blockT = 22;
  const a = player.inCar.v > 0 ? player.inCar.a : player.inCar.a + Math.PI;
  let best = -1, score = 1e9;
  for (const n of nodes) {
    if (n.deck !== (player.layer === 1)) continue;
    const dx = n.x - player.x, dy = n.y - player.y, d = Math.hypot(dx, dy); if (d < 450 || d > 900) continue;
    const off = Math.abs(angDiff(Math.atan2(dy, dx), a)); if (off > .45) continue;
    const s = Math.abs(d - 650) + off * 400; if (s < score) { score = s; best = n.id; }
  }
  if (best < 0) return;
  const n = nodes[best], across = Math.atan2(n.y - player.y, n.x - player.x) + Math.PI / 2;
  for (const k of [-1, 1]) {
    const c = mkCar(n.x + Math.cos(across) * k * 15, n.y + Math.sin(across) * k * 15, across + (k > 0 ? 0 : Math.PI) + R(-.2, .2), '#f4f6f8', 'cop');
    c.block = true; c.layer = player.layer; S.cops.push(c); S.cars.push(c);
  }
}

/** Returns true if the player got busted; the caller restarts the round. */
export function updatePolice(dt: number, inCar: Car | null) {
  const { player } = S;
  const want = Math.ceil(S.heat); S.copTimer -= dt;
  if (S.cops.filter(c => !c.block).length < want && S.copTimer <= 0) {
    let p: { x: number; y: number }, n = 0;
    do p = roadPoint(); while ((Math.hypot(p.x - player.x, p.y - player.y) < 600 || Math.hypot(p.x - player.x, p.y - player.y) > 1400) && ++n < 80);
    const c = mkCar(p.x, p.y, Math.random() * 6.3, '#f4f6f8', 'cop'); S.cops.push(c); S.cars.push(c); S.copTimer = 2;
  }
  let seen = updateHeli(dt) && !smokeBlocks(player.x, player.y, player.x, player.y), close = false; // the helicopter can't see into smoke
  for (const c of S.cops) if (c !== player.inCar && c.type !== 'wreck' && sees(c)) seen = true;
  if (seen) S.seen = { x: player.x, y: player.y };
  updateRoadblocks(dt);
  for (const c of S.cops) {
    if (c === player.inCar || c.type === 'wreck') continue;
    const d = Math.hypot(player.x - c.x, player.y - c.y);
    if (d < 48 && (c.layer || 0) === player.layer) close = true;
    if (c.block) continue; // roadblock cruisers stay put
    if (c.stun > 0) { c.stun -= dt; c.v *= Math.pow(.05, dt); c.vx *= Math.pow(.05, dt); c.vy *= Math.pow(.05, dt); continue; } // tased: stalled for a moment
    // chase the player while they are seen; otherwise sweep spots around where they were last seen
    let gx = player.x, gy = player.y;
    if (!seen && S.seen) {
      if (!c.search || Math.hypot(c.search.x - c.x, c.search.y - c.y) < 60) {
        const r = searchRadius() * Math.sqrt(Math.random()), t = Math.random() * 6.3;
        c.search = { x: S.seen.x + Math.cos(t) * r, y: S.seen.y + Math.sin(t) * r }; c.path = null;
      }
      gx = c.search.x; gy = c.search.y;
    } else c.search = null;
    const gd = Math.hypot(gx - c.x, gy - c.y);
    // follow the road graph toward the goal, then go straight for it when close
    let tx = gx, ty = gy;
    const sameLayer = (c.layer || 0) === player.layer;
    if (gd > 220 || !sameLayer) {
      c.pathT = (c.pathT || 0) - dt;
      if (!c.path || !c.path.length || c.pathT <= 0) { c.path = route(nearestNode(c.x, c.y, c.layer || 0), nearestNode(gx, gy, seen ? player.layer : 0)); c.pathT = .6; }
      while (c.path.length > 1 && Math.hypot(nodes[c.path[0]].x - c.x, nodes[c.path[0]].y - c.y) < 50) c.path.shift();
      const n = nodes[c.path[0]]; if (n && (c.path.length > 1 || !sameLayer || gd > 220)) { tx = n.x; ty = n.y; }
    }
    const turn = angDiff(Math.atan2(ty - c.y, tx - c.x), c.a), top = (seen ? 200 + S.heat * 24 : 160) * (c.hp !== undefined && c.hp < 30 ? .7 : 1);
    if (c.stuck > 0) { c.stuck -= dt; drive(c, dt, -1, turn > 0 ? 1 : -1, false, 200); }
    else {
      const ox = c.x, oy = c.y; drive(c, dt, Math.abs(turn) > 1 && c.v > 90 ? 0 : 1, Math.max(-1, Math.min(1, turn * 3)), false, top);
      c.slow = Math.hypot(c.x - ox, c.y - oy) < 20 * dt && gd > 60 ? (c.slow || 0) + dt : 0; if (c.slow > .7) { c.stuck = .8; c.slow = 0; }
    }
  }
  S.searching = S.heat > 0 && !seen;
  if (S.heat > 0) {
    if (!seen) {
      S.unseen += dt;
      // still inside the search ring: the heat only creeps down; outside it, it falls off quickly
      const inside = S.seen && Math.hypot(player.x - S.seen.x, player.y - S.seen.y) < searchRadius();
      if (S.unseen > 4) { S.heat = Math.max(0, S.heat - dt * (inside ? .12 : .6)); if (!S.heat) { toast('You lost them'); S.seen = null; } }
    } else S.unseen = 0;
    const slow = !inCar || Math.abs(inCar.v) < 45;
    S.bust = close && slow ? S.bust + dt : Math.max(0, S.bust - dt);
    if (S.bust > 1.6) { const fine = Math.min(S.cash, 250); earn(-fine); toast(`Busted! Fined $${fine}`); beep(150, .5); return true; }
  }
  if (!S.heat && S.cops.length) { S.cars = S.cars.filter(c => c === player.inCar || !S.cops.includes(c)); S.cops = []; }
  // Big Clutch Garage: a respray clears the heat, and the crew knock the dents out for free
  const [gx, gy, gw, gh] = zone('garage').rect;
  if (inCar && inCar.x > gx && inCar.x < gx + gw && inCar.y > gy && inCar.y < gy + gh) {
    if (S.heat) { S.heat = 0; S.seen = null; inCar.color = `hsl(${Math.random() * 360} 70% 55%)`; inCar.hp = 100; toast('Resprayed. Heat gone.'); beep(660, .2); }
    else if (inCar.hp !== undefined && inCar.hp < 100) { inCar.hp = 100; toast('Repaired'); beep(660, .12); }
  }
  return false;
}
