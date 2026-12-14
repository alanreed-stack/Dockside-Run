// One-off places: Midtown park and lake, the domed stadium, convention halls, Buckhead mall,
// the rail yard, the respray garage, the airport edge, and plazas and red-clay lots.
import * as T from 'three';
import { scene } from '../core/scene';
import { canvasTex, speckle, mat, box, lin } from '../core/materials';
import { wettable } from '../core/look';
import { ChunkedGeo, Geo, P3, UP } from '../core/geo';
import { terrainH } from './terrain';
import { zone } from './districts';
import { decals } from './lots';
import { addSolid, addEllipse, makeBox } from './collision';
import { layered } from './roads-mesh';

/** Draped rectangle on the terrain. */
export function patch(g: Geo, cx: number, cy: number, w: number, d: number, rot: number, off: number, uvs = 0) {
  const nu = Math.max(1, Math.ceil(w / 30)), nv = Math.max(1, Math.ceil(d / 30)), c = Math.cos(rot), s = Math.sin(rot);
  const P = (i: number, j: number): P3 => { const u = (i / nu - .5) * w, v = (j / nv - .5) * d, x = cx + c * u - s * v, y = cy + s * u + c * v; return [x, terrainH(x, y) + off, y]; };
  const uv = (p: P3) => uvs ? [p[0] / uvs, p[2] / uvs] : [0, 0];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = P(i, j), b = P(i + 1, j), cc = P(i + 1, j + 1), dd = P(i, j + 1); g.quadF(UP, a, b, cc, dd, uv(a), uv(b), uv(cc), uv(dd)); }
}
/** Draped ellipse. */
function ellipse(g: Geo, cx: number, cy: number, rx: number, ry: number, off: number) {
  const seg = 40, rings = 6;
  const P = (r: number, a: number): P3 => { const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r; return [x, terrainH(x, y) + off, y]; };
  for (let k = 0; k < rings; k++) for (let i = 0; i < seg; i++) {
    const r0 = k / rings, r1 = (k + 1) / rings, a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    g.quadF(UP, P(r0, a0), P(r1, a0), P(r1, a1), P(r0, a1));
  }
}
/** Solid building box sitting on the terrain. */
function block(x: number, y: number, w: number, d: number, h: number, color: string, rot = 0) {
  const g = Math.min(terrainH(x - w / 2, y - d / 2), terrainH(x + w / 2, y + d / 2), terrainH(x - w / 2, y + d / 2), terrainH(x + w / 2, y - d / 2)) - 1;
  const o = box(scene, w, h, d, x, g + h / 2, y, color); o.rotation.y = -rot; addSolid(makeBox(x, y, w, d, rot)); return { o, g };
}

export function buildLandmarks() {
  const grass = new ChunkedGeo(), paved = new ChunkedGeo(), clay = new ChunkedGeo(), water = new Geo(), dark = new ChunkedGeo(), stripes = new ChunkedGeo();
  const paveTex = canvasTex(128, 128, x => { x.fillStyle = '#b3aea4'; x.fillRect(0, 0, 128, 128); speckle(x, 128, 128, 1500, .12); x.strokeStyle = 'rgba(80,70,60,.35)'; for (let i = 0; i <= 128; i += 32) { x.strokeRect(i, -2, 0, 132); x.strokeRect(-2, i, 132, 0); } });

  // Midtown park with a lake you can't drive into
  const park = zone('park'), [px, py, pw, ph] = park.rect, [lx, ly, lrx, lry] = park.lake!;
  patch(grass.at(px, py), px + pw / 2, py + ph / 2, pw - 80, ph - 80, 0, .3);
  ellipse(water, lx, ly, lrx, lry, .6); addEllipse(lx, ly, lrx, lry);

  // Downtown: domed stadium and convention halls
  const st = zone('stadium'), [sx, sy, srx, sry] = st.dome!;
  patch(paved.at(sx, sy), st.rect[0] + st.rect[2] / 2, st.rect[1] + st.rect[3] / 2, st.rect[2] - 70, st.rect[3] - 70, 0, .3, 64);
  {
    const g = terrainH(sx, sy) - 2, bowl = new T.Mesh(new T.CylinderGeometry(1, 1.08, 1, 48), mat('#d9d6cf', .5, .2));
    bowl.scale.set(srx, 70, sry); bowl.position.set(sx, g + 35, sy); bowl.castShadow = bowl.receiveShadow = true; scene.add(bowl);
    const ring = new T.Mesh(new T.CylinderGeometry(1.02, 1.02, 1, 48), mat('#7a2730', .6)); ring.scale.set(srx, 8, sry); ring.position.set(sx, g + 62, sy); scene.add(ring);
    const dome = new T.Mesh(new T.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: lin('#9fc3d8'), roughness: .08, metalness: .8, envMapIntensity: 1.6 }));
    dome.scale.set(srx * .98, 46, sry * .98); dome.position.set(sx, g + 70, sy); dome.castShadow = true; scene.add(dome);
    addEllipse(sx, sy, srx * 1.08, sry * 1.08);
  }
  const cv = zone('convention'), [cx, cy, cw, ch] = cv.rect;
  block(cx + cw / 2, cy + ch * .32, cw - 110, ch * .36, 55, '#c7c2b8'); block(cx + cw / 2, cy + ch * .72, cw - 110, ch * .3, 45, '#b8b2a6');

  // Buckhead mall with its parking lot
  const ml = zone('mall'), [mx, my, mw, mh] = ml.rect;
  patch(dark.at(mx, my), mx + mw / 2, my + mh / 2, mw - 70, mh - 70, 0, .3);
  block(mx + mw / 2, my + mh * .38, mw - 120, mh * .38, 48, '#e6dfd2');
  for (let i = 0; i < 6; i++) patch(stripes.at(mx, my), mx + 90 + i * 40, my + mh * .76, 2, 50, 0, .45);

  // West End rail yard: tracks and parked boxcars
  const ry = zone('railyard'), [rx, rr, rw, rh] = ry.rect;
  patch(paved.at(rx, rr), rx + rw / 2, rr + rh / 2, rw - 70, rh - 70, 0, .3);
  for (let i = 0; i < 6; i++) {
    const ty = rr + 70 + i * 45; patch(dark.at(rx, ty), rx + rw / 2, ty, rw - 90, 10, 0, .45);
    if (i % 2 === 0) for (let k = 0; k < 4; k++) block(rx + 110 + k * 150 + i * 15, ty, 110, 16, 20, ['#6b3a2c', '#3e5260', '#7a6a3a'][(i + k) % 3]);
  }

  // respray garage (drive through it to lose the heat)
  const gz = zone('garage'), [gx, gy, gw, gh] = gz.rect, gg = terrainH(gx + gw / 2, gy + gh / 2);
  patch(dark.at(gx, gy), gx + gw / 2, gy + gh / 2, gw, gh, 0, .35);
  for (const dy of [4, gh - 4]) for (const dx of [4, gw - 4]) { box(scene, 6, 44, 6, gx + dx, gg + 22, gy + dy, '#dfe8e4'); addSolid(makeBox(gx + dx, gy + dy, 6, 6, 0)); }
  box(scene, 30, 4, gh, gx + gw - 16, gg + 46, gy + gh / 2, '#1f6e48');
  {
    const t = canvasTex(256, 48, x => { x.fillStyle = '#1f6e48'; x.fillRect(0, 0, 256, 48); x.fillStyle = '#fff'; x.font = 'bold 30px system-ui'; x.textAlign = 'center'; x.fillText('BIG CLUTCH', 128, 35); });
    const sign = box(scene, 4, 20, gh, gx + gw - 2, gg + 36, gy + gh / 2, new T.MeshBasicMaterial({ map: t })); sign.rotation.y = 0;
  }

  // airport edge: runways and cargo warehouses
  const ap = zone('airport'), [ax, ay, aw] = ap.rect;
  for (let i = 0; i < 5; i++) block(ax + 400 + i * 760, ay + 190, 520, 170, 48, i % 2 ? '#c9c6bd' : '#b6b9b9');
  block(ax + aw - 300, ay + 210, 60, 60, 140, '#d8d5cc');
  for (const [y, w] of [[ay + 470, 60], [ay + 700, 80]]) {
    patch(dark.at(ax + aw / 2, y), ax + aw / 2, y, aw - 400, w, 0, .3);
    for (let x = ax + 300; x < ax + aw - 300; x += 90) patch(stripes.at(x, y), x, y, 40, 3, 0, .45);
  }

  // plazas and red-clay empty lots from the lot planner
  for (const d of decals) patch((d.kind === 'plaza' ? paved : clay).at(d.cx, d.cy), d.cx, d.cy, d.w, d.d, d.rot, .3, 64);

  grass.add(layered(new T.MeshStandardMaterial({ color: lin('#4d7a38'), roughness: 1 }), 1), false);
  paved.add(layered(wettable(new T.MeshStandardMaterial({ map: paveTex, roughness: .9 }), .6), 1), false);
  clay.add(layered(new T.MeshStandardMaterial({ color: lin('#a24f2b'), roughness: 1 }), 1), false);
  dark.add(layered(wettable(new T.MeshStandardMaterial({ color: lin('#3c3e40'), roughness: .8 })), 1), false);
  stripes.add(layered(new T.MeshStandardMaterial({ color: lin('#e4e4de'), roughness: .6 }), 3), false);
  water.add(layered(new T.MeshStandardMaterial({ color: lin('#2c5468'), roughness: .1, metalness: .3, envMapIntensity: 1.4 }), 2), false);
}
