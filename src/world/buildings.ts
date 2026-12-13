// Building towers with window facades, rooftop clutter, and street-level shop fronts.
import * as T from 'three';
import { rnd } from '../config';
import { scene } from '../core/scene';
import { canvasTex, speckle, mat, unit } from '../core/materials';
import { many, Inst } from '../core/build';
import { buildings, roofs } from './layout';

function facade(wall: string, glass: string[], cols: number, rows: number, frame: number) {
  const lit: number[][] = [];
  const map = canvasTex(256, 256, x => {
    x.fillStyle = wall; x.fillRect(0, 0, 256, 256); speckle(x, 256, 256, 2500, .1);
    const cw = 256 / cols, rh = 256 / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const wx = i * cw + frame, wy = j * rh + frame, ww = cw - frame * 2, wh = rh - frame * 1.6;
      const g = x.createLinearGradient(wx, wy, wx + ww, wy + wh); g.addColorStop(0, glass[0]); g.addColorStop(1, glass[1]); x.fillStyle = g; x.fillRect(wx, wy, ww, wh);
      x.fillStyle = 'rgba(210,215,220,.55)'; x.fillRect(wx + ww / 2 - 1, wy, 2, wh); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(wx - 2, wy + wh, ww + 4, 4);
      if (Math.random() < .13) lit.push([wx, wy, ww, wh]);
    }
  });
  const emissiveMap = canvasTex(256, 256, x => { x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#ffc978'; for (const r of lit) x.fillRect(r[0], r[1], r[2], r[3]); });
  const gloss = canvasTex(256, 256, x => {
    x.fillStyle = '#ddd'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#222'; const cw = 256 / cols, rh = 256 / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) x.fillRect(i * cw + frame, j * rh + frame, cw - frame * 2, rh - frame * 1.6);
  }, false);
  return new T.MeshStandardMaterial({ map, emissiveMap, emissive: 0xffffff, emissiveIntensity: .55, roughnessMap: gloss, roughness: 1, metalness: .25, envMapIntensity: 1.2 });
}

export function buildBuildings() {
  const styles = [facade('#8d4f3d', ['#2b3a48', '#7f98ad'], 4, 4, 14), facade('#c9bfa9', ['#27333d', '#738a99'], 4, 4, 12), facade('#3d4b57', ['#35566e', '#a8c4d8'], 6, 4, 3),
    facade('#9a9a98', ['#1f2c36', '#6d8496'], 3, 4, 10), facade('#b78b62', ['#2a3540', '#8095a6'], 4, 4, 16), facade('#24303a', ['#2e4a5c', '#b5cbd8'], 8, 4, 2)];
  const roofM = mat('#57544f'), units: Inst[] = [], parapets: Inst[] = [];
  for (const b of buildings) {
    const h = 70 + Math.floor(b.lit * b.lit * 7) * 40, i = roofs.indexOf(b.c);
    const geo = new T.BoxGeometry(b.w, h, b.h), uv = geo.attributes.uv, n = geo.attributes.normal;
    for (let v = 0; v < uv.count; v++) { const wide = Math.abs(n.getX(v)) > .5 ? b.h : b.w; uv.setXY(v, uv.getX(v) * Math.max(1, Math.round(wide / 110)), uv.getY(v) * h / 100); }
    const o = new T.Mesh(geo, [styles[i], styles[i], roofM, roofM, styles[i], styles[i]]), cx = b.x + b.w / 2, cz = b.y + b.h / 2;
    o.position.set(cx, h / 2 + 1.8, cz); o.castShadow = o.receiveShadow = true; scene.add(o);
    for (const s of [-1, 1]) { parapets.push([cx, h + 4, cz + s * (b.h / 2 - 1), b.w, 6, 3]); parapets.push([cx + s * (b.w / 2 - 1), h + 4, cz, 3, 6, b.h]); }
    units.push([cx - b.w * .2, h + 7, cz - b.h * .18, 22, 11, 16], [cx + b.w * .22, h + 5, cz + b.h * .2, 12, 7, 12]);
    parapets.push([cx, 16, cz, b.w + 3, 3, b.h + 3]);
  }
  return { units, parapets };
}

/** Ground-floor shop signs on every side, plus awnings. Uses the seeded random, so call in order. */
export function buildShopFronts() {
  const fronts = canvasTex(512, 64, x => {
    x.fillStyle = '#2b2724'; x.fillRect(0, 0, 512, 64);
    for (let i = 0; i < 4; i++) {
      const o = i * 128; const g = x.createLinearGradient(0, 18, 0, 62); g.addColorStop(0, '#ffe3ae'); g.addColorStop(1, '#7a5530');
      x.fillStyle = g; x.fillRect(o + 8, 18, 78, 44); x.fillStyle = '#151210'; x.fillRect(o + 46, 18, 3, 44); x.fillStyle = '#3a5563'; x.fillRect(o + 94, 20, 26, 44);
      x.fillStyle = ['#e8d9b0', '#9fd4c4', '#f0b27a', '#c9d6ff'][i]; x.font = 'bold 13px system-ui'; x.textAlign = 'center'; x.fillText(['CAFE', 'MARKET', 'TACKLE', 'DINER'][i], o + 64, 13);
    }
  });
  const awnings: Inst[][] = [[], [], []];
  for (const b of buildings) {
    for (const [len, px, pz, ry] of [[b.w, b.x + b.w / 2, b.y + b.h + .8, 0], [b.w, b.x + b.w / 2, b.y - .8, Math.PI], [b.h, b.x + b.w + .8, b.y + b.h / 2, Math.PI / 2], [b.h, b.x - .8, b.y + b.h / 2, -Math.PI / 2]]) {
      const t = fronts.clone(); t.needsUpdate = true; t.repeat.set(len / 200, 1); t.offset.x = rnd();
      const o = new T.Mesh(new T.PlaneGeometry(len, 22), new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .45, roughness: .3, metalness: .2 }));
      o.position.set(px, 13, pz); o.rotation.y = ry; scene.add(o);
      const nx = Math.sin(ry), nz = Math.cos(ry); if (rnd() < .6) awnings[(rnd() * 3) | 0].push([px + nx * 5, 22, pz + nz * 5, len * .55, 2, 10, ry]);
    }
  }
  ['#9e3b32', '#2f6b62', '#c48a2c'].forEach((c, i) => many(unit, mat(c, .7), awnings[i]));
}
