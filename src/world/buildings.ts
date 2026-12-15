// Building meshes: window facades per district, rooftops, pitched roofs, shop fronts and awnings.
// All buildings of one facade style in one map chunk are merged into a single mesh.
import * as T from 'three';
import { rnd } from '../config';
import { canvasTex, speckle, mat, unit, cyl } from '../core/materials';
import { addGlow } from '../core/look';
import { many, Inst } from '../core/build';
import { ChunkedGeo, Geo, P3, UP } from '../core/geo';
import { lots, Lot } from './lots';
import { applyFacade } from '../core/assets';
import { facadeMaterial, PROC_STYLES } from './facade-shader';
import { kitFor, placeKit, finishKits } from './kit-buildings';
import { addSign, finishSigns, BRANDS } from './signs';
import { chunkVersion } from './prop-models';
import { roofBoard, finishBillboards } from './billboards';

function facade(wall: string, glass: string[], cols: number, rows: number, frame: number, mural = false) {
  const lit: number[][] = [];
  const map = canvasTex(256, 256, x => {
    x.fillStyle = wall; x.fillRect(0, 0, 256, 256); speckle(x, 256, 256, 2500, .1);
    if (mural) for (let i = 0; i < 9; i++) { // painted wall art: bold shapes
      x.fillStyle = ['#f2b134', '#e3553a', '#2fa39b', '#7b4fc9', '#f0e6d2', '#3a7bd5'][i % 6]; x.beginPath();
      x.arc(Math.random() * 256, 120 + Math.random() * 136, 18 + Math.random() * 40, 0, 7); x.fill();
    }
    const cw = 256 / cols, rh = 256 / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      if (mural && j >= rows / 2) continue;
      const wx = i * cw + frame, wy = j * rh + frame, ww = cw - frame * 2, wh = rh - frame * 1.6;
      const g = x.createLinearGradient(wx, wy, wx + ww, wy + wh); g.addColorStop(0, glass[0]); g.addColorStop(1, glass[1]); x.fillStyle = g; x.fillRect(wx, wy, ww, wh);
      x.fillStyle = 'rgba(210,215,220,.55)'; x.fillRect(wx + ww / 2 - 1, wy, 2, wh); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(wx - 2, wy + wh, ww + 4, 4);
      if (Math.random() < .13) lit.push([wx, wy, ww, wh]);
    }
  });
  const emissiveMap = canvasTex(256, 256, x => { x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#ffc978'; for (const r of lit) x.fillRect(r[0], r[1], r[2], r[3]); });
  const gloss = canvasTex(256, 256, x => {
    x.fillStyle = '#ddd'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#222'; const cw = 256 / cols, rh = 256 / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if (!mural || j < rows / 2) x.fillRect(i * cw + frame, j * rh + frame, cw - frame * 2, rh - frame * 1.6);
  }, false);
  return addGlow(new T.MeshStandardMaterial({ map, emissiveMap, emissive: 0xffffff, emissiveIntensity: .55, roughnessMap: gloss, roughness: 1, metalness: .25, envMapIntensity: 1.2 }), .06, 1.6);
}

/** Facade styles by index. 0-5 are the original city's; the rest are new for the districts. */
function makeStyles() {
  return [
    facade('#8d4f3d', ['#2b3a48', '#7f98ad'], 4, 4, 14), facade('#c9bfa9', ['#27333d', '#738a99'], 4, 4, 12), facade('#3d4b57', ['#35566e', '#a8c4d8'], 6, 4, 3),
    facade('#9a9a98', ['#1f2c36', '#6d8496'], 3, 4, 10), facade('#b78b62', ['#2a3540', '#8095a6'], 4, 4, 16), facade('#24303a', ['#2e4a5c', '#b5cbd8'], 8, 4, 2),
    facade('#5c7f99', ['#3d6f93', '#c3dcec'], 10, 6, 1.5), // 6 glass curtain wall
    facade('#7e4334', ['#30363a', '#87929a'], 3, 2, 18), // 7 brick warehouse
    facade('#844a38', ['#30363a', '#87929a'], 3, 2, 18, true), // 8 warehouse with a mural
    facade('#e2b23f', ['#2c3a44', '#9fb4c2'], 3, 4, 14), facade('#3fa59a', ['#2c3a44', '#9fb4c2'], 3, 4, 14), facade('#d9675a', ['#2c3a44', '#9fb4c2'], 3, 4, 14), // 9-11 bright shops
    facade('#e9e2d0', ['#28323a', '#7d8f9c'], 5, 3, 22), facade('#d8d3c8', ['#28323a', '#7d8f9c'], 4, 3, 20), // 12-13 big houses
  ];
}

const corner = (l: Lot, u: number, v: number, h: number): P3 => [l.cx + l.box.c * l.w / 2 * u - l.box.s * l.d / 2 * v, h, l.cy + l.box.s * l.w / 2 * u + l.box.c * l.d / 2 * v];

function walls(g: Geo, l: Lot, top: number) {
  const uo = Math.floor(rnd() * 400), sides: [number, number, number, number, number][] = [[1, -1, 1, 1, l.d], [1, 1, -1, 1, l.w], [-1, 1, -1, -1, l.d], [-1, -1, 1, -1, l.w]];
  for (const [u0, v0, u1, v1, len] of sides) {
    const ur = Math.max(1, Math.round(len / 110)), vr = (top - l.base) / 100;
    const a = corner(l, u0, v0, l.base), b = corner(l, u1, v1, l.base), out: P3 = [(a[0] + b[0]) / 2 - l.cx, 0, (a[2] + b[2]) / 2 - l.cy];
    g.wallF(out, a, b, corner(l, u1, v1, top), corner(l, u0, v0, top), [uo, 0], [uo + ur, 0], [uo + ur, vr], [uo, vr]);
  }
}

function gable(shingles: ChunkedGeo, l: Lot, top: number) {
  const ridge = top + Math.min(l.w, l.d) * .35, g = shingles.at(l.cx, l.cy);
  const a = corner(l, -1, -1, top), b = corner(l, 1, -1, top), c = corner(l, 1, 1, top), d = corner(l, -1, 1, top);
  const r0 = corner(l, -1, 0, ridge), r1 = corner(l, 1, 0, ridge);
  const o = (p: P3): P3 => [p[0] - l.cx, 0, p[2] - l.cy];
  g.quadF(o(corner(l, 0, -1, 0)), a, b, r1, r0); g.quadF(o(corner(l, 0, 1, 0)), c, d, r0, r1); g.triF(o(r1), b, c, r1); g.triF(o(r0), d, a, r0);
}

export function buildBuildings() {
  const styles = makeStyles();
  styles.forEach((m, i) => { if (PROC_STYLES[i]) styles[i] = facadeMaterial(PROC_STYLES[i]); else applyFacade(m, 'facade' + i); }); // towers are procedural; photo facades replace the drawn ones where listed
  const facades = styles.map(() => new ChunkedGeo()), roofs = new ChunkedGeo(), shingles = new ChunkedGeo(), shops = new ChunkedGeo();
  // lots built from the Kenney kits: the box version is only drawn far from the camera
  const farFacades = styles.map(() => new ChunkedGeo()), farRoofs = new ChunkedGeo(), farShingles = new ChunkedGeo();
  const units: Inst[] = [], parapets: Inst[] = [], awnings: Inst[][] = [[], [], []], tanks: Inst[] = [], legs: Inst[] = [], masts: Inst[] = [], beacons: Inst[] = [], ledges: Inst[] = [];
  let li = 0;
  for (const l of lots) {
    const top = l.base + l.h, ry = -l.rot, kit = kitFor(l); li++;
    if (kit) {
      const f = placeKit(l, kit), kh = l.base + f.height;
      walls(farFacades[l.style].at(l.cx, l.cy), l, kh);
      if (l.pitched) gable(farShingles, l, kh); else farRoofs.at(l.cx, l.cy).quadF(UP, corner(l, -1, 1, kh), corner(l, 1, 1, kh), corner(l, 1, -1, kh), corner(l, -1, -1, kh));
      if ((kit === 'commercial' || kit === 'tower') && l.shops) addSign(f.x, f.base + f.floor, f.z, f.nx, f.nz, f.w * .62, f.base);
      roofBoard(l, li, kh, f.nx, f.nz, l.d / 2);
      continue;
    }
    // tall towers step back once or twice on the way up, with a ledge at each step
    const tiers: [Lot, number][] = [];
    if (!l.pitched && l.h > 140) {
      const t1 = l.base + l.h * (.5 + rnd() * .2), k1 = .74 + rnd() * .1, l2 = { ...l, w: l.w * k1, d: l.d * k1, base: t1 };
      tiers.push([l, t1]);
      if (l.h > 260) { const t2 = t1 + (top - t1) * (.55 + rnd() * .2), k2 = .72 + rnd() * .1; tiers.push([l2, t2], [{ ...l2, w: l2.w * k2, d: l2.d * k2, base: t2 }, top]); }
      else tiers.push([l2, top]);
    } else tiers.push([l, top]);
    for (const [t, y] of tiers) walls(facades[l.style].at(l.cx, l.cy), t, y);
    const [roofLot] = tiers[tiers.length - 1];
    roofBoard(l, li, top, l.side * l.box.s, -l.side * l.box.c, l.d / 2);
    if (l.pitched) gable(shingles, l, top); // gable roof along the long side
    else {
      const ox = (u: number, v: number) => [l.cx + l.box.c * u - l.box.s * v, l.cy + l.box.s * u + l.box.c * v];
      for (const [t, y] of tiers) {
        roofs.at(l.cx, l.cy).quadF(UP, corner(t, -1, 1, y), corner(t, 1, 1, y), corner(t, 1, -1, y), corner(t, -1, -1, y));
        for (const s of [-1, 1]) {
          let p = ox(0, s * (t.d / 2 - 1)); parapets.push([p[0], y + 3, p[1], t.w, 6, 3, ry]);
          p = ox(s * (t.w / 2 - 1), 0); parapets.push([p[0], y + 3, p[1], 3, 6, t.d, ry]);
        }
        ledges.push([l.cx, y - 1, l.cy, t.w + 3, 2.5, t.d + 3, ry]); // cornice lip
      }
      // a ledge every couple of storeys on mid-rise buildings
      if (l.h > 50 && l.h <= 140) for (let y = l.base + 40 + rnd() * 6; y < top - 20; y += 80) ledges.push([l.cx, y, l.cy, l.w + 2, 1.6, l.d + 2, ry]);
      const rw = roofLot.w, rd = roofLot.d;
      if (l.h > 60) { let p = ox(-rw * .2, -rd * .18); units.push([p[0], top + 5.5, p[1], Math.min(22, rw * .3), 11, Math.min(16, rd * .25), ry]); p = ox(rw * .22, rd * .2); units.push([p[0], top + 3.5, p[1], 12, 7, 12, ry]); }
      else if (l.h > 30 && rnd() < .45) { // the classic wooden water tank on a steel stand
        const p = ox((rnd() - .5) * rw * .4, (rnd() - .5) * rd * .4);
        tanks.push([p[0], top + 15, p[1], 6, 12, 6, 0]); legs.push([p[0], top + 4.5, p[1], 9, 9, 9, ry]);
      }
      if (l.h > 240) { // antenna mast with a red warning light
        const p = ox(rw * .1, -rd * .1); masts.push([p[0], top + 45, p[1], 1.2, 90, 1.2, 0]); beacons.push([p[0], top + 91, p[1], 2, 2, 2, 0]);
      }
    }
    if (l.shops) {
      const g = shops.at(l.cx, l.cy);
      for (const [u0, v0, u1, v1, len, nu, nv] of [[1, -1, 1, 1, l.d, 1, 0], [1, 1, -1, 1, l.w, 0, 1], [-1, 1, -1, -1, l.d, -1, 0], [-1, -1, 1, -1, l.w, 0, -1]] as number[][]) {
        const off = (p: P3, h: number): P3 => [p[0] + (l.box.c * nu - l.box.s * nv) * .8, h, p[2] + (l.box.s * nu + l.box.c * nv) * .8];
        const a = corner(l, u0, v0, 0), b = corner(l, u1, v1, 0), uo = rnd(), y0 = l.base + 2, y1 = Math.min(top - 2, l.base + 24);
        g.wallF([nu * l.box.c - nv * l.box.s, 0, nu * l.box.s + nv * l.box.c], off(a, y0), off(b, y0), off(b, y1), off(a, y1), [uo, 0], [uo + len / 200, 0], [uo + len / 200, 1], [uo, 1]);
        if (rnd() < .6) {
          const mx = (a[0] + b[0]) / 2 + (l.box.c * nu - l.box.s * nv) * 5, mz = (a[2] + b[2]) / 2 + (l.box.s * nu + l.box.c * nv) * 5;
          awnings[(rnd() * 3) | 0].push([mx, l.base + 23, mz, nu ? 10 : len * .55, 2, nu ? len * .55 : 10, ry]);
        }
      }
    }
  }
  styles.forEach((m, i) => facades[i].add(m));
  const far = (list: T.Mesh[]) => list.forEach(o => { const c = o.geometry.boundingSphere!.center; chunkVersion(o, c.x, c.z, false); });
  styles.forEach((m, i) => far(farFacades[i].add(m))); far(farRoofs.add(mat('#57544f'))); far(farShingles.add(mat('#5a3f36', .9)));
  finishKits(); finishSigns(); finishBillboards();
  roofs.add(mat('#57544f')); shingles.add(mat('#5a3f36', .9));
  const fronts = canvasTex(512, 64, x => {
    x.fillStyle = '#2b2724'; x.fillRect(0, 0, 512, 64);
    for (let i = 0; i < 4; i++) {
      const o = i * 128; const g = x.createLinearGradient(0, 18, 0, 62); g.addColorStop(0, '#ffe3ae'); g.addColorStop(1, '#7a5530');
      x.fillStyle = g; x.fillRect(o + 8, 18, 78, 44); x.fillStyle = '#151210'; x.fillRect(o + 46, 18, 3, 44); x.fillStyle = '#3a5563'; x.fillRect(o + 94, 20, 26, 44);
      x.fillStyle = ['#e8d9b0', '#9fd4c4', '#f0b27a', '#c9d6ff'][i]; x.font = 'bold 11px system-ui'; x.textAlign = 'center'; x.fillText(BRANDS[[1, 3, 9, 13][i]][0], o + 64, 13);
    }
  });
  shops.add(addGlow(new T.MeshStandardMaterial({ map: fronts, emissiveMap: fronts, emissive: 0xffffff, emissiveIntensity: .45, roughness: .3, metalness: .2 }), .3, 1.3), false);
  ['#9e3b32', '#2f6b62', '#c48a2c'].forEach((c, i) => many(unit, mat(c, .7), awnings[i]));
  many(unit, mat('#a9adb0', .5, .4), units); many(unit, mat('#77726b'), parapets); many(unit, mat('#8c8780', .7), ledges);
  many(cyl, mat('#6e5a45', .9), tanks); many(unit, mat('#3b3d40', .6, .6), legs, false); many(cyl, mat('#9a9fa4', .4, .8), masts);
  many(unit, addGlow(new T.MeshStandardMaterial({ color: '#400', emissive: '#ff2a1a', emissiveIntensity: 1 }), .8, 5), beacons, false);
}
