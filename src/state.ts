// Mutable game state shared by every system.
export interface Car {
  x: number; y: number; a: number; v: number; vx: number; vy: number;
  color: string; type: string; hit: number;
  hp?: number; gone?: number; cool?: number; stuck?: number; slow?: number;
}
export interface Ped {
  x: number; y: number; a: number; v: number; c: string; scare: number; down?: number;
  // peds have no type or color; declared so Car | Ped checks read the same as the original
  type?: undefined; color?: undefined;
}
export type Body = Car | Ped;
export interface Player { x: number; y: number; a: number; inCar: Car | null }
export interface Job { x: number; y: number; stage: number; time: number; pay: number }
export interface Shot { x: number; y: number; tx: number; ty: number; h: number; t: number }
export interface Crate { x: number; y: number; kind: 'health' | 'ammo'; wait: number }

export const S = {
  player: null as Player,
  car: null as Car, // the car the player last drove
  cars: [] as Car[],
  peds: [] as Ped[],
  cops: [] as Car[],
  cash: 0,
  best: 0,
  heat: 0,
  job: null as Job | null,
  running: false,
  msgT: 0,
  copTimer: 0,
  unseen: 0,
  bust: 0,
  clock: 0,
  // combat
  wi: 1,
  ammo: [] as number[],
  health: 100,
  cool: 0,
  shots: [] as Shot[],
  crates: [] as Crate[],
  target: null as Body | null,
};

/** Held controls: up, down, left, right, brake, use, fire, swap. */
export const keys: Record<string, number> = {};
