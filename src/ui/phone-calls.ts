// Calls from Jo's phone. Mari gives advice for free; each of the crew does one paid favour once they've joined:
// Dash makes the police lose interest, Patch drops off a fast car, Ray brings ammo and a first-aid kit.
import { S } from '../state';
import { CHAPTERS } from '../missions/story';
import { mkCar } from '../vehicles/traffic';
import { guns } from '../combat/weapons';
import { solid } from '../world/collision';
import { say } from './talk';
import { toast } from './hud';
import { beep } from '../audio/sound';

export const FAVOURS: Record<string, { what: string; price: number; wait: number }> = {
  Mari: { what: 'Big Clutch Garage. Advice, free.', price: 0, wait: 5 },
  Dash: { what: 'Drops two wanted stars by leading the cops off.', price: 600, wait: 90 },
  Patch: { what: 'Leaves a fast car right next to you.', price: 400, wait: 60 },
  Ray: { what: 'Ammo for every gun and a first-aid kit.', price: 300, wait: 60 },
};
const last: Record<string, number> = {};

/** Calls someone. Returns false (and says why) when the call can't go through. */
export function favour(who: string) {
  const f = FAVOURS[who]; if (!f) return false;
  const left = Math.ceil((last[who] ?? -1e9) + f.wait - S.clock);
  if (left > 0) { toast(`${who} isn't picking up. Try again in ${left} s.`); return false; }
  if (S.cash < f.price) { toast(`${who} wants $${f.price} up front.`); return false; }
  beep(660, .06); setTimeout(() => beep(660, .06), 180);
  if (who === 'Mari') {
    const next = CHAPTERS[S.story];
    say(['Mari', S.mission ? 'You\'re on a job. Finish it, then we talk.' : next ? `Swing by the garage. I've got "${next.title}" for you.` : 'Story\'s done, kid. Contracts are on the board by the garage if you want work.'],
      ['Mari', S.heat > 0 ? 'And lose the cops before you come near my shop. Out of sight, a Fresh Coat bay (purple squares on your map) will repaint you for $150 and they forget your plates.' : 'Drive safe. Or at least drive fast.']);
  } else if (who === 'Dash') {
    if (S.heat <= 0) { say(['Dash', 'Nobody\'s after you. Call me when somebody is.']); return false; }
    S.heat = Math.max(0, S.heat - 2); S.seen = null;
    say(['Dash', 'Leave it to me. Three blocks of fake chase and they\'ll be following my taillights.']);
  } else if (who === 'Patch') {
    const p = S.player, a = p.inCar ? p.inCar.a : p.a; let spot = null;
    for (const d of [30, 45, 60]) for (const s of [1.57, -1.57, 0, 3.14]) { const x = p.x + Math.cos(a + s) * d, y = p.y + Math.sin(a + s) * d; if (!spot && !solid(x, y, 14, p.layer)) spot = { x, y }; }
    if (!spot) { say(['Patch', 'No room to park it there. Find a wider street.']); return false; }
    const c = mkCar(spot.x, spot.y, a, '#ff5a2a', 'parked', 'sports'); c.layer = p.layer; S.cars.push(c);
    say(['Patch', 'Orange one, right next to you. Keys are in it. Don\'t scratch it. Okay, scratch it a little.']);
  } else if (who === 'Ray') {
    S.ammo = S.ammo.map((n, i) => Math.max(n, guns[i].start || 0) + (guns[i].box || 0)); S.health = 100;
    say(['Ray', 'Bag\'s by your feet. Ammo for everything and a med kit. You owe me a coffee.']);
  }
  S.cash -= f.price; last[who] = S.clock;
  if (f.price) toast(`-$${f.price}`);
  return true;
}
