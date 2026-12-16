// Street-race rivals: side races put Jo on a grid with three other drivers. A 3-second countdown holds
// everyone, then the rivals run the same checkpoints on the road graph. Jo's finishing place sets the pay.
// Rivals drive a little faster when they're far behind and a little slower when they're far ahead.
import { S, Car } from '../state';
import { mkCar } from '../vehicles/traffic';
import { drive } from '../vehicles/traffic';
import { nodes } from '../world/roadgraph';
import { angDiff } from '../config';
import { lastPath } from './missions';
import { solid } from '../world/collision';
import { beep } from '../audio/sound';
import { toast } from '../ui/hud';
import type { Mission } from './missions';

export const RIVALS = [
  { name: 'Tia Turbo', color: '#ff2e88', skill: 1.02 },
  { name: 'Grits McGee', color: '#29e0c9', skill: .97 },
  { name: 'Lowkey Lou', color: '#f5d000', skill: .93 },
];
const KEY = 'dockside-racing', COUNT = 3;
export const record = { wins: 0, races: 0 };
try { Object.assign(record, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* storage blocked */ }
const saveRecord = () => { try { localStorage.setItem(KEY, JSON.stringify(record)); } catch (e) { /* storage blocked */ } };

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const ORD = ['1st', '2nd', '3rd', '4th'];
export const ordinal = (n: number) => ORD[n - 1] || `${n}th`;

/** Lines up the rivals beside and behind Jo, facing the first checkpoint, and starts the countdown. */
export function startRivals(m: Mission) {
  const p = S.player, g = m.goals[0], a = Math.atan2(g.y - p.y, g.x - p.x), fx = Math.cos(a), fy = Math.sin(a);
  const grid = [[0, 22], [-55, 0], [-55, 22]]; // [behind, beside] Jo, in the lanes
  m.rivals = RIVALS.map((r, i) => {
    let [back, lat] = grid[i], x = 0, y = 0;
    for (let k = 0; k < 6; k++) {
      x = p.x + fx * back - fy * lat; y = p.y + fy * back + fx * lat;
      if (!solid(x, y, 16)) break; if (k % 2) { lat = 0; back -= 50; } else lat = -lat;
    }
    const c = mkCar(x, y, a, r.color, 'npc', 'sports');
    c.rival = { name: r.name, next: 0, done: 0, skill: r.skill, k: 0, stuckT: 0 }; S.cars.push(c); return c;
  });
  m.path = lastPath; m.count = COUNT; m.time = 0; m.raceT = 0; toast('3');
}

/** Jo's place right now: rivals that have finished, or are further along the checkpoints, are ahead. */
export function place(m: Mission) {
  const mine = m.i * 1e5 - dist(S.player, m.goals[Math.min(m.i, m.goals.length - 1)]);
  return 1 + m.rivals.filter(c => c.rival && (c.rival.done > 0 || (c.rival.next * 1e5 - dist(c, m.goals[Math.min(c.rival.next, m.goals.length - 1)])) > mine)).length;
}

/** Counts down, then drives the rivals. Returns true while the countdown still holds everyone. */
export function updateRivals(m: Mission, dt: number) {
  if (m.count > 0) {
    const before = Math.ceil(m.count); m.count -= dt; const now = Math.ceil(m.count);
    if (now !== before) { if (now > 0) { toast(String(now)); beep(520, .12); } else { toast('GO!'); beep(1040, .3); } }
    return m.count > 0;
  }
  m.raceT += dt;
  for (const c of m.rivals) {
    const r = c.rival; if (!r || c.type !== 'npc') continue;
    if (r.done) { const k = Math.pow(.2, dt); c.v *= k; c.vx *= k; c.vy *= k; c.x += c.vx * dt; c.y += c.vy * dt; continue; } // coasts to a stop past the line
    // checkpoints count when passed close by, or once the rival is past that point on the route
    const g = m.goals[r.next];
    // (at the end of the route there is no node past the finish, so being near it is enough)
    if (dist(c, g) < 70 || r.k > (g.pi ?? 1e9) || (r.k >= m.path.length - 1 && dist(c, g) < 160)) { r.next++; if (r.next >= m.goals.length) { r.done = m.raceT; toast(`${r.name} finished`); continue; } }
    // rubber band: far behind Jo, push harder; far ahead, ease off
    const gap = (m.i - r.next) * 420, top = 300 * r.skill * (gap > 600 ? 1.08 : gap < -600 ? .86 : 1);
    follow(m, c, dt, top);
  }
  return false;
}

/** Drives a rival along the race route. A rival that hasn't reached the next route node in 6 s is put back on the route. */
function follow(m: Mission, c: Car, dt: number, top: number) {
  const r = c.rival, path = m.path, N = path.length;
  const at = (k: number) => nodes[path[Math.min(k, N - 1)]];
  const past = (k: number) => { const a = at(k), b = at(k + 1); return (a.x - c.x) * (b.x - a.x) + (a.y - c.y) * (b.y - a.y) < 0; };
  const k0 = r.k;
  while (r.k < N - 1 && (dist(c, at(r.k)) < 55 || past(r.k))) r.k++;
  r.stuckT = r.k !== k0 ? 0 : r.stuckT + dt; // time since the last route node was reached
  const n = at(r.k), turn = angDiff(Math.atan2(n.y - c.y, n.x - c.x), c.a), sharp = Math.abs(turn);
  if (c.stuck > 0) { c.stuck -= dt; drive(c, dt, -1, turn > 0 ? 1 : -1, false, 150); return; }
  const gas = sharp > 1 && c.v > 70 ? -.6 : sharp > .5 && c.v > 120 ? 0 : 1, ox = c.x, oy = c.y;
  drive(c, dt, gas, Math.max(-1, Math.min(1, turn * 3)), false, top);
  const slow = Math.hypot(c.x - ox, c.y - oy) < 15 * dt;
  c.slow = slow ? (c.slow || 0) + dt : 0; if (c.slow > .8) { c.stuck = .8; c.slow = 0; }
  if (r.stuckT > 6) {
    const a = at(r.k), b = at(r.k + 1); c.x = a.x; c.y = a.y; c.a = Math.atan2(b.y - a.y, b.x - a.x); c.v = c.vx = c.vy = 0; c.layer = a.deck ? 1 : 0; r.stuckT = 0;
  }
}

/** Jo crossed the finish: pay by place and keep the record. */
export function finishRace(m: Mission) {
  const at = place(m), share = [1.5, .5, .25, 0][at - 1] ?? 0, pay = Math.round(m.pay * share / 10) * 10;
  record.races++; if (at === 1) record.wins++; saveRecord();
  return { at, pay };
}

/** Takes the rivals off the map (one Jo has taken over stays, as her car). */
export function clearRivals(m: Mission) {
  if (!m?.rivals) return;
  S.cars = S.cars.filter(c => !m.rivals.includes(c) || c === S.player.inCar);
  for (const c of m.rivals) if (c === S.player.inCar) c.rival = undefined;
  m.rivals = null;
}
