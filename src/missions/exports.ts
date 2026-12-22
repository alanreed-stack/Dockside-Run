// Mari's export list: three kinds of car a buyer overseas wants. Find one on the street (a parked one, or
// one taken from traffic), bring it to the Dockside Exports yard by the rail yard and stop in the painted
// box. It pays by the car's kind and how beat up it is; the whole list pays a bonus and a new list comes in.
// The yard won't take a car while the cops are looking. The list and what's been sent are saved.
import * as T from 'three';
import { S, Car } from '../state';
import { scene } from '../core/scene';
import { nodes, edges } from '../world/roadgraph';
import { terrainH } from '../world/terrain';
import { CLASSES, type VKind } from '../vehicles/classes';
import { earn } from './jobs';
import { toast } from '../ui/hud';
import { beep } from '../audio/sound';
import { solid, addSolid, makeBox } from '../world/collision';

const KEY = 'dockside-exports', HOLD = 1.5, R = 55, LIST_BONUS = 1000;
export const PAY: Partial<Record<VKind, number>> = { sedan: 600, suv: 800, pickup: 800, van: 900, boxtruck: 1200, sports: 1400, cop: 2500 };
export interface Want { kind: VKind; done: boolean }
export const exportsState = { list: [] as Want[], sent: 0, lists: 0, t: 0, told: null as Car | null, wrong: null as Car | null };
export let yard = { x: 0, y: 0, a: 0 };

function newList() {
  const kinds = Object.keys(PAY) as VKind[], list: Want[] = [];
  while (list.length < 3) {
    // a cruiser is rare on the list, and never twice
    const k = Math.random() < .12 ? 'cop' : kinds[(Math.random() * (kinds.length - 1)) | 0];
    if (!list.some(w => w.kind === k)) list.push({ kind: k, done: false });
  }
  exportsState.list = list;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify({ list: exportsState.list, sent: exportsState.sent, lists: exportsState.lists })); } catch (e) { /* storage blocked */ } }
export function loadExports() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v?.list?.length === 3 && v.list.every((w: Want) => PAY[w.kind])) Object.assign(exportsState, { list: v.list, sent: v.sent | 0, lists: v.lists | 0 }); } catch (e) { /* storage blocked */ }
  if (exportsState.list.length !== 3) { newList(); save(); }
}

/** How far a point is from the edge of the nearest drivable road (negative: on it). */
function roadGap(x: number, y: number) {
  let best = Infinity;
  for (const e of edges) {
    if (!e.drive || e.elevated) continue; const A = nodes[e.a], rx = x - A.x, ry = y - A.y, s = rx * e.dx + ry * e.dy;
    const along = s < 0 ? -s : s > e.len ? s - e.len : 0, side = Math.abs(-rx * e.dy + ry * e.dx) - e.half;
    best = Math.min(best, Math.max(along, side));
  }
  return best;
}

/** The yard: open ground just off a road by the rail yard, with a painted box and stacked containers. */
export function buildYard() {
  let p = { x: 1300, y: 5800, gap: Infinity };
  for (let y = 5640; y <= 6120; y += 10) for (let x = 760; x <= 1560; x += 10) {
    const gap = roadGap(x, y); if (gap < 32 || gap > p.gap) continue;
    if (solid(x, y, 50, 0) || solid(x, y, 26, 0)) continue;
    p = { x, y, gap };
  }
  yard = { x: p.x, y: p.y, a: 0 };
  const sign = document.createElement('canvas'); sign.width = 256; sign.height = 128; const g = sign.getContext('2d')!;
  g.strokeStyle = '#ff8a2a'; g.lineWidth = 10; g.strokeRect(6, 6, 244, 116);
  g.fillStyle = '#ff8a2a'; g.font = 'bold 30px system-ui'; g.textAlign = 'center'; g.fillText('DOCKSIDE', 128, 56); g.fillText('EXPORTS', 128, 94);
  const tex = new T.CanvasTexture(sign); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  const box = new T.Mesh(new T.PlaneGeometry(96, 48), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  box.rotation.x = -Math.PI / 2; box.position.set(yard.x, terrainH(yard.x, yard.y) + .4, yard.y); box.renderOrder = 1; scene.add(box);
  // a stack of shipping containers on open ground beside the box
  const colors = ['#c0392b', '#2e86de', '#27ae60', '#f39c12'];
  for (const [dx, dy] of [[0, -70], [0, 70], [-110, 0], [110, 0]]) {
    const cx = yard.x + dx, cy = yard.y + dy, hx = dx ? 12 : 30, hy = dx ? 30 : 12;
    // clear of buildings, and every corner off the road and its sidewalk (walkers use those)
    if (solid(cx, cy, 34, 0) || [[-1, -1], [1, -1], [-1, 1], [1, 1]].some(([sx, sy]) => roadGap(cx + sx * hx, cy + sy * hy) < 26)) continue;
    for (let k = 0; k < 2; k++) {
      const m = new T.Mesh(new T.BoxGeometry(60, 26, 24), new T.MeshStandardMaterial({ color: colors[(k + (dx > 0 ? 1 : 0) + (dy > 0 ? 2 : 0)) % 4], roughness: .7, metalness: .3 }));
      m.position.set(cx, terrainH(cx, cy) + 13 + k * 26, cy); m.rotation.y = dx ? Math.PI / 2 : 0; scene.add(m);
    }
    addSolid(makeBox(cx, cy, 60, 24, dx ? Math.PI / 2 : 0));
    break;
  }
}

/** The wanted entry this car fills, if any. */
export const wantFor = (c: Car | null) => c && !c.own ? exportsState.list.find(w => !w.done && w.kind === (c.kind || 'sedan')) || null : null;
/** Where the GPS should go when Jo is in a car on the list. */
export const exportTarget = () => wantFor(S.player.inCar) ? yard : null;
export const exportLines = () => exportsState.list.map(w => `${w.done ? '✓ ' : ''}${CLASSES[w.kind].name} $${PAY[w.kind]}`);

function deliver(c: Car, w: Want) {
  const pay = Math.round(PAY[w.kind]! * (.4 + .6 * Math.max(0, Math.min(100, c.hp ?? 100)) / 100) / 10) * 10;
  w.done = true; exportsState.sent++;
  // Jo steps out and the car goes in a container
  const p = S.player; p.inCar = null; p.x = c.x + Math.cos(c.a + 1.57) * 30; p.y = c.y + Math.sin(c.a + 1.57) * 30; p.layer = 0; p.a = c.a;
  const i = S.cars.indexOf(c); if (i >= 0) S.cars.splice(i, 1); if (S.car === c) S.car = null;
  let msg = `Mari's buyer takes the ${CLASSES[w.kind].name.toLowerCase()}. +$${pay}`;
  if (exportsState.list.every(x => x.done)) { earn(pay + LIST_BONUS); exportsState.lists++; msg += `. List done! +$${LIST_BONUS} bonus`; newList(); }
  else earn(pay);
  save(); toast(msg); beep(990, .12);
}

/** Per update. */
export function tickExports(dt: number) {
  const c = S.player.inCar, w = wantFor(c);
  // a heads-up the first time Jo gets in a car the list wants
  if (c && w && exportsState.told !== c && !S.mission) { exportsState.told = c; toast(`Mari's export list wants a ${CLASSES[w.kind].name.toLowerCase()}. Take it to the Dockside Exports yard`); }
  if (!c || Math.hypot(S.player.x - yard.x, S.player.y - yard.y) > R || (S.player.layer || 0) !== 0) { exportsState.t = 0; return; }
  if (!w) { if (exportsState.wrong !== c) { exportsState.wrong = c; toast(`The buyer doesn't want a ${CLASSES[c.kind || 'sedan'].name.toLowerCase()} right now`); } return; }
  if (S.heat > 0) { if (exportsState.t >= 0) toast('Lose the cops first. The yard won\'t take a hot car'); exportsState.t = -1; return; }
  if (Math.hypot(c.vx, c.vy) > 25) { exportsState.t = Math.max(0, exportsState.t); return; }
  exportsState.t = Math.max(0, exportsState.t) + dt;
  if (exportsState.t >= HOLD) { exportsState.t = 0; deliver(c, w); }
}
