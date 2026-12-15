// The weapon list, what Jo owns, magazines and reloading. PG-13: nothing here hurts anyone for real.
// People who are hit are knocked down and get back up; the taser and the bat do the same, with less heat;
// smoke grenades make a cloud the police can't see through.
import { S } from '../state';
import { beep } from '../audio/sound';
import { toast } from '../ui/hud';

export type WKind = 'none' | 'gun' | 'melee' | 'zap' | 'throw';
export interface Gun {
  name: string; kind: WKind;
  rate?: number; dmg?: number; range?: number; pellets?: number; spread?: number;
  start?: number; box?: number;          // spare rounds at the start, and what an ammo crate adds
  mag?: number; reload?: number;         // magazine size and seconds to reload (none = fires straight from the spare rounds)
  heat?: number;                         // heat for knocking a civilian down with it
  sound?: [number, number, number];      // bang(): volume, filter frequency, length
  tracer?: string; flash?: number; kick?: number; // tracer colour, muzzle flash size, recoil (camera and gun)
  twoHand?: boolean; price?: number;     // bought at the Big Clutch shop when price is set
  what?: string;
}
// The order matters: saves and tests refer to weapons by index (1 is the pistol, 3 the shotgun).
export const guns: Gun[] = [
  { name: 'Unarmed', kind: 'none' },
  { name: 'Pistol', kind: 'gun', rate: .3, dmg: 34, range: 420, pellets: 1, spread: .015, start: 48, box: 24, mag: 12, reload: 1.1, heat: 1, sound: [.28, 1500, .11], tracer: '#ffe9a8', flash: 9, kick: .5 },
  { name: 'SMG', kind: 'gun', rate: .085, dmg: 14, range: 380, pellets: 1, spread: .07, start: 90, box: 60, mag: 30, reload: 1.5, heat: 1, sound: [.18, 1800, .08], tracer: '#ffe9a8', flash: 7, kick: .25, twoHand: true },
  { name: 'Shotgun', kind: 'gun', rate: .85, dmg: 20, range: 220, pellets: 7, spread: .13, start: 16, box: 8, mag: 6, reload: 2.2, heat: 1, sound: [.45, 700, .22], tracer: '#ffd27a', flash: 14, kick: 1.4, twoHand: true },
  { name: 'Bat', kind: 'melee', rate: .55, dmg: 22, range: 30, heat: .6, what: 'Knocks people down up close and dents cars' },
  { name: 'Taser', kind: 'zap', rate: .9, range: 170, pellets: 1, spread: .01, start: 12, box: 6, mag: 3, reload: 1.6, heat: .4, sound: [.12, 4000, .25], tracer: '#7fd8ff', flash: 6, kick: .2, price: 600, what: 'Drops anyone it hits for a few seconds and draws less heat than a gun' },
  { name: 'Marksman rifle', kind: 'gun', rate: 1.1, dmg: 75, range: 760, pellets: 1, spread: .004, start: 15, box: 5, mag: 5, reload: 2.4, heat: 1, sound: [.5, 1100, .3], tracer: '#ffffff', flash: 12, kick: 1.1, twoHand: true, price: 2500, what: 'Long range and hits cars hard. Aim to zoom in' },
  { name: 'Smoke grenade', kind: 'throw', rate: 1.2, range: 230, start: 3, box: 2, heat: 0, price: 400, what: 'Throw a cloud the police cannot see through. Comes with 3' },
];
export const BAT = 4, TASER = 5, RIFLE = 6, SMOKE = 7;

/** Weapons Jo carries. The first four come free; the rest are bought at the shop and saved with the garage. */
export const owned = new Set<number>([0, 1, 2, 3, 4]);
export const own = (i: number) => owned.has(i);

/** Fills the magazines and spare rounds for a fresh round. */
export function fillAll() {
  S.ammo = guns.map(w => w.start || 0); S.mag = guns.map(w => w.mag || 0); S.reloadT = 0;
}

/** Next (or previous) weapon Jo owns. */
export function swap(dir = 1) {
  let i = S.wi; do { i = (i + dir + guns.length) % guns.length; } while (!owned.has(i) && i !== S.wi);
  select(i);
}
export function select(i: number) {
  if (!owned.has(i) || i === S.wi) return;
  S.wi = i; S.reloadT = 0; S.drawAt = S.clock; toast(guns[i].name); beep(440, .05);
}

/** Starts a reload if the magazine isn't full and there are spare rounds. */
export function reload() {
  const w = guns[S.wi]; if (!w.mag || S.reloadT > 0 || S.mag[S.wi] >= w.mag) return;
  if (S.ammo[S.wi] <= 0) { toast('No spare ammo'); return; }
  S.reloadT = w.reload!; S.reloadAt = S.clock; beep(1700, .02);
}

/** Counts a reload down; the rounds go in at the end. */
export function tickReload(dt: number) {
  if (S.reloadT <= 0) return;
  if ((S.reloadT -= dt) > 0) { if (S.reloadT < .25 && !S.reloadClick) { S.reloadClick = true; beep(2100, .03); } return; }
  const w = guns[S.wi], take = Math.min(w.mag! - S.mag[S.wi], S.ammo[S.wi]);
  S.mag[S.wi] += take; S.ammo[S.wi] -= take; S.reloadT = 0; S.reloadClick = false; beep(1400, .03);
}

/** Rounds ready to fire with the current weapon (-1: it doesn't use ammo). */
export function ready(i = S.wi) { const w = guns[i]; return w.kind === 'none' || w.kind === 'melee' ? -1 : w.mag ? S.mag[i] : S.ammo[i]; }

/** "Pistol 9 / 36", "Bat", "Smoke grenade x3", "Shotgun reloading". */
export function armsLabel() {
  const i = S.wi, w = guns[i]; if (!i) return 'Unarmed';
  if (S.reloadT > 0) return `${w.name} · reloading`;
  if (w.kind === 'melee') return w.name;
  if (!w.mag) return `${w.name} x${S.ammo[i]}`;
  return `${w.name} ${S.mag[i]} / ${S.ammo[i]}`;
}
