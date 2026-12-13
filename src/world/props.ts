// Street furniture and trees: lamps, hydrants, benches, and the many trees Atlanta is known for.
import * as T from 'three';
import { rnd } from '../config';
import { mat, unit, cyl, lin } from '../core/materials';
import { manyChunked, Inst } from '../core/build';
import { nodes, edges, edgePoint, project, edgesNear, SIDEWALK } from './roadgraph';
import { terrainH } from './terrain';
import { trees } from './lots';
import { addGlow } from '../core/look';

/** Ground positions under each street lamp, for the night light pools. */
export const lampSpots: [number, number][] = [];

export function buildProps() {
  const poles: Inst[] = [], arms: Inst[] = [], lamps: Inst[] = [], hyd: Inst[] = [], seats: Inst[] = [], trunks: Inst[] = [], leaves: Inst[] = [];
  const clearOfOthers = (self: number, x: number, y: number) => !edgesNear(x, y).some(i => i !== self && edges[i].drive && !edges[i].elevated && (() => { const p = project(edges[i], x, y); return p.s > -30 && p.s < edges[i].len + 30 && Math.abs(p.lat) < edges[i].half + 4; })());
  for (const e of edges) {
    if (!e.ground) continue;
    const A = nodes[e.a], B = nodes[e.b], rot = Math.atan2(e.dy, e.dx);
    let flip = 1;
    for (let s = A.r + 50; s < e.len - B.r - 30; s += 150) {
      flip = -flip; const lat = flip * (e.half + 5), p = edgePoint(e, s, lat); if (!clearOfOthers(e.id, p.x, p.y)) continue;
      const g = terrainH(p.x, p.y), inX = e.dy * flip, inY = -e.dx * flip; // arm reaches over the road
      poles.push([p.x, g + 31, p.y, 1.3, 62, 1.3]);
      arms.push([p.x + inX * 9, g + 61, p.y + inY * 9, 20, 2, 2, -Math.atan2(inY, inX)]);
      lamps.push([p.x + inX * 19, g + 60, p.y + inY * 19, 7, 2.5, 7]);
    }
    for (let s = A.r + 40 + rnd() * 150; s < e.len - B.r - 20; s += 180 + rnd() * 120) {
      const side = rnd() < .5 ? -1 : 1, p = edgePoint(e, s, side * (e.half + 3)); if (!clearOfOthers(e.id, p.x, p.y)) continue;
      const g = terrainH(p.x, p.y); hyd.push([p.x, g + 4, p.y, 2.4, 8, 2.4]);
      if (rnd() < .5) { const q = edgePoint(e, s + 30, side * (e.half + SIDEWALK - 4)), gq = terrainH(q.x, q.y); seats.push([q.x, gq + 4, q.y, 18, 2, 6, -rot], [edgePoint(e, s + 30, side * (e.half + SIDEWALK - 1)).x, gq + 8, edgePoint(e, s + 30, side * (e.half + SIDEWALK - 1)).y, 18, 6, 1.5, -rot]); }
    }
  }
  for (const [x, y, r] of trees) {
    const g = terrainH(x, y); trunks.push([x, g + 11, y, 2.4, 22, 2.4]);
    for (let i = 0; i < 4; i++) leaves.push([x + (rnd() - .5) * r * 1.3, g + 22 + r * .5 + rnd() * r * .8, y + (rnd() - .5) * r * 1.3, r * (.55 + rnd() * .35), r * (.55 + rnd() * .3), r * (.55 + rnd() * .35), rnd() * 6]);
  }
  const metal = mat('#4a4f54', .4, .7);
  manyChunked(cyl, metal, poles); manyChunked(unit, metal, arms);
  manyChunked(unit, addGlow(new T.MeshStandardMaterial({ color: lin('#fff1cc'), emissive: lin('#ffd890'), emissiveIntensity: 1 }), .1, 4), lamps, false);
  lampSpots.length = 0; for (const l of lamps) lampSpots.push([l[0], l[2]]);
  manyChunked(cyl, mat('#c23a2c', .4, .3), hyd); manyChunked(unit, mat('#7a5436', .7), seats);
  manyChunked(cyl, mat('#5a4030'), trunks);
  manyChunked(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: lin('#3f6a30'), roughness: 1, flatShading: true }), leaves);
}
