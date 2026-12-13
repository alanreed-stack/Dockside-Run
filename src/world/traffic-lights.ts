// Traffic light timing, stop checks for traffic, and the light meshes.
import * as T from 'three';
import { N, ROAD, SIZE, road } from '../config';
import { S, Car } from '../state';
import { many, Inst } from '../core/build';
import { cyl, unit, mat, glowM } from '../core/materials';

// 16 s cycle: east-west green, amber, then north-south green, amber
export function lamp(eastWest: boolean) { const t = (S.clock + (eastWest ? 0 : 8)) % 16; return t < 6.5 ? 'g' : t < 8 ? 'y' : 'r'; }

export function mustStop(c: Car, step: number) {
  const ew = Math.abs(Math.cos(c.a)) > .5, dir = Math.sign(ew ? Math.cos(c.a) : Math.sin(c.a)), t = ew ? c.x : c.y;
  if (lamp(ew) === 'g') return false;
  for (let k = 0; k <= N; k++) { const d = (road(k) - dir * (ROAD / 2 + 32) - t) * dir; if (d >= -1 && d <= step + 3) return true; }
  return false;
}

const lensCols = ['#ff3b2a', '#ffb020', '#3dff8a'];
let lensM: T.MeshBasicMaterial[][] = [];

/** Posts, heads and lenses at every corner. */
export function buildTrafficLights() {
  const lensEW: Inst[][] = [[], [], []], lensNS: Inst[][] = [[], [], []], posts: Inst[] = [], heads: Inst[] = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (const [sx, sz] of [[-1, -1], [1, 1]]) {
    const x = road(i) + sx * 61, z = road(j) + sz * 61;
    if (x < 0 || z < 0 || x > SIZE || z > SIZE) continue; posts.push([x, 20, z, 1.1, 38, 1.1]); heads.push([x, 42, z, 4.5, 12, 4.5]);
    for (const e of [-2.5, 2.5]) for (let n = 0; n < 3; n++) { lensEW[n].push([x + e, 45.6 - n * 3.6, z, 1.3, 1.3, 1.3]); lensNS[n].push([x, 45.6 - n * 3.6, z + e, 1.3, 1.3, 1.3]); }
  }
  many(cyl, mat('#33383c', .4, .7), posts); many(unit, mat('#1d2023', .5, .3), heads);
  const lensG = new T.SphereGeometry(1, 8, 6);
  lensM = [lensEW, lensNS].map(set => set.map(list => { const m = glowM('#000'); many(lensG, m, list, false); return m; }));
}

export function paintLights() {
  for (let a = 0; a < 2; a++) {
    const on = { r: 0, y: 1, g: 2 }[lamp(a === 0)];
    for (let n = 0; n < 3; n++) lensM[a][n].color.set(n === on ? lensCols[n] : '#14100f');
  }
}
