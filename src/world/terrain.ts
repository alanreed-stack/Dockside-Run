// Gentle rolling hills. Everything on the ground reads its height from terrainH.
import * as T from 'three';
import D from '../../data/districts.json';
import { scene } from '../core/scene';
import { canvasTex, speckle, lin } from '../core/materials';
import { districtAt, DIST } from './districts';
import { getTexSet } from '../core/assets';

export const WORLD_W = D.world.w, WORLD_H = D.world.h;

export function terrainH(x: number, y: number) {
  const h = 16 * Math.sin(x / 820 + 1.3) * Math.cos(y / 1050 + .4) + 9 * Math.sin((x + y) / 640) + 5 * Math.cos(x / 380 - y / 470);
  // the airport is flat
  const f = y > 6250 ? Math.max(0, 1 - (y - 6250) / 400) : 1;
  return h * f;
}

// cheap value noise for ground colour patches
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}

/** Ground mesh with district-tinted vertex colours, extending past the playable edge. */
export function buildTerrain() {
  const M = 1400, step = 40, w = WORLD_W + M * 2, h = WORLD_H + M * 2;
  const g = new T.PlaneGeometry(w, h, Math.round(w / step), Math.round(h / step));
  g.rotateX(-Math.PI / 2); g.translate(WORLD_W / 2, 0, WORLD_H / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new T.Color(), clay = lin('#a4512c'), wild = lin('#46602f');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getZ(i); p.setY(i, terrainH(x, y));
    const inside = x > 0 && y > 0 && x < WORLD_W && y < WORLD_H;
    c.copy(inside ? lin(DIST[districtAt(x, y)].ground) : wild);
    const n = noise(x / 260, y / 260);
    if (inside && DIST[districtAt(x, y)].clay && n > .68) c.lerp(clay, Math.min(1, (n - .68) * 6));
    c.multiplyScalar(.85 + noise(x / 60 + 9, y / 60) * .3);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
  const tex = canvasTex(256, 256, x => { x.fillStyle = '#c8c8c8'; x.fillRect(0, 0, 256, 256); speckle(x, 256, 256, 6000, .18); });
  tex.repeat.set(w / 90, h / 90);
  // a downloaded grass photo (made mostly grey so the district colours still tint it) replaces the drawn speckle
  const grass = getTexSet('grass'), map = grass?.map ? grass.map.clone() : tex;
  if (grass) { map.repeat.set(w / grass.size, h / grass.size); map.needsUpdate = true; }
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ map, vertexColors: true, roughness: 1, envMapIntensity: .5 }));
  m.receiveShadow = true; scene.add(m);
}
