// Plans where buildings, empty lots, plazas and trees go, from the road graph and district styles.
import { rnd } from '../config';
import { nodes, edges, edgesNear, edgePoint, project, GEdge, SIDEWALK } from './roadgraph';
import { terrainH, WORLD_W, WORLD_H } from './terrain';
import { DIST, districtAt, districtCore, zones, zone, DistrictId } from './districts';
import { Box, makeBox, inBox } from './collision';

export interface Lot { box: Box; cx: number; cy: number; w: number; d: number; h: number; rot: number; base: number; style: number; dist: DistrictId; shops: boolean; pitched: boolean; side: number }  // side: which side of its street (the street is at local -side*d)
export interface Decal { cx: number; cy: number; w: number; d: number; rot: number; kind: 'clay' | 'plaza' }
export const lots: Lot[] = [], decals: Decal[] = [], trees: number[][] = [];

const rr = (a: [number, number]) => a[0] + rnd() * (a[1] - a[0]);
const CELL = 160, gcols = Math.ceil(WORLD_W / CELL) + 1;
const placed = new Map<number, Box[]>();
const corners = (b: Box) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => [b.cx + b.c * b.hx * u - b.s * b.hy * v, b.cy + b.s * b.hx * u + b.c * b.hy * v]);

function boxCells(b: Box, m: number) {
  const out: number[] = []; const r = Math.hypot(b.hx, b.hy) + m;
  for (let i = Math.floor((b.cx - r) / CELL); i <= Math.floor((b.cx + r) / CELL); i++)
    for (let j = Math.floor((b.cy - r) / CELL); j <= Math.floor((b.cy + r) / CELL); j++) out.push(j * gcols + i);
  return out;
}
/** Separating-axis test with a gap between the two boxes. */
function overlap(a: Box, b: Box, gap: number) {
  for (const [ax, ay] of [[a.c, a.s], [-a.s, a.c], [b.c, b.s], [-b.s, b.c]]) {
    const ra = Math.abs(a.hx * (a.c * ax + a.s * ay)) + Math.abs(a.hy * (-a.s * ax + a.c * ay));
    const rb = Math.abs(b.hx * (b.c * ax + b.s * ay)) + Math.abs(b.hy * (-b.s * ax + b.c * ay));
    if (Math.abs((b.cx - a.cx) * ax + (b.cy - a.cy) * ay) > ra + rb + gap) return false;
  }
  return true;
}
/** Does the road edge come closer than `clear` to the box? (slab test against the grown box) */
function roadHits(b: Box, e: GEdge, clear: number) {
  const A = nodes[e.a], B = nodes[e.b];
  const lx = (x: number, y: number) => (x - b.cx) * b.c + (y - b.cy) * b.s, ly = (x: number, y: number) => -(x - b.cx) * b.s + (y - b.cy) * b.c;
  const x0 = lx(A.x, A.y), y0 = ly(A.x, A.y), dx = lx(B.x, B.y) - x0, dy = ly(B.x, B.y) - y0;
  let t0 = 0, t1 = 1;
  for (const [p, q] of [[-dx, x0 + b.hx + clear], [dx, b.hx + clear - x0], [-dy, y0 + b.hy + clear], [dy, b.hy + clear - y0]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return true;
}
const clearance = (e: GEdge) => e.elevated ? e.half + 26 : e.kind === 'trail' ? e.half + 12 : e.half + SIDEWALK + 2;

function free(b: Box, gap: number) {
  for (const [x, y] of corners(b)) if (x < 30 || y < 30 || x > WORLD_W - 30 || y > WORLD_H - 30) return false;
  for (const z of zones) { const [x, y, w, h] = z.rect; if (overlap(b, makeBox(x + w / 2, y + h / 2, w, h, 0), 0)) return false; }
  const seen = new Set<number>();
  for (const [x, y] of [[b.cx, b.cy], ...corners(b)]) for (const id of edgesNear(x, y)) {
    if (seen.has(id)) continue; seen.add(id); if (roadHits(b, edges[id], clearance(edges[id]))) return false;
  }
  for (const k of boxCells(b, 0)) for (const o of placed.get(k) || []) if (overlap(b, o, gap)) return false;
  return true;
}
function reserve(b: Box) { for (const k of boxCells(b, 0)) { const l = placed.get(k); if (l) l.push(b); else placed.set(k, [b]); } }
const inAnyLot = (x: number, y: number, m: number) => { const k = Math.floor(y / CELL) * gcols + Math.floor(x / CELL); return (placed.get(k) || []).some(b => inBox(b, x, y, m)); };
const nearRoad = (x: number, y: number, m: number) => edgesNear(x, y).some(id => { const e = edges[id], p = project(e, x, y); return p.s > -e.half && p.s < e.len + e.half && Math.abs(p.lat) < e.half + m; });
const inZone = (x: number, y: number, ...ids: string[]) => zones.some(z => ids.includes(z.id) && x > z.rect[0] && x < z.rect[0] + z.rect[2] && y > z.rect[1] && y < z.rect[1] + z.rect[3]);

export function planLots() {
  // buildings and lots along both sides of every street
  for (const e of edges) {
    if (!e.ground) continue;
    const A = nodes[e.a], B = nodes[e.b], rot = Math.atan2(e.dy, e.dx);
    for (const side of [-1, 1]) {
      let s = A.r + SIDEWALK + 6;
      for (;;) {
        const mid = edgePoint(e, s), dist = districtAt(mid.x, mid.y), cfg = DIST[dist];
        if (dist === 'airport') break;
        const w = rr(cfg.w), d = rr(cfg.d);
        if (s + w > e.len - B.r - SIDEWALK - 6) break;
        const c = edgePoint(e, s + w / 2, side * (e.half + SIDEWALK + cfg.setback + d / 2)), box = makeBox(c.x, c.y, w, d, rot);
        if (!free(box, Math.max(2, cfg.gap * .5))) { s += 20; continue; }
        reserve(box);
        const roll = rnd();
        if (cfg.plaza && roll < cfg.plaza) decals.push({ cx: c.x, cy: c.y, w, d, rot, kind: 'plaza' });
        else if (cfg.clay && roll < cfg.clay) decals.push({ cx: c.x, cy: c.y, w, d, rot, kind: 'clay' });
        else {
          const core = Math.max(0, 1 - districtCore(c.x, c.y) / 1100), k = dist === 'downtown' || dist === 'midtown' ? Math.pow(rnd(), 1.6) * .45 + core * .55 : rnd();
          const base = Math.min(...corners(box).map(([x, y]) => terrainH(x, y))) - 1;
          lots.push({ box, cx: c.x, cy: c.y, w, d, h: cfg.h[0] + (cfg.h[1] - cfg.h[0]) * k, rot, base, style: cfg.styles[(rnd() * cfg.styles.length) | 0], dist, shops: rnd() < cfg.shops, pitched: cfg.roof === 'pitched', side });
        }
        s += w + cfg.gap;
      }
    }
  }
  // street trees on the outer edge of sidewalks
  for (const e of edges) {
    if (!e.ground) continue;
    const A = nodes[e.a], B = nodes[e.b];
    for (const side of [-1, 1]) for (let s = A.r + 30; s < e.len - B.r - 30; s += 45) {
      const p = edgePoint(e, s), cfg = DIST[districtAt(p.x, p.y)];
      if (rnd() > cfg.tree) continue;
      const q = edgePoint(e, s, side * (e.half + SIDEWALK + 5));
      if (!inAnyLot(q.x, q.y, 6) && !edgesNear(q.x, q.y).some(id => id !== e.id && edges[id].drive && (() => { const pp = project(edges[id], q.x, q.y); return pp.s > -40 && pp.s < edges[id].len + 40 && Math.abs(pp.lat) < edges[id].half + 6; })()) && !inZone(q.x, q.y, 'garage', 'airport'))
        trees.push([q.x, q.y, 7 + rnd() * 5]);
    }
  }
  // yard trees around buildings (lots of them in Buckhead)
  for (const l of lots) {
    const cfg = DIST[l.dist], n = Math.floor(cfg.yard) + (rnd() < cfg.yard % 1 ? 1 : 0);
    for (let i = 0; i < n * 3 && i < 40; i++) {
      const u = (rnd() * 2 - 1) * (l.w / 2 + 40), v = (rnd() * 2 - 1) * (l.d / 2 + 40);
      const x = l.cx + l.box.c * u - l.box.s * v, y = l.cy + l.box.s * u + l.box.c * v;
      if (inAnyLot(x, y, 8) || nearRoad(x, y, SIDEWALK + 6) || inZone(x, y, 'garage', 'stadium', 'convention', 'mall', 'railyard', 'airport')) continue;
      trees.push([x, y, 10 + rnd() * 10]);
    }
  }
  // the park in Midtown
  const park = zone('park'), [lx, ly, lrx, lry] = park.lake!;
  for (let i = 0; i < 160; i++) {
    const x = park.rect[0] + 50 + rnd() * (park.rect[2] - 100), y = park.rect[1] + 50 + rnd() * (park.rect[3] - 100);
    if (((x - lx) / (lrx + 40)) ** 2 + ((y - ly) / (lry + 40)) ** 2 < 1 || nearRoad(x, y, SIDEWALK + 6)) continue;
    trees.push([x, y, 10 + rnd() * 12]);
  }
}
