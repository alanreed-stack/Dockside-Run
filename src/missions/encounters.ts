// Street encounters: now and then, when Jo is free (no mission, no heat), something happens nearby.
//  - Bag thief: someone snatches a bag and runs. Catch him on foot (sprint to close the gap, then you tackle
//    him) or cut him off with the car at low speed. He drops the bag; return it for a reward. Running him
//    over is not the way: no reward, and it costs heat like any other civilian (PG-13).
//  - Stranded driver: a broken-down car with its hazards on. Stand by it on foot for a few seconds to get it
//    going again.
// The target shows as a blue "!" above it and a blue dot on the minimap.
import * as T from 'three';
import { S, Ped, Car } from '../state';
import { scene } from '../core/scene';
import { canvasTex } from '../core/materials';
import { edges, edgePoint, heightAt } from '../world/roadgraph';
import { solid } from '../world/collision';
import { mkCar } from '../vehicles/traffic';
import { ride } from '../vehicles/train';
import { zone } from '../world/districts';
import { earn } from './jobs';
import { progress } from './challenges';
import { toast } from '../ui/hud';
import { post } from '../ui/feed';
import { beep } from '../audio/sound';

export const THIEF_SPEED = 100, FIX_TIME = 3;
type Thief = { kind: 'thief'; p: Ped; t: number; bag: { x: number; y: number } | null };
type Stranded = { kind: 'stranded'; c: Car; t: number; hold: number };
export const enc = { cur: null as Thief | Stranded | null, wait: 45, done: 0 };
let mark: T.Sprite | null = null;

/** Where the blue marker goes, or null. */
export function encounterTarget() {
  const e = enc.cur; if (!e) return null;
  return e.kind === 'thief' ? (e.bag || e.p) : e.c;
}

const end = (msg: string) => { if (msg) toast(msg); if (enc.cur?.kind === 'thief') enc.cur.p.thief = false; enc.cur = null; enc.wait = 100 + Math.random() * 60; };

/** A new round: whatever was going on is dropped. */
export function resetEncounters() { enc.cur = null; enc.wait = 45; }

/** Starts one now (the test hook calls this directly). */
export function startEncounter(kind?: 'thief' | 'stranded') {
  const pl = S.player, k = kind || (Math.random() < .55 ? 'thief' : 'stranded');
  if (k === 'thief') {
    const who = S.peds.filter(p => !p.down && !p.dead && !p.hang && !p.scare).filter(p => { const d = Math.hypot(p.x - pl.x, p.y - pl.y); return d > 70 && d < 300; });
    if (!who.length) return false;
    const p = who[(Math.random() * who.length) | 0]; p.thief = true; p.act = undefined; p.actT = 0; p.seat = undefined;
    enc.cur = { kind: 'thief', p, t: 75, bag: null };
    toast('"Hey! Stop him, he took my bag!" Chase the thief (blue !)'); beep(700, .08); setTimeout(() => beep(700, .08), 140);
    post('someone just snatched a bag right off a lady on the sidewalk. somebody do something');
    return true;
  }
  const [gx0, gy0, gw, gh] = zone('garage').rect, gx = gx0 + gw / 2, gy = gy0 + gh / 2; // not in front of the garage or a job marker
  for (let tries = 0; tries < 300; tries++) {
    const e = edges[(Math.random() * edges.length) | 0]; if (!e.ground || e.len < 120) continue;
    const side = Math.random() < .5 ? -1 : 1, q = edgePoint(e, e.len * (.3 + Math.random() * .4), side * (e.half - 14)), d = Math.hypot(q.x - pl.x, q.y - pl.y);
    if (d < 150 || d > 500 || Math.hypot(q.x - gx, q.y - gy) < 450 || S.offers.some(o => Math.hypot(o.x - q.x, o.y - q.y) < 200) || solid(q.x, q.y, 16) || S.cars.some(c => Math.hypot(c.x - q.x, c.y - q.y) < 40)) continue;
    const c = mkCar(q.x, q.y, Math.atan2(e.dy * side, e.dx * side), ['#8a8f96', '#3f5f8a', '#c9b79c', '#6b2f2f'][tries % 4], 'parked'); c.hp = 35; S.cars.push(c);
    enc.cur = { kind: 'stranded', c, t: 90, hold: 0 };
    toast('A driver nearby broke down and is waving for help (blue !)'); beep(700, .08);
    return true;
  }
  return false;
}

/** Per update. */
export function tickEncounters(dt: number) {
  const pl = S.player, e = enc.cur;
  if (!e) {
    if (S.mission || S.heat > 0 || ride.on || pl.layer) return;
    enc.wait -= dt; if (enc.wait > 0) return;
    if (!startEncounter()) enc.wait = 10;
    return;
  }
  e.t -= dt;
  if (e.kind === 'thief') thief(e, dt); else stranded(e, dt);
  if (enc.cur && e.t <= 0) end(e.kind === 'thief' ? 'The thief got away.' : 'The driver gave up and called a tow truck.');
}

function thief(e: Thief, dt: number) {
  const pl = S.player, p = e.p, car = pl.inCar;
  if (e.bag) {
    const reach = car ? Math.hypot(car.x - e.bag.x, car.y - e.bag.y) < 22 && Math.abs(car.v) < 120 : Math.hypot(pl.x - e.bag.x, pl.y - e.bag.y) < 12;
    if (reach) { const pay = 150 + ((Math.random() * 4) | 0) * 25; earn(pay); progress('thief'); enc.done++; end(`You got the bag back to its owner. +$${pay}`); beep(1100, .08); post('stranger chased down a bag thief and brought it right back. faith in people: restored'); }
    return;
  }
  if (!S.peds.includes(p) || p.dead) { end(p.dead ? 'That\'s not how you stop a thief. No reward.' : 'The thief got away.'); return; }
  if (p.down) { e.bag = { x: p.x, y: p.y }; p.thief = false; toast('He dropped the bag! Grab it.'); beep(900, .06); return; }
  const d = Math.hypot(p.x - pl.x, p.y - pl.y);
  if (d > 900) { end('The thief got away.'); return; }
  // caught: a tackle on foot, or the car pulling up beside him slowly
  if ((!car && d < 12) || (car && Math.hypot(p.x - car.x, p.y - car.y) < 30 && Math.abs(car.v) < 70)) { p.down = 4; p.a = Math.atan2(p.y - pl.y, p.x - pl.x); S.fx.push = 0; S.fx.pickAt = S.clock; return; }
  // run away from Jo, swerving round anything in the way
  const away = Math.atan2(p.y - pl.y, p.x - pl.x) + Math.sin(S.clock * 1.3) * .35;
  for (const off of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4]) {
    const a = away + off, nx = p.x + Math.cos(a) * THIEF_SPEED * dt, ny = p.y + Math.sin(a) * THIEF_SPEED * dt;
    if (!solid(p.x + Math.cos(a) * 18, p.y + Math.sin(a) * 18, 5) && !solid(nx, ny, 5)) { p.a = a; p.x = nx; p.y = ny; return; }
  }
}

function stranded(e: Stranded, dt: number) {
  const pl = S.player, c = e.c;
  if (!S.cars.includes(c) || c.type === 'wreck') { end('The broken-down car is gone.'); return; }
  const near = !pl.inCar && Math.hypot(pl.x - c.x, pl.y - c.y) < 34;
  if (!near) { if (e.hold > 0) e.hold = Math.max(0, e.hold - dt * 2); return; }
  if (e.hold === 0) toast('Stay with the car while you get it going…');
  e.hold += dt; S.fx.pickAt = S.clock - .2; // she leans in to work on it
  if (e.hold < FIX_TIME) return;
  c.hp = 100; const pay = 100 + ((Math.random() * 3) | 0) * 25; earn(pay); progress('help'); enc.done++;
  end(`The engine turns over. The driver thanks you. +$${pay}`); beep(1100, .08);
}

/** The blue "!" floating over whoever needs Jo. */
export function drawEncounter(now: number) {
  if (!mark) {
    const t = canvasTex(64, 64, x => { x.fillStyle = '#2f8cff'; x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 44px system-ui'; x.textAlign = 'center'; x.fillText('!', 32, 48); });
    mark = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true })); mark.scale.setScalar(9); mark.renderOrder = 5; scene.add(mark);
  }
  const g = encounterTarget(); mark.visible = !!g; if (!g) return;
  mark.position.set(g.x, heightAt(g.x, g.y, 0) + 28 + Math.sin(now / 250) * 1.5, g.y);
}
