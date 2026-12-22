// Time trials: three fixed courses around town, each starting at a checkered flag. Stop a car at a flag and,
// after a 3-2-1, the clock runs: hit every checkpoint ring in order and cross the finish. Beat the bronze,
// silver or gold time for a medal (each medal pays once). The best run is saved with a ghost of the car,
// which races alongside next time. The courses come from the road graph with a fixed seed.
import { S } from '../state';
import { nodes, edges, route, nearestNode } from '../world/roadgraph';
import { zone } from '../world/districts';
import { solid } from '../world/collision';
import { earn } from './jobs';
import { toast } from '../ui/hud';
import { beep } from '../audio/sound';

export interface Check { x: number; y: number; layer: number }
export interface Course { name: string; start: Check; a: number; checks: Check[]; len: number; medals: [number, number, number] }
export interface Record { best: number; medal: number; ghost: number[] } // medal: 0 none, 1 bronze, 2 silver, 3 gold; ghost: x,y,a every GHOST_DT
export const MEDALS = ['', 'Bronze', 'Silver', 'Gold'], MEDAL_PAY = [0, 300, 600, 1200];
export const GHOST_DT = .1;
const KEY = 'dockside-trials', NAMES = ['Peach Loop', 'Riverside Sprint', 'Midtown Mile'], HIT = 50, START_R = 40, GIVE_UP = 30;

export const courses: Course[] = [];
export const records: (Record | null)[] = [null, null, null];
/** The run in progress: which course, the countdown, the clock, the next checkpoint and the ghost being recorded. */
export const trial = { on: -1, count: 0, t: 0, i: 0, rec: [] as number[], recT: 0, lastSplit: 0, block: -1 };

function seeded(a: number) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** Lays out the courses: starts spread out and away from the garage, each route 2400-3600 long. */
export function buildCourses() {
  if (courses.length) return;
  const rnd = seeded(4242), [gx, gy, gw, gh] = zone('garage').rect, gc = { x: gx + gw / 2, y: gy + gh / 2 };
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const n of nodes) { x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x); y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y); }
  // ground crossings away from the garage and the edge of town, with open road around them
  const ground = nodes.filter(n => !n.deck && n.edges.some(i => edges[i].drive && edges[i].ground) && Math.hypot(n.x - gc.x, n.y - gc.y) > 450
    && n.x > x0 + 500 && n.x < x1 - 500 && n.y > y0 + 500 && n.y < y1 - 500 && ![0, 1.57, 3.14, 4.71].some(a => solid(n.x + Math.cos(a) * 30, n.y + Math.sin(a) * 30, 10, 0)) && !solid(n.x, n.y, 20, 0));
  const used: { x: number; y: number }[] = [];
  for (let k = 0; k < 3 && ground.length; k++) {
    // the start: the farthest of a few random picks from the other starts
    let s = ground[0], sd = -1;
    for (let j = 0; j < 12; j++) { const n = ground[(rnd() * ground.length) | 0]; const d = used.length ? Math.min(...used.map(u => Math.hypot(u.x - n.x, u.y - n.y))) : rnd(); if (d > sd) { sd = d; s = n; } }
    // a chain of short legs that wander off in new directions (never back near an earlier turn), so the
    // course has corners in it rather than being one long straight
    const path: number[] = [s.id], turns: number[] = [s.id]; let len = 0;
    for (let leg = 0; leg < 12 && len < 2900; leg++) {
      const here = nodes[path[path.length - 1]];
      const opts = ground.filter(n => { const d = Math.hypot(n.x - here.x, n.y - here.y); return d > 420 && d < 820 && turns.every(t => Math.hypot(nodes[t].x - n.x, nodes[t].y - n.y) > 380); });
      if (!opts.length) break;
      const to = opts[(rnd() * opts.length) | 0], p = route(here.id, to.id);
      // skip a leg that runs back over road already on the course
      if (p.slice(1).some(id => path.includes(id))) continue;
      for (let i = 1; i < p.length; i++) { len += Math.hypot(nodes[p[i]].x - nodes[p[i - 1]].x, nodes[p[i]].y - nodes[p[i - 1]].y); path.push(p[i]); }
      turns.push(to.id);
    }
    const checks: Check[] = []; let acc = 0, bend = 0;
    for (let i = 1; i < path.length; i++) {
      const a = nodes[path[i - 1]], b = nodes[path[i]], c2 = nodes[path[i + 1]]; acc += Math.hypot(b.x - a.x, b.y - a.y);
      if (c2) { const d = Math.atan2(c2.y - b.y, c2.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x); bend += Math.max(0, Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) - .2); }
      if (acc >= 450 || turns.includes(b.id) || i === path.length - 1) { checks.push({ x: b.x, y: b.y, layer: b.deck ? 1 : 0 }); acc = 0; }
    }
    // medal times from the length and how much turning there is
    const est = len / 330 + bend * .3;
    const n1 = nodes[path[1]] || s;
    courses.push({ name: NAMES[k], start: { x: s.x, y: s.y, layer: 0 }, a: Math.atan2(n1.y - s.y, n1.x - s.x), checks, len,
      medals: [Math.round(est * 2 + 4), Math.round(est * 1.55 + 2), Math.round(est * 1.25 + 1)] });
    used.push(s);
  }
}

export function loadTrials() {
  try { const r = JSON.parse(localStorage.getItem(KEY) || '[]'); for (let i = 0; i < 3; i++) records[i] = r[i] && r[i].best ? r[i] : null; } catch (e) { /* storage blocked */ }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(records)); } catch (e) { /* storage blocked */ } }

export const trialOn = () => trial.on >= 0;
/** The checkpoint Jo is heading for, for the GPS and the minimap. */
export const trialGoal = (): Check | null => trialOn() && trial.count <= 0 ? courses[trial.on].checks[trial.i] || null : null;
export const medalFor = (c: Course, t: number) => t <= c.medals[2] ? 3 : t <= c.medals[1] ? 2 : t <= c.medals[0] ? 1 : 0;
export const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

export function startTrial(k: number) {
  const c = S.player.inCar, co = courses[k]; if (!c || !co) return;
  Object.assign(trial, { on: k, count: 3, t: 0, i: 0, rec: [], recT: 0, lastSplit: 0 });
  c.x = co.start.x; c.y = co.start.y; c.a = co.a; c.v = c.vx = c.vy = 0; c.layer = 0; S.player.x = c.x; S.player.y = c.y;
  const r = records[k];
  toast(`${co.name}: ${co.checks.length} checkpoints. Gold ${fmt(co.medals[2])}${r ? `, your best ${fmt(r.best)}` : ''}`); beep(520, .1);
}

export function endTrial(why = '') { if (why) { toast(why); beep(160, .2); } trial.block = trial.on; trial.on = -1; }

function finish() {
  const k = trial.on, co = courses[k], t = trial.t, m = medalFor(co, t), old = records[k];
  const pay = MEDAL_PAY.slice((old?.medal || 0) + 1, m + 1).reduce((a, b) => a + b, 0);
  const best = !old || t < old.best;
  if (best) records[k] = { best: Math.round(t * 100) / 100, medal: Math.max(m, old?.medal || 0), ghost: trial.rec };
  else if (m > old!.medal) old!.medal = m;
  save(); if (pay) earn(pay);
  toast(`${co.name}: ${fmt(t)}${m ? `. ${MEDALS[m]}!` : '. No medal'}${best && old ? ' New best!' : ''}${pay ? ` +$${pay}` : ''}`);
  beep(m ? 990 : 400, .15); trial.on = -1;
}

/** Per update. */
export function tickTrials(dt: number) {
  const c = S.player.inCar, p = S.player;
  if (!trialOn()) {
    // stop a car at a flag (not on a job, not wanted) to start that course
    if (!c || S.mission || S.heat > 0 || (p.layer || 0) !== 0 || Math.hypot(c.vx, c.vy) > 25) return;
    // after a run, a flag starts again only once Jo has driven away from it
    if (trial.block >= 0 && Math.hypot(p.x - courses[trial.block].start.x, p.y - courses[trial.block].start.y) > START_R * 2.5) trial.block = -1;
    for (let k = 0; k < courses.length; k++) if (k !== trial.block && Math.hypot(p.x - courses[k].start.x, p.y - courses[k].start.y) < START_R) { startTrial(k); return; }
    return;
  }
  const co = courses[trial.on];
  if (!c) return endTrial('Out of the car: time trial over');
  if (S.heat >= 2) return endTrial('Cops on you: time trial over');
  if (trial.count > 0) {
    const before = Math.ceil(trial.count); trial.count -= dt; c.v = c.vx = c.vy = 0; c.x = co.start.x; c.y = co.start.y; c.a = co.a; p.x = c.x; p.y = c.y;
    if (Math.ceil(trial.count) !== before) { if (trial.count > 0) { toast(String(Math.ceil(trial.count))); beep(520, .08); } else { toast('GO!'); beep(1040, .15); } }
    return;
  }
  trial.t += dt; trial.recT += dt;
  while (trial.recT >= GHOST_DT) { trial.recT -= GHOST_DT; trial.rec.push(Math.round(c.x), Math.round(c.y), Math.round(c.a * 100) / 100); }
  const g = co.checks[trial.i];
  if (g && Math.hypot(p.x - g.x, p.y - g.y) < HIT && (p.layer || 0) === g.layer) {
    trial.i++; trial.lastSplit = trial.t;
    if (trial.i >= co.checks.length) return finish();
    beep(880, .06);
  }
  if (trial.t > co.medals[0] + GIVE_UP) endTrial('Too slow: time trial over');
}
