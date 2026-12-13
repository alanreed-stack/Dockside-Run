// Car physics, AI traffic, car-to-car bumps, and getting in or out.
import { N, BLOCK, ROAD, SIZE, road, R } from '../config';
import { S, Car } from '../state';
import { solid } from '../world/layout';
import { mustStop } from '../world/traffic-lights';
import { beep } from '../audio/sound';
import { addHeat } from '../police/police';

export function mkCar(x: number, y: number, a: number, color: string, type: string): Car { return { x, y, a, v: 0, vx: 0, vy: 0, color, type, hit: 0 }; }

export function trafficCar() {
  const horiz = Math.random() < .5, k = (Math.random() * (N + 1)) | 0, dir = Math.random() < .5 ? 1 : -1, t = R(ROAD, SIZE - ROAD);
  const lane = road(k) + (horiz ? dir : -dir) * 26;
  const c = mkCar(horiz ? t : lane, horiz ? lane : t, horiz ? (dir > 0 ? 0 : Math.PI) : dir * Math.PI / 2, ['#d9dee0', '#3d7ea6', '#b4483c', '#6c8f4e', '#222a30'][(Math.random() * 5) | 0], 'traffic');
  c.v = R(70, 120); return c;
}

/** Arcade car model with drift: gas and steer from -1 to 1. */
export function drive(c: Car, dt: number, gas: number, steer: number, brake: number | boolean, max: number) {
  c.v += gas * (gas > 0 ? 260 : 200) * dt;
  c.v *= Math.pow(brake ? .12 : gas ? .8 : .45, dt);
  c.v = Math.max(-90, Math.min(max, c.v));
  c.a += steer * Math.min(1, Math.abs(c.v) / 90) * (brake ? 3.6 : 2.5) * dt * Math.sign(c.v);
  const grip = 1 - Math.pow(brake ? .15 : .001, dt);
  c.vx += (Math.cos(c.a) * c.v - c.vx) * grip; c.vy += (Math.sin(c.a) * c.v - c.vy) * grip;
  const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt;
  if (solid(nx, ny, 14)) { if (Math.abs(c.v) > 140 && c === S.car) beep(90, .15); c.v *= -.3; c.vx *= -.3; c.vy *= -.3; }
  else { c.x = nx; c.y = ny; }
}

/** E key: step out of the car, or take the nearest one. Taking a traffic car draws heat. */
export function useVehicle() {
  const { player, cars } = S, c = player.inCar;
  if (c) {
    for (const s of [-1, 1]) {
      const x = c.x + Math.cos(c.a + s * 1.57) * 26, y = c.y + Math.sin(c.a + s * 1.57) * 26;
      if (!solid(x, y, 7)) { player.x = x; player.y = y; player.inCar = null; player.a = c.a; c.v = 0; c.type = 'parked'; return; }
    }
  } else {
    let near: Car | null = null, d = 46;
    for (const o of cars) { if (o.type === 'wreck') continue; const q = Math.hypot(o.x - player.x, o.y - player.y); if (q < d) { d = q; near = o; } }
    if (near) { if (near.type === 'traffic') addHeat(1); near.type = 'player'; player.inCar = near; S.car = near; beep(330); }
  }
}

/** Moves AI traffic along lanes and resolves the player's car bumping others. */
export function updateTraffic(dt: number, inCar: Car | null) {
  const { cars, player, cops } = S;
  for (const c of cars) {
    c.hit = Math.max(0, c.hit - dt);
    if (c.type !== 'traffic' || c === inCar) continue;
    const fx = Math.cos(c.a), fy = Math.sin(c.a);
    const blocked = (cars as { x: number; y: number }[]).concat(player.inCar ? [] : [player]).some(o => {
      if (o === c) return false; const dx = o.x - c.x, dy = o.y - c.y, f = dx * fx + dy * fy; return f > 0 && f < 52 && Math.abs(dx * -fy + dy * fx) < 18;
    });
    if (!blocked && !c.hit && !mustStop(c, c.v * dt)) { c.x += fx * c.v * dt; c.y += fy * c.v * dt; }
    if (c.x < 40 || c.y < 40 || c.x > SIZE - 40 || c.y > SIZE - 40) {
      c.a += Math.PI; c.x = Math.max(41, Math.min(SIZE - 41, c.x)); c.y = Math.max(41, Math.min(SIZE - 41, c.y));
      // hop to the matching lane
      const horiz = Math.abs(Math.cos(c.a)) > .5, dir = Math.sign(horiz ? Math.cos(c.a) : Math.sin(c.a));
      const k = Math.max(0, Math.min(N, Math.round(((horiz ? c.y : c.x) - ROAD / 2) / BLOCK)));
      if (horiz) c.y = road(k) + dir * 26; else c.x = road(k) - dir * 26;
    }
  }
  if (inCar) for (const c of cars) {
    if (c === inCar) continue; const dx = c.x - inCar.x, dy = c.y - inCar.y, d = Math.hypot(dx, dy);
    if (d < 30 && d > 0) {
      const push = 30 - d; const nx = inCar.x - dx / d * push, ny = inCar.y - dy / d * push; if (!solid(nx, ny, 14)) { inCar.x = nx; inCar.y = ny; }
      if (!c.hit && Math.abs(inCar.v) > 110) { beep(110); if (cops.includes(c)) addHeat(.6); else addHeat(.25); }
      c.hit = 1; inCar.v *= .6; inCar.vx *= .6; inCar.vy *= .6;
    }
  }
}
