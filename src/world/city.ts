// Builds the static city: ground, sidewalks, road paint, street lights, parks, props and the garage.
import * as T from 'three';
import { N, BLOCK, ROAD, SIZE, rnd, road } from '../config';
import { scene } from '../core/scene';
import { canvasTex, speckle, mat, unit, cyl, box, lin } from '../core/materials';
import { ground, many, Inst } from '../core/build';
import { buildings, parks, garage } from './layout';
import { buildBuildings, buildShopFronts } from './buildings';
import { buildTrafficLights } from './traffic-lights';

const bump = (size: number, paint: (x: CanvasRenderingContext2D) => void) => canvasTex(size, size, x => paint(x), false);

export function buildCity() {
  const roadBump = bump(256, x => { x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256); speckle(x, 256, 256, 7000, .6); });
  const paveBump = bump(256, x => { x.fillStyle = '#999'; x.fillRect(0, 0, 256, 256); speckle(x, 256, 256, 2000, .25); x.fillStyle = '#222'; for (let i = 0; i <= 256; i += 64) { x.fillRect(i - 2, 0, 4, 256); x.fillRect(0, i - 2, 256, 4); } });
  const asphalt = canvasTex(256, 256, x => { x.fillStyle = '#45474a'; x.fillRect(0, 0, 256, 256); speckle(x, 256, 256, 5000, .14); });
  const paving = canvasTex(256, 256, x => { x.fillStyle = '#a5a29b'; x.fillRect(0, 0, 256, 256); speckle(x, 256, 256, 3000, .12); x.strokeStyle = 'rgba(60,55,50,.45)'; x.lineWidth = 2; for (let i = 0; i <= 256; i += 64) { x.strokeRect(i, -2, 0, 260); x.strokeRect(-2, i, 260, 0); } });
  const grass = canvasTex(256, 256, x => { x.fillStyle = '#4d6b38'; x.fillRect(0, 0, 256, 256); speckle(x, 256, 256, 6000, .16); });
  const water = canvasTex(128, 128, x => { x.fillStyle = '#2c5468'; x.fillRect(0, 0, 128, 128); speckle(x, 128, 128, 700, .12); });
  ground(SIZE, SIZE, 0, 0, 0, asphalt, 160, .72, roadBump);
  ground(SIZE * 5, SIZE * 5, -SIZE * 2, -SIZE * 2, -6, water, 200, .15);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = i * BLOCK + ROAD, z = j * BLOCK + ROAD, s = BLOCK - ROAD;
    box(scene, s, 2.4, s, x + s / 2, .6, z + s / 2, '#8a867f'); ground(s - 4, s - 4, x + 2, z + 2, 1.9, paving, 64, .9, paveBump);
  }

  // road paint and street lights
  const yellow: Inst[] = [], white: Inst[] = [], poles: Inst[] = [], arms: Inst[] = [], lamps: Inst[] = [], trunks: Inst[] = [], leaves: Inst[] = [];
  for (let k = 0; k <= N; k++) for (let b = 0; b < N; b++) {
    const a = b * BLOCK + ROAD, len = BLOCK - ROAD, mid = a + len / 2;
    for (const s of [-1.8, 1.8]) { yellow.push([road(k) + s, .3, mid, 1.4, .2, len - 50]); yellow.push([mid, .3, road(k) + s, len - 50, .2, 1.4]); }
    for (const s of [-48, 48]) { white.push([road(k) + s, .3, mid, 1.6, .2, len - 4]); white.push([mid, .3, road(k) + s, len - 4, .2, 1.6]); }
    for (let s = -42; s <= 42; s += 14) for (const e of [a + 12, a + len - 12]) { white.push([road(k) + s, .35, e, 7, .2, 18]); white.push([e, .35, road(k) + s, 18, .2, 7]); }
    for (const f of [.3, .75]) {
      const p = a + len * f;
      for (const [x, z, dx, dz] of [[road(k) + 61, p, -1, 0], [p, road(k) + 61, 0, -1]]) {
        if (x > SIZE || z > SIZE) continue;
        poles.push([x, 33, z, 1.3, 62, 1.3]); arms.push([x + dx * 9, 63, z + dz * 9, dx ? 20 : 2, 2, dz ? 20 : 2]); lamps.push([x + dx * 19, 62, z + dz * 19, 7, 2.5, 7]);
      }
    }
  }

  // parks (seeded random: keep this order)
  const tree = (x: number, z: number, r: number) => {
    trunks.push([x, 12, z, 2.4, 22, 2.4]);
    for (let i = 0; i < 5; i++) leaves.push([x + (rnd() - .5) * r * 1.3, 24 + r * .5 + rnd() * r * .8, z + (rnd() - .5) * r * 1.3, r * (.55 + rnd() * .35), r * (.55 + rnd() * .3), r * (.55 + rnd() * .35), rnd() * 6]);
  };
  for (const p of parks) { ground(p.s + 40, p.s + 40, p.x - 20, p.y - 20, 2.2, grass, 90, 1); for (const t of p.trees) tree(t.x, t.y, t.r); }

  const { units, parapets } = buildBuildings();
  buildShopFronts();
  buildTrafficLights();

  const hyd: Inst[] = [], seats: Inst[] = [];
  for (let k = 0; k <= N; k++) for (let b = 0; b < N; b++) {
    const p = b * BLOCK + ROAD + 40 + rnd() * 150;
    if (road(k) + 64 < SIZE) { hyd.push([road(k) + 63, 6, p, 2.4, 8, 2.4]); seats.push([p + 30, 6, road(k) + 66, 18, 2, 6], [p + 30, 10, road(k) + 69, 18, 6, 1.5]); }
  }
  // soft shading where buildings meet the pavement
  {
    const ao = canvasTex(128, 128, x => { x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = 14; x.shadowOffsetX = 200; x.fillStyle = '#000'; x.fillRect(-186, 14, 100, 100); });
    const m = new T.MeshBasicMaterial({ map: ao, transparent: true, depthWrite: false });
    for (const b of buildings) { const o = new T.Mesh(new T.PlaneGeometry(b.w * 1.28, b.h * 1.28), m); o.rotation.x = -Math.PI / 2; o.position.set(b.x + b.w / 2, 2.1, b.y + b.h / 2); scene.add(o); }
  }
  many(cyl, mat('#c23a2c', .4, .3), hyd); many(unit, mat('#7a5436', .7), seats);
  many(unit, mat('#e8c255', .6), yellow, false); many(unit, mat('#e4e4de', .6), white, false);
  many(cyl, mat('#4a4f54', .4, .7), poles); many(unit, mat('#4a4f54', .4, .7), arms);
  many(unit, new T.MeshStandardMaterial({ color: lin('#fff1cc'), emissive: lin('#ffd890'), emissiveIntensity: 1 }), lamps, false);
  many(cyl, mat('#5a4030'), trunks);
  many(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: lin('#3f6a30'), roughness: 1, flatShading: true }), leaves);
  many(unit, mat('#a9adb0', .5, .4), units); many(unit, mat('#77726b'), parapets);

  // respray garage
  ground(garage.w, garage.h, garage.x, garage.y, 2.4, asphalt, 80, .5);
  for (const dx of [4, garage.w - 4]) box(scene, 6, 44, 6, garage.x + dx, 24, garage.y + 4, '#dfe8e4');
  box(scene, garage.w, 4, 30, garage.x + garage.w / 2, 62, garage.y + 16, '#1f6e48');
  {
    const t = canvasTex(256, 48, x => { x.fillStyle = '#1f6e48'; x.fillRect(0, 0, 256, 48); x.fillStyle = '#fff'; x.font = 'bold 34px system-ui'; x.textAlign = 'center'; x.fillText('RESPRAY', 128, 36); });
    box(scene, garage.w, 20, 4, garage.x + garage.w / 2, 50, garage.y + 4, new T.MeshBasicMaterial({ map: t }));
  }
}
