// Scripted story chapters made of steps, for Act 3's heist and its fallout. Each step is one thing to do:
// go somewhere (in a car, on foot, or in a particular vehicle), hold a spot for a few seconds while the crew
// works, lose the police, or ram a fleeing car to a stop. Steps can say lines, set the heat, and bring
// vehicles onto the map. Cars a chapter brings are taken away when it ends.
import { guns, owned, select, TASER, SMOKE } from '../combat/arsenal';
import { smokeCount } from '../combat/smoke';
import { saveGarage } from './shop';
import { S, Car } from '../state';
import { nodes, nearestNode, route } from '../world/roadgraph';
import { zone } from '../world/districts';
import D from '../../data/districts.json';
import { angDiff } from '../config';
import { mkCar } from '../vehicles/traffic';
import { steerTo } from '../vehicles/racer';
import { beep } from '../audio/sound';
import { toast } from '../ui/hud';
import { say, talking } from '../ui/talk';
import { peachDoor } from '../world/peachline';
import type { Line } from './story';
import type { VKind } from '../vehicles/classes';
import { STATIONS } from '../world/rail';
import { ride } from '../vehicles/train';
import { truckSpots, gameState } from '../world/events';
import { lastPhoto } from '../ui/camera';
import { keyName, keyOf } from '../ui/keymap';

/** A place: 'garage', 'door' (the Peachline service door, on foot), 'dock' (the street in front of it),
 *  'hideout' (a quiet street near the tower), 'beltline' (by the food trucks), 'station:<n>' (a PeachRail ring),
 *  'zone:<id>', 'seed:<id>', or the id of a car the chapter brought. */
export type Spot = string;
export interface Step {
  text: string;
  at?: Spot;
  need?: 'car' | 'foot' | 'train' | string;  // 'car', 'foot', 'train' (on a train stopped at `at`), or the id of a car the chapter brought
  photo?: boolean;                // done once a phone photo is taken near `at`
  beat?: string;                  // a race: fails if this fleeing car reaches its goal first
  game?: boolean;                 // it's game night at the Dome from this step on
  give?: number;                  // the crew hands Jo this weapon (by index), loaded
  smoke?: boolean;                // done once Jo pops a smoke grenade
  zap?: string;                   // done once this car is hit with the taser
  hit?: string; hp?: number;      // done once this car is damaged down to hp (40 by default)
  hold?: number;                  // seconds to stay there once arrived
  lose?: boolean;                 // done once the heat is gone
  chase?: number;                 // rams needed to stop the car at `at`
  heat?: number;                  // heat when the step starts
  time?: boolean;                 // on the clock: the time allowed comes from the driving distance
  say?: Line[];
  spawn?: { id: string; kind: VKind; at: Spot; color: string; flee?: Spot; lead?: number; who?: string; label?: string; truck?: number; top?: number }; // top: how fast it flees // lead: head start along the flee route; who: the driver's name; label: what to call the vehicle; truck: food truck look
}

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** A fair clock for driving from a to b: the road route at 115 u/s (traffic, corners, the odd bump), plus 25 s to get going. */
export function driveTime(a: { x: number; y: number }, b: { x: number; y: number }) {
  const path = route(nearestNode(a.x, a.y), nearestNode(b.x, b.y));
  let len = 0; for (let i = 1; i < path.length; i++) len += Math.hypot(nodes[path[i]].x - nodes[path[i - 1]].x, nodes[path[i]].y - nodes[path[i - 1]].y);
  if (!len) len = dist(a, b) * 1.4;
  return Math.round(len / 115 + 25);
}
let snap: (x: number, y: number) => { x: number; y: number };

/** Where a spot is right now. */
function where(m: any, at: Spot): { x: number; y: number } | null {
  if (!at) return null;
  if (m.cars[at]) return m.cars[at];
  if (at === 'door') return peachDoor(10);
  if (at === 'dock') { const d = peachDoor(10); return snap(d.x, d.y); }
  if (at === 'hideout') { const d = peachDoor(10); return snap(d.x + 320, d.y + 140); }
  if (at === 'beltline') { const t = truckSpots[2] || truckSpots[0]; return snap(t.x, t.y); }
  if (at.startsWith('station:')) return STATIONS[+at.slice(8)].pad;
  if (at === 'garage') { const [x, y, w, h] = zone('garage').rect; return snap(x + w / 2, y + h / 2); }
  const [k, id] = at.split(':');
  if (k === 'zone') { const [x, y, w, h] = zone(id as any).rect; return snap(x + w / 2, y + h / 2); }
  if (k === 'seed') { const s = D.seeds.find(s => s.id === id)!; return snap(s.x, s.y); }
  return null;
}

/** Starts a stepped chapter: m already has its title, pay and outro. */
export function startHeist(m: any, steps: Step[], spotNear: typeof snap) {
  snap = spotNear; m.steps = steps; m.cars = {}; m.goals = []; m.i = 0; m.held = 0; m.rams = 0; m.lastHit = 0;
  enter(m);
}

function enter(m: any) {
  const st: Step = m.steps[m.i]; if (!st) return;
  if (st.spawn) {
    const p = where(m, st.spawn.at), c = mkCar(p.x + 30, p.y + 30, Math.random() * 6.3, st.spawn.color, st.spawn.flee ? 'npc' : 'parked', st.spawn.kind);
    if (st.spawn.flee) {
      c.flee = where(m, st.spawn.flee); c.v = 60;
      if (st.spawn.lead) { // move him along his escape route before the chase starts
        const path = route(nearestNode(c.x, c.y), nearestNode(c.flee.x, c.flee.y)); let run = 0;
        for (let i = 1; i < path.length && run < st.spawn.lead; i++) { const a = nodes[path[i - 1]], b = nodes[path[i]]; if (b.deck) break; run += Math.hypot(b.x - a.x, b.y - a.y); c.x = b.x; c.y = b.y; c.a = Math.atan2(b.y - a.y, b.x - a.x); }
      }
    }
    if (st.spawn.truck !== undefined) c.truck = st.spawn.truck;
    if (st.spawn.top) c.fleeTop = st.spawn.top;
    m.cars[st.spawn.id] = c; m.who = { ...m.who, [st.spawn.id]: st.spawn.who || 'Lenny' }; m.labels = { ...m.labels, [st.spawn.id]: st.spawn.label }; S.cars.push(c);
  }
  if (st.game) gameState.force = true;
  if (st.give !== undefined) { const g = guns[st.give]; owned.add(st.give); S.ammo[st.give] = Math.max(S.ammo[st.give] || 0, g.start || 0); S.mag[st.give] = g.mag || 0; select(st.give); saveGarage(); }
  m.smoke0 = smokeCount();
  m.stepAt = S.clock;
  if (st.heat) { S.heat = Math.max(S.heat, st.heat); S.seen = { x: S.player.x, y: S.player.y }; }
  if (st.say) say(...st.say);
  m.held = 0; m.rams = 0; const to = st.time && where(m, st.at); m.stepTime = to ? driveTime(S.player, to) : 0;
  toast(st.text); aimAt(m);
}

function aimAt(m: any) {
  const st: Step = m.steps[m.i], p = st && where(m, st.at);
  S.job = p ? { x: p.x, y: p.y, stage: 1, time: 0, pay: 0 } : null;
}

/** Lenny's car runs for the exit along the road graph. */
const flee = (c: Car, dt: number) => {
  if (c.stun > 0) { c.stun -= dt; const k = Math.pow(.05, dt); c.v *= k; c.vx *= k; c.vy *= k; c.x += c.vx * dt; c.y += c.vy * dt; return; } // tased: stalls for a moment
  if (c.flee) steerTo(c, c.flee, dt, c.fleeTop || 205);
};

/** Runs the current step. Returns 'done' when the last step is finished, or a reason when the chapter fails. */
export function updateHeist(m: any, dt: number): 'done' | string | null {
  const st: Step = m.steps[m.i], { player } = S, car = player.inCar;
  // while the crew is talking, the clock holds and a fleeing car waits for the lines to finish
  const hush = talking();
  for (const c of Object.values<Car>(m.cars)) if (c.type === 'npc' && !hush) flee(c, dt);
  if (m.stepTime > 0 && !hush) { m.stepTime -= dt; if (m.stepTime <= 0) return 'out of time'; }
  let ok = false;
  if (st.lose) ok = S.heat <= 0;
  else if (st.chase) {
    const c: Car = m.cars[st.at];
    const who = m.who?.[st.at] || 'Lenny';
    if (c.flee && dist(c, c.flee) < 120) return `${who} got away`;
    if (dist(player, c) > 1900) return `you lost ${who}`;
    if (car && c.hit > m.lastHit + .5) { m.rams++; c.v *= .25; beep(300, .1); toast(m.rams >= st.chase ? `${who} is stopped!` : `Rammed ${m.rams} of ${st.chase}`); }
    m.lastHit = c.hit;
    if (m.rams >= st.chase) { c.type = 'parked'; c.v = c.vx = c.vy = 0; c.flee = null; ok = true; }
    S.job = { x: c.x, y: c.y, stage: 1, time: 0, pay: 0 };
  } else if (st.zap || st.hit) {
    // stop a fleeing car: with the taser (zap), or by damaging it with anything (hit)
    const id = st.zap || st.hit, c: Car = m.cars[id], who = m.who?.[id] || 'they';
    if (c.flee && dist(c, c.flee) < 120) return `${who} got away`;
    if (dist(player, c) > 1900) return `you lost ${who}`;
    ok = st.zap ? c.stun > 0 : (c.hp ?? 100) <= (st.hp ?? 40);
    if (ok) { c.type = 'parked'; c.v = c.vx = c.vy = 0; c.flee = null; c.stun = 0; toast(`${who} is stopped!`); }
    m.warn = st.zap && dist(player, c) < 200 && S.wi !== TASER ? `Switch to the taser (${TASER + 1}) and fire` : null;
    S.job = { x: c.x, y: c.y, stage: 1, time: 0, pay: 0 };
  } else if (st.smoke) {
    ok = smokeCount() > m.smoke0;
    m.warn = S.wi !== SMOKE ? `Switch to the smoke grenade (${SMOKE + 1}) and fire` : null;
    S.job = null;
  } else if (st.need === 'train') {
    // riding PeachRail: done when Jo's train has stopped at the station
    const t = ride.on, sy = STATIONS[+st.at.slice(8)].y;
    m.warn = t ? null : 'Get on the train: stand on the orange ring and press ' + keyName(keyOf('use')) + ' when it pulls in';
    ok = !!t && t.dwell > 0 && Math.abs(t.y - sy) < 2;
    if (!t) { const st0 = STATIONS.reduce((a, b) => dist(b.pad, player) < dist(a.pad, player) ? b : a); S.job = { x: st0.pad.x, y: st0.pad.y, stage: 1, time: 0, pay: 0 }; }
    else S.job = { x: STATIONS[+st.at.slice(8)].pad.x, y: STATIONS[+st.at.slice(8)].pad.y, stage: 1, time: 0, pay: 0 };
  } else if (st.photo) {
    const p = where(m, st.at);
    ok = lastPhoto.at >= m.stepAt && dist(lastPhoto, p) < 160;
    m.warn = dist(player, p) < 160 ? `Take the photo: ${keyName(keyOf('phone'))}, then 6` : null;
  } else {
    if (st.beat) { const c: Car = m.cars[st.beat]; if (c?.flee && dist(c, c.flee) < 120) return `${m.who?.[st.beat] || 'they'} got there first`; }
    const p = where(m, st.at);
    if (p && player.layer === 0 && dist(player, p) < (st.need === 'foot' ? 30 : 44)) {
      const need = st.need, want = need && need !== 'car' && need !== 'foot' ? m.cars[need] : null;
      if (need === 'car' && !car) { m.warn = 'Get a car first'; }
      else if (need === 'foot' && car) { m.warn = 'Get out and go on foot'; }
      else if (want && car !== want) { m.warn = `Bring the ${m.labels?.[need] || (want.kind === 'boxtruck' ? 'box truck' : 'getaway car')}`; }
      else if (st.hold && (m.held += dt) < st.hold) { m.warn = null; }
      else ok = true;
    } else { m.warn = null; if (st.hold) m.held = Math.max(0, m.held - dt * .5); }
    if (p && m.cars[st.at]) S.job = { x: p.x, y: p.y, stage: 1, time: 0, pay: 0 }; // follow a car target
  }
  if (!ok) return null;
  // a race won: the rival pulls over where they are instead of driving into the finish behind Jo
  if (st.beat) { const c: Car = m.cars[st.beat]; if (c) { c.flee = null; c.type = 'parked'; c.v = c.vx = c.vy = 0; } }
  beep(880, .1); m.i++; m.warn = null;
  if (m.i >= m.steps.length) return 'done';
  enter(m); return null;
}

/** The banner line for a stepped chapter. */
export function heistLine(m: any) {
  const st: Step = m.steps[m.i]; if (!st) return m.title;
  const hold = st.hold && m.held > 0 ? ` · ${Math.ceil(st.hold - m.held)}s` : '', clock = m.stepTime > 0 ? ` · ${Math.ceil(m.stepTime)}s` : '';
  return `${m.title}: ${m.warn || st.text}${hold}${clock}`;
}

/** Takes away the cars a chapter brought, except the one the player is sitting in. */
export function clearHeist(m: any) {
  if (!m?.cars) return;
  gameState.force = null;
  for (const c of Object.values<Car>(m.cars)) if (c !== S.player.inCar) { S.cars = S.cars.filter(o => o !== c); }
    else { c.type = 'player'; c.flee = null; }
}
