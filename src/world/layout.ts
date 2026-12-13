// City layout: blocks, buildings, parks, the respray garage, and collision.
import { N, BLOCK, ROAD, SIZE, rnd, road, R } from '../config';

export interface Building { x: number; y: number; w: number; h: number; c: string; lit: number }
export interface Park { x: number; y: number; s: number; trees: { x: number; y: number; r: number }[] }

export const buildings: Building[] = [], parks: Park[] = [];
export const roofs = ['#5b6f78', '#7a5c52', '#4f6b5a', '#8a7a5a', '#6a5f7d', '#47606e'];
export const garage = { x: BLOCK * 4 + ROAD + 20, y: BLOCK * 4 + ROAD + 20, w: 110, h: 110 };

export function generateLayout() {
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = i * BLOCK + ROAD + 22, y = j * BLOCK + ROAD + 22, s = BLOCK - ROAD - 44;
    if (i === 4 && j === 4) continue;
    if (rnd() < .14) { parks.push({ x, y, s, trees: Array.from({ length: 12 }, () => ({ x: x + rnd() * s, y: y + rnd() * s, r: 9 + rnd() * 10 })) }); continue; }
    const half = (s - 16) / 2;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++)
      buildings.push({ x: x + a * (half + 16), y: y + b * (half + 16), w: half, h: half, c: roofs[(rnd() * roofs.length) | 0], lit: rnd() });
  }
}

export function solid(x: number, y: number, r: number) {
  if (x < r || y < r || x > SIZE - r || y > SIZE - r) return true;
  for (const b of buildings) if (x > b.x - r && x < b.x + b.w + r && y > b.y - r && y < b.y + b.h + r) return true;
  return false;
}

export const roadPoint = () => {
  const k = (Math.random() * (N + 1)) | 0, t = R(ROAD, SIZE - ROAD);
  return Math.random() < .5 ? { x: road(k), y: t } : { x: t, y: road(k) };
};

/** True if nothing solid blocks the straight line between two points. */
export const sight = (ax: number, ay: number, bx: number, by: number) => {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 14);
  for (let i = 1; i < n; i++) if (solid(ax + (bx - ax) * i / n, ay + (by - ay) * i / n, 1)) return false;
  return true;
};
