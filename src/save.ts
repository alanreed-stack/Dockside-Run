// Saves where Jo is (on foot or in which car), and the time of day, every few seconds while nothing is going on,
// so Continue on the start screen picks up in the same spot. Story, cash and upgrades have their own saves.
import { S } from './state';
import { ride } from './vehicles/train';
import { clock } from './core/daylight';
import { settings } from './core/settings';
import type { VKind } from './vehicles/classes';

const KEY = 'dockside-spot', EVERY = 8;
export interface Spot { x: number; y: number; a: number; hours: number; car: { kind: VKind; color: string } | null }
let t = 0;

/** Only a calm moment is worth saving: no job running, no police, not on a train or the highway deck. */
const calm = () => S.running && !S.mission && !ride.on && S.heat <= 0 && !(S.ko > 0) && (S.player?.layer || 0) === 0;

export function saveSpot(force = false) {
  if (!force && !calm()) return false;
  const p = S.player, c = p.inCar;
  const spot: Spot = { x: Math.round(p.x), y: Math.round(p.y), a: +(c ? c.a : p.a).toFixed(2), hours: +clock.hours.toFixed(2), car: c ? { kind: c.kind, color: c.color } : null };
  try { localStorage.setItem(KEY, JSON.stringify(spot)); } catch (e) { /* storage blocked */ }
  return true;
}

export function tickSave(dt: number) { if ((t += dt) >= EVERY) { t = 0; saveSpot(); } }

export function loadSpot(): Spot | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && isFinite(s.x) && isFinite(s.y)) return s;
  } catch (e) { /* storage blocked */ }
  return null;
}

/** Puts the clock back to the saved hour (only when the time of day runs on its own). */
export function restoreClock(s: Spot) { if (settings.time === 'auto' && isFinite(s.hours)) clock.hours = s.hours; }

export function initSave() { addEventListener('pagehide', () => saveSpot()); document.addEventListener('visibilitychange', () => { if (document.hidden) saveSpot(); }); }
