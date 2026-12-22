// Mutable game state shared by every system.
export interface Car {
  x: number; y: number; a: number; v: number; vx: number; vy: number;
  color: string; type: string; hit: number;
  own?: boolean;   // Jo's own car (the one she starts in, or one kept at Big Clutch): never on the export list
  hp?: number; gone?: number; cool?: number; stuck?: number; slow?: number;
  layer?: number;  // 0 ground, 1 highway deck
  nav?: Nav;       // AI traffic: where on the road graph it is
  path?: number[]; pathT?: number; pathTo?: { x: number; y: number }; // police route, or an AI driver's route to pathTo
  stun?: number;   // seconds a taser keeps a car stalled
  fleeTop?: number; // top speed of a story car on the run
  rival?: { name: string; next: number; done: number; skill: number; k: number; stuckT: number }; // a street-race rival: next checkpoint, finish time
  kind?: import('./vehicles/classes').VKind; // vehicle class: speed, handling, weight, which models fit
  truck?: number; // a food truck (world/events.ts TRUCKS index)
  flee?: { x: number; y: number } | null; // a story car running for this spot
  air?: number;    // height above the road while flying off a stunt ramp (world/stunts.ts)
  jump?: { h: number; vh: number; x0: number; y0: number; t: number; i: number; top: number }; // the flight in progress
  block?: boolean;                 // a roadblock cruiser, parked across the road
  search?: { x: number; y: number } | null; // where a searching cop is heading
  sig?: number;    // turn signal: -1 or +1 for the side it blinks on, 0 off
  sw?: number;     // the player's steering wheel, eased toward the stick or keys
  wait?: number; honk?: number; lc?: number; // AI traffic: seconds stuck behind someone, horn cooldown, lane-change easing
}
/** AI driving state: edge index, travel direction (1 = a to b), distance from the start node, lane. */
export interface Nav { e: number; dir: number; s: number; lane: number; next?: Nav }
export interface Ped {
  x: number; y: number; a: number; v: number; c: string; scare: number; down?: number; act?: string; actT?: number; seat?: number[]; back?: number[]; // act: 'crouch' (ducking), 'gawk', 'chat' or 'wait' for actT seconds
  e: number; dir: number; s: number; side: number; // sidewalk position on the road graph
  mode: 'walk' | 'go' | 'free'; tx?: number; ty?: number; next?: Nav;
  // peds have no type or color; declared so Car | Ped checks read the same as the original
  type?: undefined; color?: undefined;
  thief?: boolean; // running off with a bag (missions/encounters.ts moves him)
  dead?: boolean;  // hit by a bullet, a car or the bat: stays down (no blood) and fades away when down runs out
  shirt?: string; hang?: number[]; hangId?: string; // a crowd member: shirt colour, and the spot [x, y, facing] they stay at (world/events.ts)
}
export type Body = Car | Ped;
export interface Player { x: number; y: number; a: number; inCar: Car | null; layer: number }
/** A job waiting on the map: drive into its beam to take it. */
export interface Offer { kind: string; x: number; y: number; story?: number; armed?: boolean; hinted?: boolean } // armed once the player has been away from it
export interface Job { x: number; y: number; stage: number; time: number; pay: number }
export interface Shot { x: number; y: number; tx: number; ty: number; h: number; t: number; c?: string; zap?: boolean }
export interface Casing { x: number; y: number; h: number; vx: number; vy: number; vh: number; t: number; a: number }
export interface Spark { x: number; y: number; h: number; t: number }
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
  wp: null as { x: number; y: number } | null, // the pin dropped on the phone map
  job: null as Job | null,       // where the yellow arrow points (the active goal), see missions/missions.ts
  mission: null as any,          // the running mission (missions/missions.ts Mission)
  offers: [] as Offer[],         // jobs waiting on the map
  story: 0,                      // story chapters finished
  debt: 5000,                    // what Jo still owes Big Clutch Garage
  running: false,
  paused: false,                 // the pause menu is open (ui/pause.ts)
  msgT: 0,
  copTimer: 0,
  unseen: 0,
  bust: 0,
  clock: 0,
  // combat
  wi: 1,
  ammo: [] as number[],          // spare rounds per weapon
  mag: [] as number[],           // rounds in the magazine per weapon
  reloadT: 0, reloadAt: -9, reloadClick: false, drawAt: -9, // reload countdown; when the weapon was drawn
  kick: 0,                       // recoil, fades fast (camera and gun)
  casings: [] as Casing[],       // spent brass flying out of the gun
  zaps: [] as { x: number; y: number; t: number }[], // taser crackle on whoever was hit
  health: 100,
  cool: 0,
  shots: [] as Shot[],
  crates: [] as Crate[],
  target: null as Body | null,
  aiming: false,                 // holding aim: tighter auto-aim, over-the-shoulder camera, slower walk
  shotAt: -9, shoveAt: -9,
  fx: { jumpAt: -9, useAt: -9, useCar: null as Car | null, entering: false, ex: 0, ey: 0, pickAt: -9, kick: false, rollAt: -9, push: 0, swingAt: -9, throwAt: -9 }, // one-shot moves for the animation
        // game clock of the last shot and shove (drives the clips)
  sparks: [] as Spark[],         // impact sparks where a shot or shove landed
  hitT: 0, hurtT: 0,             // hit-marker flash, and the red edge when Jo is hit
  ko: 0,                         // seconds left on the knocked-out screen before the round restarts
  bill: 0,                       // the hospital bill shown on that screen
  crouch: false, cover: false,   // crouching on foot; crouched with a car or wall between Jo and the nearest cop
  seen: null as { x: number; y: number } | null, // where the police last saw the player
  searching: false,              // heat is up but no one can see the player
  heli: null as { x: number; y: number; h: number; a: number; leave: number } | null,
  blockT: 0,                     // seconds until the next roadblock may go up
};

/** Held controls: up, down, left, right, brake, use, fire, swap, aim. */
export const keys: Record<string, number> = {};
