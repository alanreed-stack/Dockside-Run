// Drift scoring: slide a car sideways at speed and points pile up, with a multiplier that climbs the longer
// the drift lasts. Straighten out for a moment and the points are banked as cash ($1 per 5 points).
// Crash into anything mid-drift and they're lost. The best drift is saved.
import { S, Car } from '../state';
import { angDiff } from '../config';
import { earn } from './jobs';
import { toast } from '../ui/hud';
import { beep } from '../audio/sound';
import { progress } from './challenges';

const KEY = 'dockside-drift', MIN_SPEED = 110, MIN_SLIP = .2, MAX_SLIP = 1.7, BANK_AFTER = 1.2, MIN_BANK = 50;
/** off: the ?test page starts with drift pay off, so sliding in other tests doesn't change their cash checks. */
export const drift = { pts: 0, mult: 1, t: 0, calm: 0, best: 0, last: 0, off: new URLSearchParams(location.search).has('test') };
let car: Car | null = null, hp = 0, el: HTMLDivElement | null = null;

try { drift.best = +(localStorage.getItem(KEY) || 0) || 0; } catch (e) { /* storage blocked */ }

export function initDrift() {
  el = document.createElement('div'); el.id = 'drift'; el.hidden = true;
  document.body.appendChild(el);
}

/** How far the car is sliding: the angle between where it points and where it's going. */
export function slipOf(c: Car) {
  const sp = Math.hypot(c.vx, c.vy); if (sp < 1) return { sp, slip: 0 };
  return { sp, slip: Math.abs(angDiff(Math.atan2(c.vy, c.vx), c.a)) };
}

let shown = '';
function show() {
  if (!el) return;
  const txt = drift.pts < 1 ? '' : `<b>DRIFT</b> ${Math.round(drift.pts)}${drift.mult > 1 ? ` <i>x${drift.mult}</i>` : ''}`;
  if (txt === shown) return; shown = txt; el.hidden = !txt; el.innerHTML = txt;
}

function reset() { drift.pts = 0; drift.t = 0; drift.mult = 1; drift.calm = 0; show(); }

function lose(why: string) {
  if (drift.pts >= MIN_BANK) { toast(`${why}: drift lost`); beep(140, .2); }
  reset();
}

function bank() {
  const pts = Math.round(drift.pts); reset();
  if (pts < MIN_BANK) return;
  const pay = Math.round(pts / 5); drift.last = pts;
  const best = pts > drift.best;
  if (best) { drift.best = pts; try { localStorage.setItem(KEY, String(pts)); } catch (e) { /* storage blocked */ } }
  if (!drift.off) earn(pay);
  toast(`Drift ${pts} points, +$${pay}${best ? '. New best!' : ''}`); beep(best ? 990 : 760, .12);
  progress('drift', pts);
}

/** Per frame, from update(). */
export function tickDrift(dt: number) {
  const c = S.player.inCar;
  if (c !== car) { if (drift.pts) lose('Out of the car'); car = c; hp = c?.hp ?? 100; }
  if (!c || c.kind === 'bike' || (c.air || 0) > 2) { hp = c?.hp ?? 100; return; }
  // any knock (a wall, a car, a bullet) mid-drift loses it
  const h = c.hp ?? 100;
  if (h < hp - .5 && drift.pts) { hp = h; lose('Crashed'); return; }
  hp = h;
  const { sp, slip } = slipOf(c);
  if (c.v > 0 && sp > MIN_SPEED && slip > MIN_SLIP && slip < MAX_SLIP) {
    drift.t += dt; drift.calm = 0; drift.mult = Math.min(5, 1 + Math.floor(drift.t / 1.5));
    drift.pts += sp * Math.min(slip, 1) * .9 * drift.mult * dt;
  } else if (drift.pts) {
    drift.calm += dt;
    if (sp < 40) lose('Too slow'); else if (drift.calm > BANK_AFTER) bank();
  }
  show();
}
