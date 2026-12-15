// People: about 17.5 units (1.75 m) tall, facing +x. Sculpted head with a painted face, jointed limbs.
import * as T from 'three';
import { R, pick } from '../config';
import { canvasTex, speckle, std, mat, part, box } from '../core/materials';
import { lowGeo } from '../core/lod';
import { riggedReady, riggedPerson, animateRigged } from './rigged';

const skins = ['#f0c9a8', '#d9a57e', '#b97f55', '#8a5836', '#5c3a26'];

// Faces are painted and sculpted from the same (y,z) points on a unit head, so features line up.
function faceTex(skin: string, woman: boolean, stubble: boolean) {
  return canvasTex(512, 256, x => {
    const at = (Y: number, Z: number) => [(.5 - Math.asin(Math.max(-1, Math.min(1, Z / Math.sqrt(1 - Y * Y)))) / (Math.PI * 2)) * 512, Math.acos(Y) / Math.PI * 256];
    const soft = (Y: number, Z: number, rx: number, ry: number, col: string) => {
      const [px, py] = at(Y, Z); x.save(); x.translate(px, py); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore();
    };
    const oval = (px: number, py: number, rx: number, ry: number, col: string) => { x.fillStyle = col; x.beginPath(); x.ellipse(px, py, rx, ry, 0, 0, 7); x.fill(); };
    const curve = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w: number, col: string) => {
      x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo(cx, cy, x1, y1); x.stroke();
    };
    x.fillStyle = skin; x.fillRect(0, 0, 512, 256); speckle(x, 512, 256, 5000, .05);
    const iris = ['#3a2416', '#3a2416', '#4f6b7a', '#5a6a3a'][(Math.random() * 4) | 0];
    for (const s of [-1, 1]) {
      soft(-.2, s * .42, 26, 20, 'rgba(190,70,60,.22)'); soft(.07, s * .34, 20, 12, 'rgba(70,35,25,.32)');
      const [ex, ey] = at(.06, s * .34);
      oval(ex, ey, 10.5, 4.6, '#e9e4de'); oval(ex, ey + .3, 4.3, 4.3, iris); oval(ex, ey + .3, 1.9, 1.9, '#0c0805'); oval(ex - 1.5, ey - 1.3, 1.1, 1.1, '#fff');
      curve(ex - 12, ey + .5, ex, ey - 8, ex + 12, ey + .5, woman ? 3 : 2, '#2a1a14');
      curve(ex - 10, ey + 2.5, ex, ey + 7, ex + 10, ey + 2.5, 1, 'rgba(80,40,30,.6)');
      curve(ex - 11, ey - 7, ex, ey - 11, ex + 11, ey - 7, 1.2, 'rgba(80,40,30,.45)');
      const [bx, by] = at(.24, s * .35); curve(bx - 14, by + 2, bx, by - (woman ? 6 : 3), bx + 14, by + 2, woman ? 3 : 5, 'rgba(45,28,18,.92)');
      const [nx, ny] = at(-.27, s * .085); oval(nx, ny, 3.2, 1.8, 'rgba(55,20,15,.75)');
    }
    soft(-.12, .1, 8, 30, 'rgba(90,45,30,.25)'); soft(-.12, -.1, 8, 30, 'rgba(90,45,30,.25)'); soft(-.08, 0, 6, 34, 'rgba(255,235,215,.22)'); soft(-.31, 0, 18, 6, 'rgba(80,35,25,.3)');
    const [mx, my] = at(-.47, 0), lip = woman ? '#a8454f' : '#955a50';
    if (stubble) {
      soft(-.56, 0, 70, 42, 'rgba(45,35,30,.45)');
      for (let i = 0; i < 1400; i++) { const a = Math.random() * 7, r = Math.sqrt(Math.random()); x.fillStyle = 'rgba(30,22,18,.35)'; x.fillRect(mx + Math.cos(a) * r * 55, my + 7 + Math.sin(a) * r * 28, 1, 1); }
    }
    x.fillStyle = lip; x.beginPath(); x.moveTo(mx - 18, my); x.quadraticCurveTo(mx - 8, my - 8, mx, my - 4); x.quadraticCurveTo(mx + 8, my - 8, mx + 18, my); x.quadraticCurveTo(mx, my + 12, mx - 18, my); x.fill();
    curve(mx - 18, my, mx, my + 3, mx + 18, my, 1.6, 'rgba(50,15,15,.85)'); soft(-.52, 0, 10, 3, 'rgba(255,220,210,.35)'); soft(-.63, 0, 22, 7, 'rgba(70,30,20,.25)');
  });
}

const headShape = (() => {
  const g = new T.SphereGeometry(1, 64, 48), p = g.attributes.position, v = new T.Vector3();
  const bump = (y: number, z: number, cy: number, cz: number, ry: number, rz: number) => Math.exp(-(((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); let { x, y, z } = v;
    if (y < 0) { z *= 1 - .34 * y * y; x *= x < 0 ? 1 - .4 * y * y : 1 - .08 * y * y; }
    if (v.x > 0) {
      const f = v.x, Y = v.y, Z = v.z;
      const nose = Math.exp(-((Z / (.07 + .05 * Math.max(0, -Y) * 2)) ** 2)) * (Y > .12 ? 0 : Y > -.23 ? .04 + (.12 - Y) * .58 : .24 * Math.exp(-(((Y + .23) / .055) ** 2)));
      x += f * (nose - .11 * (bump(Y, Z, .07, .34, .11, .15) + bump(Y, Z, .07, -.34, .11, .15)) + .06 * bump(Y, Z, .23, 0, .07, .55)
        + .055 * bump(Y, Z, -.43, 0, .04, .17) + .045 * bump(Y, Z, -.51, 0, .04, .14) + .08 * bump(Y, Z, -.76, 0, .11, .22) + .035 * (bump(Y, Z, -.14, .45, .14, .17) + bump(Y, Z, -.14, -.45, .14, .17)));
    }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); return g;
})();

let faces: T.MeshStandardMaterial[][] = [];
/** Paints the face textures. Needs the renderer. */
export function initPeople() {
  faces = skins.map(c => [[false, false], [false, true], [true, false]].map(([w, s]) => std({ map: faceTex(c, w, s), roughness: .58, envMapIntensity: .7 })));
}

// each shape is made twice: full detail, and a cheap stand-in for the far-away baked copy (see core/lod.ts)
const twin = (make: (lo: boolean) => T.BufferGeometry) => { const g = make(false); lowGeo.set(g, make(true)); return g; };
const loft = (pts: number[][]) => twin(lo => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), lo ? 6 : 14));
const torsoG = loft([[0, 0], [1.45, 0], [1.3, 1.3], [1.55, 3.2], [1.7, 4.4], [1.45, 5.3], [.6, 5.8], [0, 5.8]]);
const hipG = loft([[0, -.9], [1.2, -.8], [1.55, .2], [1.45, 1.2], [0, 1.2]]);
const skirtG = loft([[0, -3.6], [2.2, -3.6], [1.9, -1.8], [1.45, 1.2], [0, 1.2]]);
const limb = (top: number, bot: number, len: number) => twin(lo => new T.CylinderGeometry(top, bot, len, lo ? 5 : 10).translate(0, -len / 2, 0));
const thighG = limb(.82, .55, 4.4), shinG = limb(.58, .34, 4.1), upperG = limb(.55, .4, 3.2), foreG = limb(.42, .26, 2.9);
const neckG = limb(.48, .55, 1.1);
const headG = twin(lo => lo ? new T.SphereGeometry(1, 7, 5) : new T.SphereGeometry(1, 24, 18));
const cap = (lo: boolean) => new T.SphereGeometry(1, lo ? 8 : 32, lo ? 4 : 20, 0, Math.PI * 2, 0, Math.PI * .52);
const capG = twin(cap);
// tilt is baked in so the non-uniform head scale still wraps the skull
const hairG = twin(lo => cap(lo).rotateZ(.42));
lowGeo.set(headShape, new T.SphereGeometry(1, 10, 8));
const unitS = (p: T.Object3D, g: T.BufferGeometry, m: T.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number, shadow = true) => {
  const o = part(p, g, m, sx, sy, sz, x, y, z); o.castShadow = shadow; return o;
};

export function personMesh(player?: boolean, shirt?: string) {
  if (riggedReady()) return riggedPerson(player, shirt);
  const m = new T.Group(), body = new T.Group(); m.add(body);
  const si = player ? 1 : (Math.random() * 5) | 0, skin = mat(skins[si], .65);
  const woman = !player && Math.random() < .5, sleeves = player || Math.random() < .55, skirt = woman && Math.random() < .3, shorts = !skirt && !player && Math.random() < .18;
  const top = mat(player ? '#c8901f' : pick(['#e8e6e1', '#2b2d33', '#3f5f8a', '#8a2f35', '#4d6b52', '#7d7f85', '#b9a88a', '#31364f', '#c67a5a']), .9);
  const legM = mat(player ? '#2e3f5c' : pick(['#2e3f5c', '#1f2023', '#8b7a5c', '#4a4c52', '#5a7090']), .95);
  const shoe = mat(pick(['#17171a', '#5a3d28', '#d9d7d2', '#2b2f38']), .6);
  const hair = mat(pick(['#14100d', '#2b1b10', '#4a2f1b', '#8a6435', '#6d6a66', '#3a1f14']), .75);
  const legs: T.Group[] = [], knees: T.Group[] = [], arms: T.Group[] = [], elbows: T.Group[] = [];
  for (const s of [-1, 1]) {
    const hip = new T.Group(); hip.position.set(0, 8.8, s * .82); body.add(hip); legs.push(hip);
    unitS(hip, thighG, skirt ? skin : legM, 1, 1, 1, 0, 0, 0);
    const knee = new T.Group(); knee.position.y = -4.3; hip.add(knee); knees.push(knee);
    unitS(knee, shinG, skirt || shorts ? skin : legM, 1, 1, 1, 0, 0, 0);
    unitS(knee, headG, shoe, 1.25, .5, .6, .55, -4.1, 0);
    const sh = new T.Group(); sh.position.set(0, 13.9, s * (woman ? 1.75 : 2.05)); sh.rotation.x = -s * .09; body.add(sh); arms.push(sh);
    unitS(sh, headG, top, .65, .65, .65, 0, -.1, 0);
    unitS(sh, upperG, top, 1, 1, 1, 0, 0, 0);
    const el = new T.Group(); el.position.y = -3.1; sh.add(el); elbows.push(el);
    unitS(el, foreG, sleeves ? top : skin, 1, 1, 1, 0, 0, 0);
    unitS(el, headG, skin, .3, .6, .38, 0, -3.3, 0, false);
  }
  unitS(body, skirt ? skirtG : hipG, legM, .72, 1, woman ? 1.08 : 1, 0, 8.6, 0);
  unitS(body, torsoG, top, woman ? .68 : .74, 1, woman ? 1.05 : 1.22, 0, 9.3, 0);
  unitS(body, hipG, legM, .74, .25, woman ? 1.0 : 1.02, 0, 9.5, 0, false);
  unitS(body, neckG, skin, 1, 1, 1, 0, 15.8, 0, false);
  const head = new T.Group(); head.position.y = 16.55; body.add(head);
  unitS(head, headShape, faces[si][woman ? 2 : (Math.random() * 2) | 0], 1.02, 1.28, .98, 0, 0, 0);
  for (const s of [-1, 1]) unitS(head, headG, skin, .22, .34, .14, -.05, 0, s * .98, false);
  const style = player ? 0 : (Math.random() * (woman ? 4 : 5)) | 0; // only men go bald
  if (style < 4) unitS(head, hairG, hair, 1.1, 1.38, 1.07, -.05, .03, 0);
  if (woman && style < 3) unitS(head, headG, hair, .72, 1.6, 1.12, -.55, -.65, 0);
  if (style === 3) unitS(head, headG, hair, .55, .55, .55, -1.15, .55, 0);
  if (!player && Math.random() < .12) { const hat = mat(pick(['#8a2f35', '#22304a', '#1d1d20'])); unitS(head, capG, hat, 1.2, 1.2, 1.16, 0, .42, 0); unitS(head, headG, hat, .75, .09, .7, 1.15, .55, 0, false); }
  if (!player && Math.random() < .2) box(body, 1.5, 3.6, 2.8, -1.75, 12.2, 0, mat(pick(['#26282c', '#5a3d28', '#32506b']), .9));
  const h = player ? 1 : (woman ? .95 : 1) * R(.93, 1.07), w = player ? 1 : R(.9, 1.16); m.scale.set(w, h, w);
  Object.assign(m.userData, { body, legs, knees, arms, elbows, phase: Math.random() * 6, lx: 0, lz: 0, swing: 0 });
  return m;
}

/** Walk cycle driven by how far the person moved since last frame. */
export function walk(m: T.Object3D, x: number, z: number, down = false) {
  if (m.userData.rigged) return animateRigged(m, x, z, down);
  const u = m.userData, d = Math.min(6, Math.hypot(x - u.lx, z - u.lz)); u.lx = x; u.lz = z; u.phase += d * .42;
  u.swing += ((d > .04 ? Math.min(1, .5 + d * .5) : 0) - u.swing) * .2; const k = u.swing;
  for (let i = 0; i < 2; i++) {
    const p = u.phase + i * Math.PI;
    u.legs[i].rotation.z = Math.sin(p) * .55 * k;
    u.knees[i].rotation.z = -Math.max(0, Math.cos(p)) * .95 * k;
    u.arms[i].rotation.z = -Math.sin(p) * .45 * k;
    u.elbows[i].rotation.z = .15 + Math.max(0, -Math.sin(p)) * .45 * k;
  }
  u.body.position.y = Math.abs(Math.cos(u.phase)) * .28 * k;
}
