// Vehicle classes: each has its own top speed, acceleration, steering, grip and weight, and the car-kit
// models that can stand in for it. Heavier vehicles shove lighter ones aside in a crash and take less damage.
import { Car } from '../state';

export type VKind = 'sedan' | 'sports' | 'suv' | 'pickup' | 'van' | 'boxtruck' | 'bike' | 'cop';
export interface VClass {
  name: string;
  top: number;    // top speed relative to the sedan (1)
  accel: number;  // forward acceleration, u/s²
  turn: number;   // steering rate
  slide: number;  // how much it drifts: higher = looser (0.001 is the sedan)
  mass: number;   // 1 = sedan
  models: RegExp | null; // which manifest car models fit (null = code-built)
  share: number;  // how common it is in traffic
}

export const CLASSES: Record<VKind, VClass> = {
  sedan: { name: 'Sedan', top: 1, accel: 260, turn: 2.5, slide: .001, mass: 1, models: /\/(sedan|taxi)\.glb$/, share: 5 },
  sports: { name: 'Sports car', top: 1.2, accel: 340, turn: 2.8, slide: .002, mass: .9, models: /sedan-sports|hatchback-sports/, share: 2 },
  suv: { name: 'SUV', top: .92, accel: 230, turn: 2.2, slide: .0008, mass: 1.35, models: /suv/, share: 3 },
  pickup: { name: 'Pickup', top: .92, accel: 240, turn: 2.1, slide: .0015, mass: 1.45, models: /\/truck(-flat)?\.glb$/, share: 2 },
  van: { name: 'Van', top: .82, accel: 200, turn: 2, slide: .0008, mass: 1.6, models: /\/van\.glb$/, share: 2 },
  boxtruck: { name: 'Box truck', top: .68, accel: 150, turn: 1.6, slide: .0005, mass: 2.4, models: /delivery|garbage-truck/, share: 1.5 },
  bike: { name: 'Motorbike', top: 1.15, accel: 380, turn: 3.3, slide: .004, mass: .45, models: null, share: 0 },
  cop: { name: 'Cruiser', top: 1.05, accel: 270, turn: 2.6, slide: .001, mass: 1.2, models: /police/, share: 0 },
};

/** A random traffic class, weighted by how common each is. */
export function trafficKind(): VKind {
  const list = (Object.keys(CLASSES) as VKind[]).filter(k => CLASSES[k].share > 0);
  let r = Math.random() * list.reduce((s, k) => s + CLASSES[k].share, 0);
  for (const k of list) if ((r -= CLASSES[k].share) <= 0) return k;
  return 'sedan';
}

export const cls = (c: Car) => CLASSES[c.kind || 'sedan'];
