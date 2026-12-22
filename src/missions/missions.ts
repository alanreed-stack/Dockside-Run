// Missions: jobs waiting on the map (drive into a coloured beam to take one), the story chapters at the
// garage, and the running mission's goals, clock and pay.
//   courier - take a package across town against the clock
//   fare    - drive a passenger; the tip shrinks with every bump
//   race    - hit a line of checkpoints before the clock runs out
//   repo    - collect a car whose owner stopped paying; the neighbours call the cops
import { trialOn } from './trials';
import { progress } from './challenges';
import { startRivals, updateRivals, finishRace, clearRivals, place, ordinal } from './rivals';
import { feedEvent } from '../ui/feed';
import { S, Car } from '../state';
import { nodes, edges, edgePoint, nearestNode, route, roadPoint } from '../world/roadgraph';
import { mkCar } from '../vehicles/traffic';
import { addHeat } from '../police/police';
import { beep } from '../audio/sound';
import { toast } from '../ui/hud';
import { say, talking } from '../ui/talk';
import { earn } from './jobs';
import { CHAPTERS, garageSpot, Line } from './story';
import type { VKind } from '../vehicles/classes';
import { startHeist, updateHeist, heistLine, clearHeist, driveTime } from './heist';
import { makeContract } from './contracts';
import { contractsDone, countContract } from './shop';

export type Kind = 'courier' | 'fare' | 'race' | 'repo' | 'story' | 'contract';
export const KIND_COLOR: Record<Kind, string> = { courier: '#ffc247', fare: '#4fd1ff', race: '#ff5fa0', repo: '#b48cff', story: '#3ddc91', contract: '#ff8a2a' };
const KIND_NAME: Record<Kind, string> = { courier: 'Courier job', fare: 'Fare', race: 'Street race', repo: 'Repo job', story: 'Story', contract: 'Contract' };

export interface Goal { x: number; y: number; text: string; needCar?: boolean; ring?: boolean; pi?: number } // pi: index on the race route
export let lastPath: number[] = [];
export interface Mission {
  kind: Kind; title: string; pay: number; goals: Goal[]; i: number;
  time: number; clockFrom: number;  // the clock runs from goal clockFrom on; time 0 = no clock
  story?: number; car?: Car; hits: number; base: number; outro?: Line[];
  rivals?: Car[] | null; count?: number; raceT?: number; path?: number[]; // street races: rival cars, countdown, race time
}

const SAVE = 'dockside-story';
export function loadStory() {
  try { const s = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (s) { S.story = s.story | 0; S.debt = Math.max(0, +s.debt || 0); } } catch (e) { /* storage blocked */ }
}
const saveStory = () => { try { localStorage.setItem(SAVE, JSON.stringify({ story: S.story, debt: S.debt })); } catch (e) { /* storage blocked */ } };

/** A point on a ground street near (x, y), a little way out from the nearest junction. */
export function spotNear(x: number, y: number) {
  const n = nodes[nearestNode(x, y)], ei = n.edges.find(i => edges[i].ground) ?? n.edges[0], e = edges[ei];
  const s = Math.min(n.r + 45, e.len / 2); return edgePoint(e, e.a === n.id ? s : e.len - s);
}
const far = (lo: number, hi: number) => {
  const p0 = S.player; let p = roadPoint(), n = 0;
  while (++n < 200) { const d = Math.hypot(p.x - p0.x, p.y - p0.y); if (d > lo && d < hi) break; p = roadPoint(); }
  return p;
};
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** Checkpoints along the driving route from a to b, about every 420 units. */
function checkpoints(a: { x: number; y: number }, b: { x: number; y: number }) {
  const path = route(nearestNode(a.x, a.y), nearestNode(b.x, b.y)), out: Goal[] = [];
  let run = 0;
  for (let i = 1; i < path.length; i++) {
    const p = nodes[path[i - 1]], q = nodes[path[i]]; run += Math.hypot(q.x - p.x, q.y - p.y);
    if (run > 420 || i === path.length - 1) { run = 0; out.push({ x: q.x, y: q.y, text: '', ring: true, needCar: true, pi: i }); }
  }
  out.forEach((g, i) => g.text = i === out.length - 1 ? 'Finish line' : `Checkpoint ${i + 1} of ${out.length}`);
  lastPath = path; // street-race rivals drive this same route
  return out;
}

/** Fresh side jobs around the player, plus the next story chapter at the garage. */
export function refreshOffers() {
  S.offers = (['courier', 'fare', 'race', 'repo'] as Kind[]).map(kind => { const p = far(500, 1600); return { kind, x: p.x, y: p.y }; });
  if (S.story < CHAPTERS.length) { const [gx, gy] = garageSpot(), p = spotNear(gx, gy); S.offers.push({ kind: 'story', x: p.x, y: p.y, story: S.story }); }
  // once the debt is paid, Mari has contract work too, on the street on the other side of the garage
  if (S.story >= 5) { const [gx, gy] = garageSpot(), p = spotNear(gx, gy - 260); S.offers.push({ kind: 'contract', x: p.x, y: p.y }); }
  for (const o of S.offers) o.armed = !S.player || dist(S.player, o) > 70;
  S.job = null;
}

/** Builds a mission of one kind. stops are fixed places for story chapters; side jobs pick their own. */
function build(kind: Exclude<Kind, 'story'>, at: { x: number; y: number }, stops?: { x: number; y: number }[], time = 0, carKind?: VKind): Mission {
  const m: Mission = { kind, title: KIND_NAME[kind], pay: 0, goals: [], i: 0, time: 0, clockFrom: 0, hits: 0, base: 0 };
  if (kind === 'courier') {
    const pts = stops || [far(900, 2400)];
    m.goals = pts.map((p, i) => ({ ...p, text: i < pts.length - 1 ? 'Pick up the package' : 'Deliver the package' }));
    m.clockFrom = m.goals.length - 1; const d = dist(pts.length > 1 ? pts[pts.length - 2] : at, pts[pts.length - 1]);
    m.time = time || Math.round(d / 140 + 14); m.pay = Math.round(d / 4 / 10) * 10;
  } else if (kind === 'fare') {
    const pts = stops || [at, far(900, 2200)];
    m.goals = [{ ...pts[0], text: 'Pick up your fare', needCar: true }, { ...pts[1], text: 'Drop off your fare', needCar: true }];
    m.clockFrom = 1; const d = dist(pts[0], pts[1]); m.time = time || Math.round(d / 120 + 16); m.pay = m.base = Math.round(d / 5 / 10) * 10;
  } else if (kind === 'race') {
    const a = stops ? stops[0] : at, b = stops ? stops[1] : far(1600, 2600);
    m.goals = checkpoints(a, b); let len = 0, p = a; for (const g of m.goals) { len += dist(p, g); p = g; }
    m.time = time || Math.round(len / 190 + 15);
    // a story race starts somewhere else in town: drive to the start line first, then the clock runs
    if (stops && dist(at, a) > 150) { m.goals.unshift({ ...a, text: 'Drive to the start line', needCar: true }); m.clockFrom = 1; } m.pay = Math.round((150 + len / 10) / 10) * 10;
  } else {
    const spot = stops ? stops[0] : far(700, 1600), [gx, gy] = garageSpot(), home = stops ? stops[1] : spotNear(gx, gy);
    m.car = mkCar(spot.x, spot.y, Math.random() * 6.28, ['#e8417a', '#2bb6a8', '#f2a541', '#6a5cff'][(Math.random() * 4) | 0], 'parked', carKind);
    S.cars.push(m.car);
    m.goals = [{ ...spot, text: 'Get in the car' }, { ...home, text: 'Bring it to Big Clutch Garage', needCar: true }];
    m.pay = 400 + Math.round(dist(spot, home) / 8 / 10) * 10;
  }
  return m;
}

function start(o: { kind: string; x: number; y: number; story?: number }) {
  let m: Mission;
  if (o.kind === 'contract') {
    const c = makeContract(contractsDone); say(...c.intro);
    m = { kind: 'contract', title: c.title, pay: c.pay, goals: [], i: 0, time: 0, clockFrom: 0, hits: 0, base: 0, outro: c.outro };
    S.mission = m; S.offers = []; beep(660, .12); toast(`${c.title} · $${c.pay}`); startHeist(m, c.steps, spotNear); return;
  }
  if (o.kind === 'story') {
    const ch = CHAPTERS[o.story!], stops = ch.stops.map(([x, y]) => spotNear(x, y));
    say(...ch.intro); setTimeout(() => toast(chapterCard(o.story!)), 0);
    if (ch.steps) {
      m = { kind: 'story', title: ch.title, pay: ch.pay, goals: [], i: 0, time: 0, clockFrom: 0, hits: 0, base: 0, story: o.story, outro: ch.outro };
      S.mission = m; S.offers = []; beep(660, .12); startHeist(m, ch.steps, spotNear); return;
    }
    // timed chapters get a clock from the real driving distance of the timed leg
    const leg = stops.length > 1 ? stops[stops.length - 2] : o, time = ch.time && ch.kind !== 'race' ? driveTime(leg, stops[stops.length - 1]) : ch.time;
    m = build(ch.kind as Exclude<typeof ch.kind, 'heist'>, o, stops, time, ch.car); m.kind = 'story'; m.title = ch.title; m.story = o.story; m.pay = ch.pay; m.outro = ch.outro;
    if (ch.kind === 'fare') m.base = 0;
  } else {
    m = build(o.kind as Exclude<Kind, 'story'>, o);
    if (m.kind === 'fare') say(['Fare', ['Downtown, and step on it.', 'Take the scenic route. Kidding. Hurry.', "I'm late for my own birthday party."][(Math.random() * 3) | 0]]);
  }
  // the fare is waiting right where the offer was, so the first goal is already done
  if ((m.goals[0].text === 'Pick up your fare' && dist(m.goals[0], o) < 60)) { m.i = 1; toast('Fare is in. Go!'); }
  else if (m.kind !== 'story') toast(m.title);
  S.mission = m; S.offers = []; beep(660, .12); aim();
  if (m.kind === 'race') startRivals(m);
}

const ACT_END: Record<number, string> = { 1: 'Act 1 complete. Lenny Vale is calling.', 2: 'Act 2 complete. The Peachline job is on.', 3: 'Act 3 complete. Victor Crane wants payback.', 4: 'Act 4 complete. A new crew is in town.' };

/** 'Act 2 · Chapter 6 of 15: Pole Position' */
export const chapterCard = (i: number) => `Act ${CHAPTERS[i].act} · Chapter ${i + 1} of ${CHAPTERS.length}: ${CHAPTERS[i].title}`;

const aim = () => { const g = S.mission?.goals[S.mission.i]; S.job = g ? { x: g.x, y: g.y, stage: 1, time: 0, pay: 0 } : null; };

function finish() {
  const m: Mission = S.mission; beep(990, .25);
  if (m.story !== undefined) {
    // story pay clears the debt first; once it's paid, it's cash
    const off = Math.min(S.debt, m.pay); S.debt -= off; if (m.pay > off) earn(m.pay - off);
    S.story = m.story + 1; saveStory(); feedEvent('chapter', 'yes');
    const ch = CHAPTERS[m.story], next = CHAPTERS[S.story];
    toast(`${m.title}: passed. ${off ? `Debt -$${off}` : `+$${m.pay}`}`); if (m.outro) say(...m.outro);
    if (ch.recruit) setTimeout(() => toast(`${ch.recruit} joined the crew`), 2600);
    else if (!next || next.act !== ch.act) setTimeout(() => toast(!next ? 'The end of the story. Thanks for playing! Side jobs keep coming.' : ACT_END[ch.act] || `Act ${ch.act} complete.`), 2600);
  } else if (m.kind === 'contract') {
    earn(m.pay); countContract(); toast(`${m.title}: done. +$${m.pay}`); if (m.outro) say(...m.outro);
  } else {
    let pay = m.pay;
    if (m.kind === 'fare') { const tip = Math.max(0, Math.round(m.base * (.5 - .15 * m.hits) * Math.min(1, m.time / 20) / 5) * 5); pay += tip; }
    if (m.kind === 'race' && m.rivals) {
      const r = finishRace(m); pay = r.pay; progress('race'); if (r.at === 1) progress('win');
      if (pay) earn(pay);
      toast(r.at === 1 ? `You won the race! +$${pay}` : r.at < 4 ? `${ordinal(r.at)} place. +$${pay}` : 'Last place. No prize money this time.');
      if (r.at === 1) feedEvent('race');
    } else { earn(pay); toast(`Job done! +$${pay}`); feedEvent('job'); progress('job'); }
  }
  clearHeist(m); clearRivals(m); S.mission = null; refreshOffers();
}

/** Ends the running mission (busted, knocked out, clock ran out). */
export function failMission(why: string) {
  if (!S.mission) return;
  toast(S.mission.story !== undefined ? `Mission failed: ${why}. Try again at the green beam by Big Clutch.` : `Mission failed: ${why}`); beep(180, .35); clearHeist(S.mission); clearRivals(S.mission); S.mission = null; refreshOffers();
}

let lastHit = 0;
export function updateMissions(dt: number) {
  const { player } = S, m: Mission = S.mission;
  if (!m) {
    if (player.layer !== 0 || trialOn()) return;
    // an offer only triggers after the player has been away from it, so finishing a chapter at the
    // garage doesn't start the next one on the spot
    for (const o of S.offers) if (!o.armed) { if (dist(player, o) > 70) o.armed = true; }
    else if (dist(player, o) < 44) {
      if (o.kind !== 'courier' && o.kind !== 'story' && o.kind !== 'contract' && !player.inCar) { toast('You need a car for this one'); return; }
      // driving straight through a beam doesn't take the job: slow down in it
      if (player.inCar && Math.abs(player.inCar.v) > 140) { if (!o.hinted) { o.hinted = true; toast('Slow down in the beam to take the job'); } continue; }
      start(o); return;
    }
    return;
  }
  if ((m as any).steps) { const r = updateHeist(m, dt); if (r === 'done') finish(); else if (r) failMission(r); return; }
  if (m.rivals && updateRivals(m, dt)) return; // the countdown holds everyone
  if (m.time > 0 && m.i >= m.clockFrom && !talking()) { m.time -= dt; if (m.time <= 0) return failMission('out of time'); }
  // bumps cost the fare's tip
  const car = player.inCar, hit = car ? car.hit : 0; if (hit > lastHit + .2 && m.kind === 'fare' && m.i >= 1) { m.hits++; toast('Your fare did not enjoy that'); } lastHit = hit;
  if (m.car && m.i === 0 && car === m.car) { m.i = 1; aim(); addHeat(2); say(['Neighbor', "Hey! That's not your car! I'm calling the police!"]); return; }
  const g = m.goals[m.i]; if (!g || m.car && m.i === 0) return;
  if (player.layer === 0 && dist(player, g) < (g.ring ? 60 : 44)) {
    if (g.needCar && !car) { toast('Get a car first'); return; }
    if (m.car && m.i === 1 && car !== m.car) { toast('Bring the repo car, not this one'); return; }
    m.i++; beep(g.ring ? 1200 : 880, .1);
    if (m.i >= m.goals.length) return finish();
    if (!g.ring) toast(m.goals[m.i].text);
    aim();
  }
}

/** One line for the top banner. */
export function objective() {
  const m: Mission = S.mission;
  if (!m) return S.story < CHAPTERS.length ? `Next story: ${CHAPTERS[S.story].title} (green beam at Big Clutch) · or take a side job` : 'Story complete. Orange beam by Big Clutch: contracts. B at the garage: shop';
  if ((m as any).steps) return heistLine(m);
  const g = m.goals[m.i], clock = m.time > 0 && m.i >= m.clockFrom ? ` · ${Math.ceil(m.time)}s` : '';
  if (m.rivals) return `${m.title}: ${m.count > 0 ? 'Get ready...' : g ? g.text : ''} · ${ordinal(place(m))} of ${m.rivals.length + 1}`;
  return `${m.title}: ${g ? g.text : ''}${clock}${m.kind !== 'story' && m.kind !== 'contract' ? ' · $' + m.pay : ''}`;
}
