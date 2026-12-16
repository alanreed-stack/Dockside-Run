// The road graph from data/roads.json, plus geometry queries on it.
import raw from '../../data/roads.json';
import D from '../../data/districts.json';
import { terrainH, WORLD_W, WORLD_H } from './terrain';

export const DECK = D.highway.deck, LANE = 34, SIDEWALK = 18;
/** The elevated Connector keeps its own lane width: its ramps sit 122 from its centre line, so it can't grow. */
export const HW_LANE = 24;
export type Kind = 'street' | 'avenue' | 'highway' | 'ramp' | 'link' | 'trail';

export interface GNode { id: number; x: number; y: number; deck: boolean; edges: number[]; r: number; signal: boolean }
export interface GEdge {
  id: number; a: number; b: number; lanes: number; kind: Kind;
  len: number; dx: number; dy: number; half: number;
  elevated: boolean; drive: boolean; ground: boolean; walk: boolean;
}

export const nodes: GNode[] = (raw.nodes as number[][]).map((n, id) => ({ id, x: n[0], y: n[1], deck: n[2] === 1, edges: [], r: 0, signal: false }));
export const edges: GEdge[] = (raw.edges as [number, number, number, Kind][]).map(([a, b, lanes, kind], id) => {
  const A = nodes[a], B = nodes[b], len = Math.hypot(B.x - A.x, B.y - A.y);
  const elevated = kind === 'highway' || kind === 'ramp' || kind === 'link';
  return {
    id, a, b, lanes, kind, len, dx: (B.x - A.x) / len, dy: (B.y - A.y) / len, half: kind === 'trail' ? 10 : kind === 'ramp' || kind === 'link' ? 38 : lanes * (kind === 'highway' ? HW_LANE : LANE) / 2 + 6,
    elevated, drive: kind !== 'trail', ground: kind === 'street' || kind === 'avenue', walk: kind === 'street' || kind === 'avenue' || kind === 'trail',
  };
});
for (const e of edges) { nodes[e.a].edges.push(e.id); nodes[e.b].edges.push(e.id); }
for (const n of nodes) {
  const drv = n.edges.map(i => edges[i]).filter(e => e.drive);
  n.r = Math.max(0, ...n.edges.map(i => edges[i]).filter(e => n.deck ? e.elevated : !e.elevated || e.kind === 'ramp').map(e => e.half));
  n.signal = !n.deck && drv.length >= 3;
}
export const ramps = edges.filter(e => e.kind === 'ramp');
export const elevated = edges.filter(e => e.elevated);
/** Deck joints where elevated roads meet at an angle: a round patch the width of the narrowest one. */
export const joints = nodes.filter(n => n.deck && n.edges.filter(i => edges[i].elevated).length >= 2).map(n => ({ n, r: Math.min(...n.edges.map(i => edges[i]).filter(e => e.elevated).map(e => e.half)) }));

/** Width of one lane on this edge. */
export const laneWidth = (e: GEdge) => e.elevated ? HW_LANE : LANE;

/** Position along an edge measured from node a, plus sideways offset (positive = right of a->b). */
export const edgePoint = (e: GEdge, s: number, lat = 0) => {
  const A = nodes[e.a]; return { x: A.x + e.dx * s - e.dy * lat, y: A.y + e.dy * s + e.dx * lat };
};
/** Projection of a point onto an edge: s along from a, lat sideways (right positive). */
export const project = (e: GEdge, x: number, y: number) => {
  const A = nodes[e.a], rx = x - A.x, ry = y - A.y; return { s: rx * e.dx + ry * e.dy, lat: -rx * e.dy + ry * e.dx };
};
/** For a ramp: 0 at its ground end, 1 at the deck end. */
export const rampT = (e: GEdge, s: number) => { const t = Math.max(0, Math.min(1, s / e.len)); return nodes[e.a].deck ? 1 - t : t; };
/** Height of the road surface at distance s along an edge. */
export function edgeHeight(e: GEdge, s: number) {
  const p = edgePoint(e, s), t = terrainH(p.x, p.y);
  return e.kind === 'ramp' ? t + DECK * rampT(e, s) : e.elevated ? t + DECK : t;
}

// spatial hash of edges for quick lookups
const CELL = 200, cols = Math.ceil(WORLD_W / CELL) + 1, rows = Math.ceil(WORLD_H / CELL) + 1;
const cells: number[][] = Array.from({ length: cols * rows }, () => []);
for (const e of edges) {
  const A = nodes[e.a], B = nodes[e.b], m = e.half + 60;
  const x0 = Math.max(0, Math.floor((Math.min(A.x, B.x) - m) / CELL)), x1 = Math.min(cols - 1, Math.floor((Math.max(A.x, B.x) + m) / CELL));
  const y0 = Math.max(0, Math.floor((Math.min(A.y, B.y) - m) / CELL)), y1 = Math.min(rows - 1, Math.floor((Math.max(A.y, B.y) + m) / CELL));
  for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) cells[j * cols + i].push(e.id);
}
export function edgesNear(x: number, y: number): number[] {
  const i = Math.floor(x / CELL), j = Math.floor(y / CELL);
  return i < 0 || j < 0 || i >= cols || j >= rows ? [] : cells[j * cols + i];
}

/** Distance from a point to the edge segment. */
export function segDist(e: GEdge, x: number, y: number) {
  const p = project(e, x, y), s = Math.max(0, Math.min(e.len, p.s)), q = edgePoint(e, s);
  return Math.hypot(x - q.x, y - q.y);
}

/** Inside the drivable deck of the highway, ramps or links (r is the body radius). */
export function onDeck(x: number, y: number, r: number) {
  for (const e of elevated) { const p = project(e, x, y); if (p.s >= 0 && p.s <= e.len && Math.abs(p.lat) < e.half - r) return true; }
  for (const j of joints) if (Math.hypot(x - j.n.x, y - j.n.y) < j.r - r) return true;
  return false;
}

/** Surface height for something at (x,y). layer 1 is the highway deck, 0 the ground. */
/** Stunt kickers on the street (filled by world/stunts.ts): a short slope up, then a steeper one down, so
 *  slow traffic just rolls over them. u runs along dir from the foot of the ramp. */
export interface Kicker { x: number; y: number; dx: number; dy: number; w: number; up: number; down: number; h: number }
export const kickers: Kicker[] = [];
export function kickerH(x: number, y: number) {
  for (const k of kickers) {
    const rx = x - k.x, ry = y - k.y, u = rx * k.dx + ry * k.dy; if (u < 0 || u > k.up + k.down) continue;
    if (Math.abs(-rx * k.dy + ry * k.dx) > k.w) continue;
    return u < k.up ? k.h * u / k.up : k.h * (1 - (u - k.up) / k.down);
  }
  return 0;
}
export function heightAt(x: number, y: number, layer = 0) {
  if (layer === 1) {
    let h = -1e9;
    for (const e of elevated) { const p = project(e, x, y); if (p.s >= -4 && p.s <= e.len + 4 && Math.abs(p.lat) < e.half + 4) h = Math.max(h, edgeHeight(e, Math.max(0, Math.min(e.len, p.s)))); }
    if (h === -1e9) for (const j of joints) if (Math.hypot(x - j.n.x, y - j.n.y) < j.r + 4) h = terrainH(x, y) + DECK;
    return h > -1e9 ? h : terrainH(x, y) + DECK;
  }
  let t = terrainH(x, y) + (kickers.length ? kickerH(x, y) : 0);
  for (const e of ramps) { // foot of a ramp rises a little before you switch onto the deck
    const p = project(e, x, y), k = rampT(e, p.s);
    if (p.s >= 0 && p.s <= e.len && Math.abs(p.lat) < e.half && k < .12) t += DECK * k;
  }
  return t;
}

/** Ramp body you can't drive through from the ground (its low, solid part). */
export function underRamp(x: number, y: number, r: number) {
  for (const e of ramps) { const p = project(e, x, y), k = rampT(e, p.s); if (k > .1 && k < .55 && Math.abs(p.lat) < e.half + r) return true; }
  return false;
}

/**
 * Moving from (x,y) to (nx,ny) on a layer: returns the new layer, or -1 if the move is blocked
 * by the deck edge. Ground-level obstacles are checked separately.
 */
export function layerStep(layer: number, x: number, y: number, nx: number, ny: number, r: number) {
  const vx = nx - x, vy = ny - y, v = Math.hypot(vx, vy) || 1;
  if (layer === 0) {
    for (const e of ramps) {
      const p = project(e, nx, ny), k = rampT(e, p.s);
      const up = nodes[e.a].deck ? -1 : 1, along = (vx * e.dx + vy * e.dy) / v * up;
      if (Math.abs(p.lat) < e.half - 4 && k > .06 && k < .12 && along > .4) return 1;
    }
    return 0;
  }
  for (const e of ramps) { const p = project(e, nx, ny); if (p.s >= 0 && p.s <= e.len && Math.abs(p.lat) < e.half && rampT(e, p.s) < .05) return 0; }
  return onDeck(nx, ny, r) ? 1 : -1;
}

const groundRoads = edges.filter(e => e.ground);
/** Random point in the middle of a ground street. */
export function roadPoint() {
  for (;;) {
    const e = groundRoads[(Math.random() * groundRoads.length) | 0], A = nodes[e.a], B = nodes[e.b];
    if (e.len - A.r - B.r < 40) continue;
    return edgePoint(e, A.r + 20 + Math.random() * (e.len - A.r - B.r - 40));
  }
}

/** Nearest node (deck nodes only on layer 1). */
export function nearestNode(x: number, y: number, layer = 0) {
  let best = 0, bd = 1e18;
  for (const n of nodes) {
    if (n.deck !== (layer === 1) || !n.edges.some(i => edges[i].drive)) continue;
    const d = (n.x - x) ** 2 + (n.y - y) ** 2; if (d < bd) { bd = d; best = n.id; }
  }
  return best;
}

/** Shortest driving route between two nodes (Dijkstra), as a list of node ids. */
export function route(from: number, to: number): number[] {
  const dist = new Float64Array(nodes.length).fill(Infinity), prev = new Int32Array(nodes.length).fill(-1), done = new Uint8Array(nodes.length);
  dist[from] = 0;
  for (;;) {
    let u = -1, best = Infinity;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
    if (u < 0 || u === to) break;
    done[u] = 1;
    for (const ei of nodes[u].edges) {
      const e = edges[ei]; if (!e.drive) continue; const v = e.a === u ? e.b : e.a;
      if (dist[u] + e.len < dist[v]) { dist[v] = dist[u] + e.len; prev[v] = u; }
    }
  }
  const path = [to]; while (path[0] !== from && prev[path[0]] >= 0) path.unshift(prev[path[0]]);
  return path;
}
