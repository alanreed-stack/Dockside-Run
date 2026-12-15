// City events: food trucks parked along the BeltLine with a crowd around them, and game day at the
// Dome (16:00 to 21:30 game time): fans in Kudzu green and gold outside, more traffic, the roof lit up.
import * as T from 'three';
import { S, Car, Ped } from '../state';
import { edges, edgePoint } from './roadgraph';
import { zone } from './districts';
import { solid } from './collision';
import { terrainH } from './terrain';
import { clock } from '../core/daylight';
import { scene } from '../core/scene';
import { addGlow } from '../core/look';
import { mkCar, trafficCar } from '../vehicles/traffic';
import { ped } from '../characters/peds';
import { feedEvent } from '../ui/feed';

export const TRUCKS = [
  { name: "TACO 'BOUT IT", color: '#e8b52a', ac: '#d8452f' },
  { name: 'SMOKE SIGNALS BBQ', color: '#3a2a22', ac: '#ff8a2a' },
  { name: 'THE GRILLED CHEESUS', color: '#f2e6c4', ac: '#e0a21c' },
  { name: 'PHO SHO', color: '#2bb6a8', ac: '#ffffff' },
  { name: 'WAFFLE WAGON', color: '#c0392b', ac: '#ffe08a' },
  { name: "KENJI'S KITCHEN", color: '#2f6fd8', ac: '#ffd23f' }, // Act 4's impounded truck, not parked on the BeltLine
];
export const KUDZU = ['#1d5c2e', '#2f7d3c', '#ffd84a', '#e8c22a'];

type Spot = { x: number; y: number; a: number; id: string };
export const truckSpots: { x: number; y: number; a: number; side: number }[] = [];
const foodCrowd: Spot[] = [], fanSpots: Spot[] = [];
export const gameState = { on: false, force: null as boolean | null };
let halo: T.Mesh | null = null, extra: Car[] = [], wasOn = false, topT = 0;

/** Finds parking beside the BeltLine trail and the plaza around the Dome. Called once, after the city is built. */
export function planEvents() {
  const trail = edges.filter(e => e.kind === 'trail');
  const N = TRUCKS.length - 1;
  for (let k = 0; k < N && trail.length; k++) {
    const e = trail[Math.floor((k + .5) / N * trail.length)];
    for (const side of [1, -1]) {
      const q = edgePoint(e, e.len / 2, side * 44), a = Math.atan2(e.dy, e.dx);
      if (solid(q.x, q.y, 14)) continue;
      truckSpots.push({ x: q.x, y: q.y, a, side: -side }); // side: where the serving window faces (towards the trail)
      // the line at the serving window
      for (let i = 0; i < 4; i++) {
        const along = (i - 1.5) * 9, out = -side * (19 + (i % 2) * 5), x = q.x + Math.cos(a) * along + Math.cos(a + Math.PI / 2) * out, y = q.y + Math.sin(a) * along + Math.sin(a + Math.PI / 2) * out;
        if (!solid(x, y, 4)) foodCrowd.push({ x, y, a: Math.atan2(q.y - y, q.x - x), id: 'truck' + k });
      }
      break;
    }
  }
  const [sx, sy, rx, ry] = zone('stadium').dome!;
  const [zx, zy, zw, zh] = zone('stadium').rect, inPlaza = (x: number, y: number) => x > zx + 40 && x < zx + zw - 40 && y > zy + 40 && y < zy + zh - 40;
  for (let i = 0; i < 48; i++) {
    const t = i / 48 * Math.PI * 2 + Math.random() * .1, k = 1.16 + Math.random() * .2, x = sx + Math.cos(t) * rx * k, y = sy + Math.sin(t) * ry * k;
    if (inPlaza(x, y) && !solid(x, y, 4)) fanSpots.push({ x, y, a: t + Math.PI + (Math.random() - .5), id: 'fan' });
  }
  // the light ring on the Dome's roof, lit on game nights
  halo = new T.Mesh(new T.TorusGeometry(1, .035, 8, 64), addGlow(new T.MeshStandardMaterial({ color: '#203010', emissive: '#ffd84a' }), 1.5, 4));
  halo.rotation.x = Math.PI / 2; halo.scale.set(rx * .98, ry * .98, 30); halo.position.set(sx, terrainH(sx, sy) + 70, sy); halo.visible = false; scene.add(halo);
}

/** The food trucks themselves: parked vans you can take (the sign comes along). */
export function foodTrucks(): Car[] {
  return truckSpots.map((s, i) => { const c = mkCar(s.x, s.y, s.a, TRUCKS[i].color, 'parked', 'van'); c.truck = i; return c; });
}

const isGame = () => gameState.force ?? (clock.hours >= 16 && clock.hours < 21.5);

/** Puts someone at a spot: they stay there chatting, eating or cheering until something scares them. */
function stand(spots: Spot[], need: number, shirt?: () => string) {
  const near = spots.filter(s => Math.hypot(s.x - S.player.x, s.y - S.player.y) < 650);
  if (!near.length) return;
  const have = S.peds.filter(p => p.hang && near.some(s => s.id === p.hangId)).length;
  if (have >= Math.min(need, near.length)) return;
  const free = near.filter(s => !S.peds.some(p => p.hang && p.hang[0] === s.x && p.hang[1] === s.y));
  const s = free[(Math.random() * free.length) | 0]; if (!s) return;
  // swap in for a walker far from the player, so the crowd count stays the same
  const i = S.peds.findIndex(p => !p.hang && !p.down && Math.hypot(p.x - S.player.x, p.y - S.player.y) > 700);
  if (i < 0) return;
  const p: Ped = { ...ped(0, 1e9), x: s.x, y: s.y, a: s.a, hang: [s.x, s.y, s.a], hangId: s.id, act: 'wait', actT: Math.random() * 3 };
  if (shirt) p.shirt = shirt();
  S.peds[i] = p;
}

/** Called each frame while the game runs. */
export function tickEvents(dt: number) {
  const on = isGame(); gameState.on = on;
  if (halo) halo.visible = on;
  if (on && !wasOn) feedEvent('game');
  if (!on && wasOn) for (const p of S.peds) if (p.hangId === 'fan') { p.hang = undefined; p.hangId = undefined; p.mode = 'free'; p.act = undefined; p.actT = 0; } // the game's over: everyone heads off
  wasOn = on;
  if ((topT -= dt) > 0) return; topT = .25;
  stand(foodCrowd, 12);
  if (Math.hypot(S.player.x - truckSpots[0]?.x, S.player.y - truckSpots[0]?.y) < 2200 && Math.random() < .01) feedEvent('trucks');
  const [sx, sy] = zone('stadium').dome!, nearDome = Math.hypot(S.player.x - sx, S.player.y - sy);
  if (on) stand(fanSpots, 28, () => KUDZU[(Math.random() * KUDZU.length) | 0]);
  // game traffic: more cars around Downtown before and after the game
  extra = extra.filter(c => S.cars.includes(c));
  if (on && nearDome < 1100 && extra.length < 14) { const c = trafficCar(300, 900); S.cars.push(c); extra.push(c); }
  if ((!on || nearDome > 1600) && extra.length) {
    const c = extra.find(c => c !== S.player.inCar && Math.hypot(c.x - S.player.x, c.y - S.player.y) > 900);
    if (c) { S.cars.splice(S.cars.indexOf(c), 1); extra.splice(extra.indexOf(c), 1); }
  }
}

/** A hanging-out pedestrian: stays put, takes turns at chatting, waiting and (fans) cheering. */
export function hangOut(p: Ped, dt: number) {
  p.x = p.hang![0]; p.y = p.hang![1];
  if ((p.actT = (p.actT || 0) - dt) > 0) return;
  const fan = p.hangId === 'fan', r = Math.random();
  p.act = fan ? (r < .45 ? 'dance' : r < .8 ? 'chat' : 'wait') : (r < .5 ? 'wait' : r < .9 ? 'chat' : 'pickup');
  p.a = p.hang![2] + (Math.random() - .5) * .8; p.actT = 3 + Math.random() * 5;
}

/** Clears event state for a new round. */
export function resetEvents() { extra = []; wasOn = false; }
