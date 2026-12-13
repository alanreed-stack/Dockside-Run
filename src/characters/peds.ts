// Pedestrians on the sidewalks, and the player walking on foot.
import { N, ROAD, SIZE, road, R } from '../config';
import { S, Ped, Car, keys } from '../state';
import { solid } from '../world/layout';
import { beep } from '../audio/sound';
import { addHeat } from '../police/police';

export function ped(): Ped {
  const k = (Math.random() * (N + 1)) | 0, side = Math.random() < .5 ? -1 : 1, t = R(ROAD, SIZE - ROAD), h = Math.random() < .5;
  const off = Math.min(SIZE - 6, Math.max(6, road(k) + side * (ROAD / 2 + 11)));
  return { x: h ? t : off, y: h ? off : t, a: h ? (Math.random() < .5 ? 0 : Math.PI) : (Math.random() < .5 ? 1 : -1) * Math.PI / 2, v: R(18, 34), c: `hsl(${Math.random() * 360} 55% 65%)`, scare: 0 };
}

export function walkPlayer(dt: number) {
  const { player } = S;
  player.a += ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * 2.8 * dt;
  const m = (keys.up ? 1 : 0) - (keys.down ? .6 : 0);
  if (m) {
    const nx = player.x + Math.cos(player.a) * m * 105 * dt, ny = player.y + Math.sin(player.a) * m * 105 * dt;
    if (!solid(nx, player.y, 7)) player.x = nx; if (!solid(player.x, ny, 7)) player.y = ny;
  }
}

/** Knocked-down peds respawn; a fast car hitting a ped costs heat. */
export function updatePeds(dt: number, inCar: Car | null) {
  const { peds } = S;
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i]; if (p.down) { p.down -= dt; if (p.down <= 0) peds[i] = ped(); continue; } p.scare = Math.max(0, p.scare - dt);
    if (inCar && Math.abs(inCar.v) > 60) {
      const d = Math.hypot(p.x - inCar.x, p.y - inCar.y);
      if (d < 20) { addHeat(1); beep(520, .08); peds[i] = ped(); continue; }
      if (d < 70) { p.scare = 1; p.a = Math.atan2(p.y - inCar.y, p.x - inCar.x); }
    }
    const s = p.v * (p.scare ? 3 : 1), nx = p.x + Math.cos(p.a) * s * dt, ny = p.y + Math.sin(p.a) * s * dt;
    if (solid(nx, ny, 5)) p.a += Math.PI / 2 + Math.random(); else { p.x = nx; p.y = ny; }
  }
}
