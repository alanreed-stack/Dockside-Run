// Solid things the player, cars, people and bullets bump into.
import { WORLD_W, WORLD_H } from './terrain';
import { underRamp, layerStep } from './roadgraph';

/** Oriented box: centre, half sizes, and rotation (game angle of its x axis). */
export interface Box { cx: number; cy: number; hx: number; hy: number; c: number; s: number }
export const makeBox = (cx: number, cy: number, w: number, d: number, rot: number): Box => ({ cx, cy, hx: w / 2, hy: d / 2, c: Math.cos(rot), s: Math.sin(rot) });

const CELL = 160, cols = Math.ceil(WORLD_W / CELL) + 1, rows = Math.ceil(WORLD_H / CELL) + 1;
const cells: Box[][] = Array.from({ length: cols * rows }, () => []);
const ellipses: { x: number; y: number; rx: number; ry: number }[] = [];

export function addSolid(b: Box) {
  const ex = Math.abs(b.hx * b.c) + Math.abs(b.hy * b.s), ey = Math.abs(b.hx * b.s) + Math.abs(b.hy * b.c), m = 20;
  const x0 = Math.max(0, Math.floor((b.cx - ex - m) / CELL)), x1 = Math.min(cols - 1, Math.floor((b.cx + ex + m) / CELL));
  const y0 = Math.max(0, Math.floor((b.cy - ey - m) / CELL)), y1 = Math.min(rows - 1, Math.floor((b.cy + ey + m) / CELL));
  for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) cells[j * cols + i].push(b);
}
export const addEllipse = (x: number, y: number, rx: number, ry: number) => { ellipses.push({ x, y, rx, ry }); };

export const inBox = (b: Box, x: number, y: number, r: number) => {
  const dx = x - b.cx, dy = y - b.cy; return Math.abs(dx * b.c + dy * b.s) < b.hx + r && Math.abs(-dx * b.s + dy * b.c) < b.hy + r;
};

/** Ground-level obstacle at (x,y) for a body of radius r. */
export function solidGround(x: number, y: number, r: number) {
  const i = Math.floor(x / CELL), j = Math.floor(y / CELL);
  if (i >= 0 && j >= 0 && i < cols && j < rows) for (const b of cells[j * cols + i]) if (inBox(b, x, y, r)) return true;
  for (const e of ellipses) { const dx = (x - e.x) / (e.rx + r), dy = (y - e.y) / (e.ry + r); if (dx * dx + dy * dy < 1) return true; }
  return underRamp(x, y, r);
}

/** Blocked at (x,y)? On layer 1 (highway deck) anything off the deck is blocked by the barriers. */
export function solid(x: number, y: number, r: number, layer = 0) {
  if (x < r || y < r || x > WORLD_W - r || y > WORLD_H - r) return true;
  if (layer === 1) return layerStep(1, x, y, x, y, r) === -1;
  return solidGround(x, y, r);
}

/**
 * Tries a move and returns the layer to be on afterwards, or -1 if blocked.
 * Handles driving up and down ramps.
 */
export function tryMove(layer: number, x: number, y: number, nx: number, ny: number, r: number) {
  if (nx < r || ny < r || nx > WORLD_W - r || ny > WORLD_H - r) return -1;
  const next = layerStep(layer, x, y, nx, ny, r);
  if (next === -1) return -1;
  if (next === 0 && solidGround(nx, ny, r)) {
    // already wedged into something (a crash or another car shoved us there): let it move as long as it
    // doesn't go any deeper, so a car or person can always back out instead of being stuck for good
    if (layer !== 0 || !solidGround(x, y, r)) return -1;
    let clear = r; while (clear > 0 && solidGround(x, y, clear)) clear -= 2;
    if (solidGround(nx, ny, Math.max(0, clear - .5))) return -1;
  }
  return next;
}

/** True if nothing solid blocks the straight line between two points. */
export const sight = (ax: number, ay: number, bx: number, by: number) => {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 14);
  for (let i = 1; i < n; i++) if (solid(ax + (bx - ax) * i / n, ay + (by - ay) * i / n, 1)) return false;
  return true;
};
