// Traffic light timing and meshes at every signalised intersection.
import * as T from 'three';
import { S } from '../state';
import { manyChunked, Inst } from '../core/build';
import { cyl, unit, mat, glowM } from '../core/materials';
import { nodes, GNode } from './roadgraph';
import { terrainH } from './terrain';

// 16 s cycle: east-west green, amber, then north-south green, amber
export function lamp(eastWest: boolean) { const t = (S.clock + (eastWest ? 0 : 8)) % 16; return t < 6.5 ? 'g' : t < 8 ? 'y' : 'r'; }

/** Should a car heading (dx,dy) toward signalised node n stop, given its distance to the node? */
export function mustStop(n: GNode, dx: number, dy: number, dist: number) {
  if (!n.signal) return false;
  const ew = Math.abs(dx) > Math.abs(dy);
  if (lamp(ew) === 'g') return false;
  return dist > n.r + 6 && dist < n.r + 40;
}

const lensCols = ['#ff3b2a', '#ffb020', '#3dff8a'];
let lensM: T.MeshBasicMaterial[][] = [];

export function buildTrafficLights() {
  const lensEW: Inst[][] = [[], [], []], lensNS: Inst[][] = [[], [], []], posts: Inst[] = [], heads: Inst[] = [];
  for (const n of nodes) {
    if (!n.signal) continue;
    for (const [sx, sz] of [[-1, -1], [1, 1]]) {
      const x = n.x + sx * (n.r + 8), z = n.y + sz * (n.r + 8), g = terrainH(x, z);
      posts.push([x, g + 20, z, 1.1, 38, 1.1]); heads.push([x, g + 42, z, 4.5, 12, 4.5]);
      for (const e of [-2.5, 2.5]) for (let k = 0; k < 3; k++) { lensEW[k].push([x + e, g + 45.6 - k * 3.6, z, 1.3, 1.3, 1.3]); lensNS[k].push([x, g + 45.6 - k * 3.6, z + e, 1.3, 1.3, 1.3]); }
    }
  }
  manyChunked(cyl, mat('#33383c', .4, .7), posts); manyChunked(unit, mat('#1d2023', .5, .3), heads);
  const lensG = new T.SphereGeometry(1, 8, 6);
  lensM = [lensEW, lensNS].map(set => set.map(list => { const m = glowM('#000'); manyChunked(lensG, m, list, false); return m; }));
}

export function paintLights() {
  for (let a = 0; a < 2; a++) {
    const on = { r: 0, y: 1, g: 2 }[lamp(a === 0)];
    for (let k = 0; k < 3; k++) lensM[a][k].color.set(k === on ? lensCols[k] : '#14100f');
  }
}
