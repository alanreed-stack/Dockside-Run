// Heat (wanted level), police spawning and chase AI, losing them, getting busted, and the respray garage.
import { angDiff } from '../config';
import { S, Car } from '../state';
import { roadPoint, nearestNode, route, nodes } from '../world/roadgraph';
import { zone } from '../world/districts';
import { beep } from '../audio/sound';
import { toast } from '../ui/hud';
import { earn } from '../missions/jobs';
import { mkCar, drive } from '../vehicles/traffic';

export function addHeat(n: number) {
  const before = Math.ceil(S.heat); S.heat = Math.min(5, S.heat + n); S.unseen = 0;
  if (Math.ceil(S.heat) > before) { toast('Heat rising'); beep(220, .2); }
}

/** Returns true if the player got busted; the caller restarts the round. */
export function updatePolice(dt: number, inCar: Car | null) {
  const { player } = S;
  const want = Math.ceil(S.heat); S.copTimer -= dt;
  if (S.cops.length < want && S.copTimer <= 0) {
    let p: { x: number; y: number }, n = 0;
    do p = roadPoint(); while ((Math.hypot(p.x - player.x, p.y - player.y) < 600 || Math.hypot(p.x - player.x, p.y - player.y) > 1400) && ++n < 80);
    const c = mkCar(p.x, p.y, Math.random() * 6.3, '#f4f6f8', 'cop'); S.cops.push(c); S.cars.push(c); S.copTimer = 2;
  }
  let seen = false, close = false;
  for (const c of S.cops) {
    if (c === player.inCar || c.type === 'wreck') continue;
    const d = Math.hypot(player.x - c.x, player.y - c.y);
    if (d < 420) seen = true; if (d < 48 && (c.layer || 0) === player.layer) close = true;
    // follow the road graph toward the player, then go straight for them when close
    let tx = player.x, ty = player.y;
    const sameLayer = (c.layer || 0) === player.layer;
    if (d > 220 || !sameLayer) {
      c.pathT = (c.pathT || 0) - dt;
      if (!c.path || c.pathT <= 0) { c.path = route(nearestNode(c.x, c.y, c.layer || 0), nearestNode(player.x, player.y, player.layer)); c.pathT = .6; }
      while (c.path.length > 1 && Math.hypot(nodes[c.path[0]].x - c.x, nodes[c.path[0]].y - c.y) < 50) c.path.shift();
      const n = nodes[c.path[0]]; if (c.path.length > 1 || !sameLayer || d > 220) { tx = n.x; ty = n.y; }
    }
    const turn = angDiff(Math.atan2(ty - c.y, tx - c.x), c.a);
    if (c.stuck > 0) { c.stuck -= dt; drive(c, dt, -1, turn > 0 ? 1 : -1, false, 200); }
    else {
      const ox = c.x, oy = c.y; drive(c, dt, Math.abs(turn) > 1 && c.v > 90 ? 0 : 1, Math.max(-1, Math.min(1, turn * 3)), false, 200 + S.heat * 24);
      c.slow = Math.hypot(c.x - ox, c.y - oy) < 20 * dt && d > 60 ? (c.slow || 0) + dt : 0; if (c.slow > .7) { c.stuck = .8; c.slow = 0; }
    }
  }
  if (S.heat > 0) {
    if (!seen) { S.unseen += dt; if (S.unseen > 5) { S.heat = Math.max(0, S.heat - dt * .45); if (!S.heat) toast('You lost them'); } } else S.unseen = 0;
    const slow = !inCar || Math.abs(inCar.v) < 45;
    S.bust = close && slow ? S.bust + dt : Math.max(0, S.bust - dt);
    if (S.bust > 1.6) { const fine = Math.min(S.cash, 250); earn(-fine); toast(`Busted! Fined $${fine}`); beep(150, .5); return true; }
  }
  if (!S.heat && S.cops.length) { S.cars = S.cars.filter(c => c === player.inCar || !S.cops.includes(c)); S.cops = []; }
  const [gx, gy, gw, gh] = zone('garage').rect;
  if (inCar && S.heat && inCar.x > gx && inCar.x < gx + gw && inCar.y > gy && inCar.y < gy + gh) {
    S.heat = 0; inCar.color = `hsl(${Math.random() * 360} 70% 55%)`; toast('Resprayed. Heat gone.'); beep(660, .2);
  }
  return false;
}
