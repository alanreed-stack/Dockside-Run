// Smoke grenades: thrown in an arc, they pop into a thick cloud for a few seconds. The police can't see
// Jo through it or inside it, and people nearby move away from it. Nobody is hurt.
import { S } from '../state';
import { solid } from '../world/collision';
import { bang } from '../audio/sound';

export interface Smoke { x0: number; y0: number; x: number; y: number; fly: number; age: number; r: number }
export const smokes: Smoke[] = [];
const FLY = .75, LIFE = 12, R = 110;
let popped = 0;
/** How many grenades have popped so far (a story step waits for the next one). */
export const smokeCount = () => popped;

/** Throws toward (tx, ty), stopping short at the first wall. */
export function throwSmoke(tx: number, ty: number) {
  const p = S.player, a = Math.atan2(ty - p.y, tx - p.x), d = Math.min(230, Math.hypot(tx - p.x, ty - p.y));
  let len = d; for (let f = 10; f < d; f += 8) if (solid(p.x + Math.cos(a) * f, p.y + Math.sin(a) * f, 2, p.layer)) { len = f - 8; break; }
  smokes.push({ x0: p.x, y0: p.y, x: p.x + Math.cos(a) * len, y: p.y + Math.sin(a) * len, fly: 0, age: -1, r: 0 });
  if (smokes.length > 4) smokes.shift();
}

export function tickSmoke(dt: number) {
  for (const s of smokes) {
    if (s.age < 0) { if ((s.fly += dt) >= FLY) { s.age = 0; popped++; bang(.2, 300, .6); } continue; }
    s.age += dt; s.r = R * Math.min(1, s.age / 1.2) * (s.age > LIFE - 2 ? Math.max(0, (LIFE - s.age) / 2) : 1);
    // people walk out of the cloud
    for (const p of S.peds) if (!p.down && Math.hypot(p.x - s.x, p.y - s.y) < s.r) { p.scare = Math.max(p.scare || 0, 2); p.a = Math.atan2(p.y - s.y, p.x - s.x); }
  }
  for (let i = smokes.length - 1; i >= 0; i--) if (smokes[i].age > LIFE) smokes.splice(i, 1);
}

/** True when a cloud sits between the two points, or either point is inside one. */
export function smokeBlocks(ax: number, ay: number, bx: number, by: number) {
  for (const s of smokes) {
    if (s.age < 0 || s.r < 20) continue;
    const r = s.r * .85, dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((s.x - ax) * dx + (s.y - ay) * dy) / L));
    if (Math.hypot(ax + dx * t - s.x, ay + dy * t - s.y) < r) return true;
  }
  return false;
}
export const resetSmoke = () => { smokes.length = 0; };
