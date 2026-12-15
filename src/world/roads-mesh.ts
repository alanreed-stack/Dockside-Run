// Ground road meshes from the graph: sidewalks, asphalt, intersections, lane paint and crosswalks.
import * as T from 'three';
import { canvasTex, speckle, lin } from '../core/materials';
import { wettable } from '../core/look';
import { applyTexSet } from '../core/assets';
import { ChunkedGeo, Geo, P3, UP } from '../core/geo';
import { nodes, edges, edgePoint, GEdge, SIDEWALK, LANE } from './roadgraph';
import { terrainH } from './terrain';

const STEP = 20;
export const roadTextures = () => ({
  asphalt: canvasTex(256, 256, x => { x.fillStyle = '#45474a'; x.fillRect(0, 0, 256, 256); speckle(x, 256, 256, 5000, .14); }),
  roadBump: canvasTex(256, 256, x => { x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256); speckle(x, 256, 256, 7000, .6); }, false),
  paving: canvasTex(256, 256, x => { x.fillStyle = '#a5a29b'; x.fillRect(0, 0, 256, 256); speckle(x, 256, 256, 3000, .12); x.strokeStyle = 'rgba(60,55,50,.45)'; x.lineWidth = 2; for (let i = 0; i <= 256; i += 64) { x.strokeRect(i, -2, 0, 260); x.strokeRect(-2, i, 260, 0); } }),
});

/** Polygon offset pushes layered flat surfaces apart in depth so they don't flicker. */
export const layered = (m: T.Material, n: number) => { m.polygonOffset = true; m.polygonOffsetFactor = -n; m.polygonOffsetUnits = -n * 4; return m; };

/** Draped strip along an edge between two sideways offsets. h gives the surface height at a point. */
export function ribbon(g: Geo, e: GEdge, s0: number, s1: number, l0: number, l1: number, h: (x: number, y: number, s: number) => number, uvs = 0, dir: P3 = UP) {
  if (s1 - s0 < .5) return;
  const n = Math.max(1, Math.ceil((s1 - s0) / STEP));
  let pa: P3 | null = null, pb: P3 | null = null;
  for (let i = 0; i <= n; i++) {
    const s = s0 + (s1 - s0) * i / n, a = edgePoint(e, s, l0), b = edgePoint(e, s, l1);
    const qa: P3 = [a.x, h(a.x, a.y, s), a.y], qb: P3 = [b.x, h(b.x, b.y, s), b.y];
    if (pa) {
      const uv = (p: P3) => uvs ? [p[0] / uvs, p[2] / uvs] : [0, 0];
      g.quadF(dir, pa, pb, qb, qa, uv(pa), uv(pb), uv(qb), uv(qa));
    }
    pa = qa; pb = qb;
  }
}
/** Draped disc at a node. */
export function disc(g: Geo, x: number, y: number, r: number, h: (x: number, y: number) => number, uvs = 0) {
  const seg = 20, c: P3 = [x, h(x, y), y], uv = (p: P3) => uvs ? [p[0] / uvs, p[2] / uvs] : [0, 0];
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    const p: P3 = [x + Math.cos(a0) * r, 0, y + Math.sin(a0) * r], q: P3 = [x + Math.cos(a1) * r, 0, y + Math.sin(a1) * r];
    p[1] = h(p[0], p[2]); q[1] = h(q[0], q[2]); g.triF(UP, c, p, q, uv(c), uv(p), uv(q));
  }
}

export function buildRoads() {
  const tx = roadTextures();
  const side = new ChunkedGeo(), road = new ChunkedGeo(), trail = new ChunkedGeo(), yellow = new ChunkedGeo(), white = new ChunkedGeo();
  const H = (o: number) => (x: number, y: number) => terrainH(x, y) + o;
  for (const e of edges) {
    if (e.elevated) continue;
    const A = nodes[e.a], B = nodes[e.b], mid = edgePoint(e, e.len / 2);
    if (e.kind === 'trail') { ribbon(trail.at(mid.x, mid.y), e, 0, e.len, -e.half, e.half, H(.5), 64); continue; }
    ribbon(side.at(mid.x, mid.y), e, 0, e.len, -e.half - SIDEWALK, e.half + SIDEWALK, H(.25), 64);
    ribbon(road.at(mid.x, mid.y), e, 0, e.len, -e.half, e.half, H(.5), 160);
    // paint stops short of intersections
    const s0 = A.signal ? A.r + 6 : 0, s1 = e.len - (B.signal ? B.r + 6 : 0), y = yellow.at(mid.x, mid.y), w = white.at(mid.x, mid.y);
    if (e.kind === 'avenue') { ribbon(y, e, s0, s1, -2.2, -.8, H(.7)); ribbon(y, e, s0, s1, .8, 2.2, H(.7)); }
    else { ribbon(y, e, s0, s1, -2.4, -1, H(.7)); ribbon(y, e, s0, s1, 1, 2.4, H(.7)); }
    for (const sgn of [-1, 1]) ribbon(w, e, s0, s1, sgn * (e.half - 4.5), sgn * (e.half - 3), H(.7));
    if (e.kind === 'avenue') for (const sgn of [-1, 1]) for (let s = s0 + 10; s < s1 - 10; s += 36) ribbon(w, e, s, Math.min(s + 16, s1), sgn * (LANE + .7), sgn * (LANE - .7), H(.7));
    // crosswalk stripes at signalised ends
    for (const [n, from] of [[A, 0], [B, e.len]] as [typeof A, number][]) {
      if (!n.signal) continue; const dir = from === 0 ? 1 : -1, s = from + dir * (n.r - 2);
      for (let l = -e.half + 6; l < e.half - 6; l += 12) ribbon(w, e, Math.min(s, s + dir * 16), Math.max(s, s + dir * 16), l, l + 6, H(.7));
    }
  }
  for (const n of nodes) {
    if (n.deck || n.r === 0) continue;
    const walkOnly = n.edges.every(i => edges[i].kind === 'trail'); if (walkOnly) continue;
    disc(side.at(n.x, n.y), n.x, n.y, n.r + SIDEWALK, H(.25), 64); disc(road.at(n.x, n.y), n.x, n.y, n.r, H(.5), 160);
  }
  const asphalt = tx.asphalt; asphalt.repeat.set(1, 1);
  const sideM = new T.MeshStandardMaterial({ map: tx.paving, roughness: .9 }), roadM = new T.MeshStandardMaterial({ map: asphalt, roughness: .72, bumpMap: tx.roadBump, bumpScale: .8 });
  applyTexSet(sideM, 'paving', 64); if (applyTexSet(roadM, 'asphalt', 160)) { roadM.color.set('#8c8c8c'); roadM.envMapIntensity = .6; }
  side.add(layered(wettable(sideM, .6), 1), false);
  road.add(layered(wettable(roadM), 2), false);
  trail.add(layered(wettable(new T.MeshStandardMaterial({ map: tx.paving, color: lin('#d8cdb8'), roughness: .9 }), .5), 2), false);
  yellow.add(layered(wettable(new T.MeshStandardMaterial({ color: lin('#e8c255'), roughness: .6 }), .8), 3), false);
  white.add(layered(wettable(new T.MeshStandardMaterial({ color: lin('#e4e4de'), roughness: .6 }), .8), 3), false);
}
