// Big Clutch shop: what Jo's cash is for. Mari's crew tunes whatever Jo is driving (engine, grip, armour
// plating), sells a vest that soaks up bullets, refills ammo and fixes the car. Cash and upgrades are saved.
import { guns, owned } from '../combat/arsenal';
import { S } from '../state';
import { zone } from '../world/districts';

export type UpId = 'engine' | 'grip' | 'plating' | 'vest';
export interface Upgrade { id: UpId; name: string; what: string; prices: number[] }
export const UPGRADES: Upgrade[] = [
  { id: 'engine', name: 'Engine tune', what: 'More top speed and pull off the line', prices: [1500, 3000, 6000] },
  { id: 'grip', name: 'Sticky tires', what: 'Turns tighter and slides less', prices: [1000, 2500] },
  { id: 'plating', name: 'Armour plating', what: 'Your car takes less damage from crashes and bullets', prices: [1200, 2500, 5000] },
  { id: 'vest', name: 'Kevlar vest', what: 'You take less damage from gunfire', prices: [1500, 3500] },
];
export const AMMO_PRICE = 250;

const KEY = 'dockside-garage';
export const up: Record<UpId, number> = { engine: 0, grip: 0, plating: 0, vest: 0 };
export let contractsDone = 0;
/** Looks Mari's crew does: underglow neon (bought once, colour free to change after). */
export const look = { glowOwned: false, glow: '' };
export const PAINT_PRICE = 300, GLOW_PRICE = 500;
export const SHOP_PAINTS = ['#c0392b', '#2e86de', '#27ae60', '#f39c12', '#8e44ad', '#ecf0f1', '#1b1d21', '#e84393', '#f1c40f', '#16a085'];
export const NEONS = ['#ff2bd6', '#28e0ff', '#7dff3a', '#ffb627', '#9b5bff', '#ff3b3b'];

export function loadGarage() {
  try {
    const g = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (g) { for (const u of UPGRADES) up[u.id] = Math.min(u.prices.length, g.up?.[u.id] | 0); S.cash = Math.max(0, +g.cash || 0); S.best = Math.max(S.best, S.cash); contractsDone = g.contracts | 0; look.glowOwned = !!g.look?.glowOwned; look.glow = look.glowOwned && NEONS.includes(g.look?.glow) ? g.look.glow : ''; for (const i of g.guns || []) if (guns[i]) owned.add(i); }
  } catch (e) { /* storage blocked */ }
}
export function saveGarage() {
  try { localStorage.setItem(KEY, JSON.stringify({ up, cash: S.cash, contracts: contractsDone, guns: [...owned], look })); } catch (e) { /* storage blocked */ }
}
export function countContract() { contractsDone++; saveGarage(); }

/** Next price for an upgrade, or 0 when it is maxed out. */
export const nextPrice = (id: UpId) => { const u = UPGRADES.find(u => u.id === id)!; return u.prices[up[id]] || 0; };

/** Buys the next level; returns a line for the toast. */
export function buy(id: UpId): string {
  const price = nextPrice(id), u = UPGRADES.find(u => u.id === id)!;
  if (!price) return `${u.name} is maxed out`;
  if (S.cash < price) return `Need $${price - S.cash} more for ${u.name}`;
  S.cash -= price; up[id]++; saveGarage(); return `${u.name} level ${up[id]} fitted`;
}
/** Buys a weapon (or, for smoke grenades once owned, another 3). */
export function buyGun(i: number): string {
  const g = guns[i]; if (!g.price) return '';
  const refill = owned.has(i) && g.kind === 'throw';
  if (owned.has(i) && !refill) return `You already have the ${g.name}`;
  if (S.cash < g.price) return `Need $${g.price - S.cash} more for the ${g.name}`;
  S.cash -= g.price;
  if (refill) S.ammo[i] += g.start || 0; else { owned.add(i); S.ammo[i] = Math.max(S.ammo[i] || 0, g.start || 0); S.mag[i] = g.mag || 0; S.wi = i; }
  saveGarage(); return refill ? `+${g.start} smoke grenades` : `${g.name} bought. It's in your hands`;
}
export function buyAmmo(start: number[]): string {
  if (S.cash < AMMO_PRICE) return `Need $${AMMO_PRICE - S.cash} more for ammo`;
  S.cash -= AMMO_PRICE; S.ammo = S.ammo.map((a, i) => Math.max(a, start[i] || 0)); saveGarage(); return 'Ammo topped up';
}

/** A fresh coat in the colour Jo picks, on whatever she's driving. */
export function paintCar(color: string): string {
  const c = S.player.inCar; if (!c) return 'Drive a car into the bay to paint it';
  if (c.color === color) return 'It is already that colour';
  if (S.cash < PAINT_PRICE) return `Need $${PAINT_PRICE - S.cash} more for a paint job`;
  S.cash -= PAINT_PRICE; c.color = color; saveGarage(); return 'Fresh paint. Looking sharp';
}
/** Underglow: $500 the first time, then any colour (or off) for free. */
export function setGlow(color: string): string {
  if (!look.glowOwned) {
    if (S.cash < GLOW_PRICE) return `Need $${GLOW_PRICE - S.cash} more for underglow`;
    S.cash -= GLOW_PRICE; look.glowOwned = true; look.glow = color; saveGarage(); return 'Underglow fitted. Every car you drive gets it';
  }
  look.glow = color; saveGarage(); return color ? 'Underglow colour changed' : 'Underglow off';
}

// what the upgrades do (used by drive(), hurtCar() and police gunfire)
export const topK = () => 1 + .06 * up.engine;
export const accelK = () => 1 + .1 * up.engine;
export const turnK = () => 1 + .08 * up.grip;
export const slideK = () => 1 - .3 * up.grip;
export const carDmgK = () => 1 - .2 * up.plating;
export const bodyDmgK = () => 1 - .25 * up.vest;

/** True when Jo is at Big Clutch Garage (in the bay or on the forecourt). */
export function atGarage() {
  const [x, y, w, h] = zone('garage').rect, p = S.player;
  return (p.layer || 0) === 0 && Math.hypot(p.x - (x + w / 2), p.y - (y + h / 2)) < 130;
}
