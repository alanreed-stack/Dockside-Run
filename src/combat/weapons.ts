// Arcade weapons, PG-13: no blood. A bystander hit by a bullet or the bat dies and fades away (peds.ts kill);
// the taser and a shove only knock people down, and they get back up.
// The weapon list, magazines and reloading are in arsenal.ts; smoke grenades in smoke.ts.
import { feedEvent } from '../ui/feed';
import { R, angDiff } from '../config';
import { S, keys, Car, Ped, Body } from '../state';
import { kill } from '../characters/peds';
import { solid, sight } from '../world/collision';
import { roadPoint, heightAt } from '../world/roadgraph';
import { bang, beep } from '../audio/sound';
import { toast } from '../ui/hud';
import { addHeat } from '../police/police';
import { earn } from '../missions/jobs';
import { trafficCar } from '../vehicles/traffic';
import { carDmgK, bodyDmgK } from '../missions/shop';
import { guns, fillAll, reload, tickReload, BAT, TASER } from './arsenal';
import { throwSmoke, tickSmoke, resetSmoke } from './smoke';

export { guns, swap } from './arsenal';

export function armUp() {
  fillAll(); resetSmoke(); S.health = 100; S.shots = [];
  S.crates = Array.from({ length: 14 }, (_, i) => Object.assign(roadPoint(), { kind: (i % 4 === 3 ? 'health' : 'ammo') as 'health' | 'ammo', wait: 0 }));
}

const aimables = (): Body[] => (S.peds.filter(p => !p.down && S.player.layer === 0) as Body[]).concat(S.cars.filter(c => c !== S.player.inCar && c.type !== 'wreck' && (c.layer || 0) === S.player.layer));

function findTarget(a: number, range: number) {
  const { player, cops } = S, cone = S.aiming ? .18 : .3; if (S.aiming) range *= 1.25;
  let best: Body | null = null, score = 1e9;
  for (const o of aimables()) {
    const d = Math.hypot(o.x - player.x, o.y - player.y); if (d > range || d < 6) continue;
    const off = Math.abs(angDiff(Math.atan2(o.y - player.y, o.x - player.x), a)); if (off > cone) continue;
    const s = d * (1 + off * 5) * (cops.includes(o as Car) ? .5 : 1); if (s < score && sight(player.x, player.y, o.x, o.y)) { best = o; score = s; }
  }
  return best;
}

/** Damage to a car; at zero it becomes a smoking wreck. The player's own car never quite dies, it just smokes and slows. */
export function hurtCar(c: Car, n: number, byPlayer = true) {
  if (c === S.player.inCar) n *= carDmgK();
  c.hp = (c.hp ?? 100) - n;
  if (c === S.player.inCar || c.type === 'player') { c.hp = Math.max(5, c.hp); return; }
  if (c.rival && !byPlayer) { c.hp = Math.max(20, c.hp); return; } // a race rival only drops out if Jo wrecks them, not from scraping walls
  if (c.hp <= 0 && c.type !== 'wreck') {
    if (Math.hypot(c.x - S.player.x, c.y - S.player.y) < 500) feedEvent('wreck');
    const cop = S.cops.includes(c); c.type = 'wreck'; c.v = c.vx = c.vy = 0; c.color = '#26211f'; c.gone = 20; S.cops = S.cops.filter(o => o !== c); S.copTimer = 4;
    if (byPlayer) { if (cop) { addHeat(1); earn(100); toast('Cruiser disabled +$100'); } else addHeat(.5); } bang(.5, 200, .45);
  }
}

function shoot() {
  const { player, wi, ammo } = S;
  const w = guns[wi]; if (!w.rate || S.cool > 0 || S.reloadT > 0 || S.clock - S.drawAt < .2) return;
  // from a car: pistol, SMG, taser and the rifle only
  if (player.inCar && (w.kind === 'melee' || w.kind === 'throw' || wi === 3)) return;
  if (w.kind === 'melee') { swing(); return; }
  const have = w.mag ? S.mag[wi] : ammo[wi];
  if (have <= 0) {
    if (w.mag && ammo[wi] > 0) { reload(); return; }
    S.cool = .4; beep(120, .05); toast(w.kind === 'throw' ? 'No smoke grenades left' : 'Out of ammo'); return;
  }
  S.cool = w.rate; if (w.mag) S.mag[wi]--; else ammo[wi]--; S.shotAt = S.clock; S.kick = w.kick || 0;
  const a = player.inCar ? player.inCar.a : player.a, target = S.target, aim = target ? Math.atan2(target.y - player.y, target.x - player.x) : a;
  if (w.kind === 'throw') { const r = target ? Math.hypot(target.x - player.x, target.y - player.y) : 160; throwSmoke(player.x + Math.cos(aim) * r, player.y + Math.sin(aim) * r); S.fx.throwAt = S.clock; bang(.06, 600, .1); return; }
  // on foot the shot leaves the muzzle, out to Jo's right; from a car, the window
  const ox = player.inCar ? 0 : Math.cos(a) * 9 - Math.sin(a) * 5.2, oy = player.inCar ? 0 : Math.sin(a) * 9 + Math.cos(a) * 5.2, spread = w.spread * (S.aiming ? (wi === 6 ? .1 : .5) : 1);
  const [vol, freq, len0] = w.sound; bang(vol, freq, len0);
  if (w.kind === 'zap') { beep(2600, .08); setTimeout(() => beep(2200, .1), 70); }
  else if (w.mag) S.casings.push({ x: player.x + ox, y: player.y + oy, h: heightAt(player.x, player.y, player.layer) + 11, vx: -Math.sin(a) * 40 + Math.random() * 10, vy: Math.cos(a) * 40 + Math.random() * 10, vh: 35, t: .9, a: Math.random() * 6 });
  if (S.casings.length > 24) S.casings.shift();
  for (let i = 0; i < w.pellets; i++) {
    const d = aim + R(-spread, spread), dx = Math.cos(d), dy = Math.sin(d);
    let hit: Body | null = null, len = w.range;
    for (const o of aimables()) {
      const rx = o.x - player.x, ry = o.y - player.y, f = rx * dx + ry * dy;
      if (f > 0 && f < len && Math.abs(rx * dy - ry * dx) < (o.color && o.type ? 16 : 8)) { len = f; hit = o; }
    }
    for (let f = 12; f < len; f += 10) if (solid(player.x + dx * f, player.y + dy * f, 1, player.layer)) { len = f; hit = null; break; }
    const h = heightAt(player.x, player.y, player.layer) + (player.inCar ? 15 : 10.5);
    S.shots.push({ x: player.x + ox + dx * 8, y: player.y + oy + dy * 8, tx: player.x + dx * len, ty: player.y + dy * len, h, t: w.kind === 'zap' ? .12 : .07, c: w.tracer, zap: w.kind === 'zap' });
    if (len < w.range) spark(player.x + dx * len, player.y + dy * len, h);
    if (!hit) continue;
    S.hitT = .18;
    if (S.peds.includes(hit as Ped)) { const p = hit as Ped; if (!p.down) { if (w.kind === 'zap') { p.down = 5; hit.a = d + Math.PI; addHeat(w.heat ?? 1); S.zaps.push({ x: p.x, y: p.y, t: .6 }); } else { addHeat(w.heat ?? 1); kill(p, d + Math.PI); } } }
    else if (w.kind === 'zap') { const c = hit as Car; c.stun = 2.5; if (S.cops.includes(c)) addHeat(.12); S.zaps.push({ x: c.x, y: c.y, t: .6 }); } // a taser stalls a car for a moment
    else { hurtCar(hit as Car, w.dmg); if (S.cops.includes(hit as Car)) addHeat(.12); }
  }
  for (const p of S.peds) {
    if (player.layer) break;
    const d = Math.hypot(p.x - player.x, p.y - player.y);
    if (!p.down && d < 260) { if (!p.scare) addHeat(.12); if (d < 170 && !p.actT && Math.random() < .5) { p.act = 'crouch'; p.actT = .8 + Math.random(); } p.scare = 3; p.a = Math.atan2(p.y - player.y, p.x - player.x); }
  }
}

/** Crouched with something solid (a wall or a car) close by, between Jo and the nearest cop. */
function inCover() {
  const { player } = S; let cop: Car | null = null, cd = 1e9;
  for (const c of S.cops) { const d = Math.hypot(c.x - player.x, c.y - player.y); if (d < cd) { cd = d; cop = c; } }
  const dirs = cop ? [Math.atan2(cop.y - player.y, cop.x - player.x)] : [0, 1.57, 3.14, 4.71];
  return dirs.some(a => {
    const c = Math.cos(a), s = Math.sin(a);
    for (let f = 8; f <= 20; f += 4) if (solid(player.x + c * f, player.y + s * f, 1, player.layer)) return true;
    return S.cars.some(o => o !== cop && Math.hypot(o.x - (player.x + c * 16), o.y - (player.y + s * 16)) < 16);
  });
}

/** Crouch on foot (C): slower, harder to hit, and behind cover the police mostly miss. */
export function crouch() { if (!S.player.inCar) S.crouch = !S.crouch; }

function spark(x: number, y: number, h: number) { S.sparks.push({ x, y, h, t: .16 }); if (S.sparks.length > 12) S.sparks.shift(); }

/** A two-handed shove at whoever is right in front of Jo: they go down and get back up. Civilians cost heat. */
export function shove() {
  const { player } = S;
  if (player.inCar || S.ko > 0 || S.clock - S.shoveAt < .6) return;
  S.shoveAt = S.clock; S.fx.kick = Math.random() < .4; beep(180, .06);
  let best: Ped | null = null, bd = 26;
  for (const p of S.peds) {
    if (p.down) continue; const d = Math.hypot(p.x - player.x, p.y - player.y);
    if (d < bd && Math.abs(angDiff(Math.atan2(p.y - player.y, p.x - player.x), player.a)) < .9) { best = p; bd = d; }
  }
  if (!best) return;
  feedEvent('shove'); best.down = 4; best.a = Math.atan2(best.y - player.y, best.x - player.x) + Math.PI; best.scare = 0; addHeat(.6); bang(.12, 300, .08);
  spark((best.x + player.x) / 2, (best.y + player.y) / 2, heightAt(player.x, player.y, 0) + 11); S.hitT = .18;
}

/** The bat: a swing in front of Jo. Anyone in the arc is killed (no blood); cars take a dent. */
function swing() {
  const { player } = S, w = guns[BAT]; S.cool = w.rate; S.shotAt = S.clock; S.fx.swingAt = S.clock; bang(.05, 500, .12);
  let hits = 0;
  for (const o of aimables()) {
    const d = Math.hypot(o.x - player.x, o.y - player.y), r = (o as Car).type ? w.range + 12 : w.range;
    if (d > r || Math.abs(angDiff(Math.atan2(o.y - player.y, o.x - player.x), player.a)) > 1.1) continue;
    hits++;
    if (S.peds.includes(o as Ped)) { const p = o as Ped; if (!p.down) { addHeat(w.heat); kill(p, Math.atan2(p.y - player.y, p.x - player.x) + Math.PI); } }
    else { hurtCar(o as Car, w.dmg); if (S.cops.includes(o as Car)) addHeat(.3); }
    spark((o.x + player.x) / 2, (o.y + player.y) / 2, heightAt(player.x, player.y, 0) + 11);
  }
  if (hits) { S.hitT = .18; bang(.2, 260, .1); S.kick = .6; }
}

/** Returns true if the player was knocked out; the caller restarts the round. */
export function updateCombat(dt: number) {
  const { player } = S;
  S.cool -= dt; S.hitT -= dt; S.hurtT -= dt; S.kick = Math.max(0, S.kick - dt * 6);
  tickReload(dt); tickSmoke(dt);
  if (keys.reload) { keys.reload = 0; reload(); }
  // an empty magazine reloads itself once the last shot has gone
  { const w = guns[S.wi]; if (w.mag && S.mag[S.wi] === 0 && S.ammo[S.wi] > 0 && S.reloadT <= 0 && S.cool <= 0) reload(); }
  for (const z of S.zaps) z.t -= dt; S.zaps = S.zaps.filter(z => z.t > 0);
  for (const c of S.casings) { c.t -= dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vh -= 160 * dt; c.h += c.vh * dt; const g = heightAt(c.x, c.y, S.player.layer) + .3; if (c.h < g) { c.h = g; c.vh *= -.35; c.vx *= .5; c.vy *= .5; } }
  S.casings = S.casings.filter(c => c.t > 0);
  S.aiming = !!keys.aim && !player.inCar && S.wi > 0 && guns[S.wi].kind !== 'melee';
  if (player.inCar) S.crouch = false;
  S.cover = S.crouch && inCover();
  for (const s of S.sparks) s.t -= dt; S.sparks = S.sparks.filter(s => s.t > 0);
  S.target = guns[S.wi].rate && guns[S.wi].kind !== 'melee' ? findTarget(player.inCar ? player.inCar.a : player.a, guns[S.wi].range) : null;
  // aiming swings Jo round onto the locked target
  if (S.aiming && S.target) player.a += angDiff(Math.atan2(S.target.y - player.y, S.target.x - player.x), player.a) * Math.min(1, dt * 10);
  if (keys.fire) shoot();
  for (const s of S.shots) s.t -= dt; S.shots = S.shots.filter(s => s.t > 0);
  for (const c of S.crates) {
    if (c.wait > 0) { c.wait -= dt; continue; }
    if (Math.hypot(c.x - player.x, c.y - player.y) < 26) {
      if (c.kind === 'health') { if (S.health >= 100) continue; S.health = Math.min(100, S.health + 50); toast('Health +50'); }
      else { for (let i = 1; i < guns.length; i++) S.ammo[i] += guns[i].box || 0; toast('Ammo restocked'); }
      c.wait = 30; beep(760, .12); if (!player.inCar) S.fx.pickAt = S.clock;
    }
  }
  for (const c of [...S.cars]) if (c.type === 'wreck' && (c.gone -= dt) <= 0) { S.cars.splice(S.cars.indexOf(c), 1); S.cars.push(trafficCar(700, 1800)); }
  if (S.heat >= 2.5) for (const c of S.cops) {
    c.cool = (c.cool ?? 1.5) - dt; const d = Math.hypot(c.x - player.x, c.y - player.y);
    if (c.cool <= 0 && d < 240 && c !== player.inCar && (c.layer || 0) === player.layer && sight(c.x, c.y, player.x, player.y)) {
      c.cool = R(.8, 1.5); bang(.14, 1200, .1);
      const ok = Math.random() < (S.cover ? .08 : S.crouch ? .4 : .55); S.shots.push({ x: c.x, y: c.y, tx: player.x + (ok ? 0 : R(-30, 30)), ty: player.y + (ok ? 0 : R(-30, 30)), h: heightAt(c.x, c.y, c.layer || 0) + 14, t: .07 });
      if (ok) { S.health -= (player.inCar && player.inCar.kind !== 'bike' ? 4 : 9) * bodyDmgK(); S.hurtT = .35; if (player.inCar) hurtCar(player.inCar, 3); }
    }
  }
  if (!S.heat && S.health < 60) S.health = Math.min(60, S.health + dt * 3);
  // police beanbag rounds: Jo is knocked out and wakes up at the hospital with a bill
  if (S.health <= 0) { const fee = Math.min(S.cash, 300); earn(-fee); S.bill = fee; return true; }
  return false;
}
