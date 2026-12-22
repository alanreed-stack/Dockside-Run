// Jo's car lot: three numbered parking spots by Big Clutch Garage. Stop any car on a spot for a moment and
// it's kept there (kind and colour, saved between visits); every new round the kept cars are waiting, ready
// to drive. Parking a different car on a spot swaps it in. Bikes and food trucks can be kept too.
import * as T from 'three';
import { S, Car } from '../state';
import { scene } from '../core/scene';
import { canvasTex } from '../core/materials';
import { solid } from './collision';
import { terrainH } from './terrain';
import { zone } from './districts';
import { edges, nodes } from './roadgraph';
import { mkCar } from '../vehicles/traffic';
import type { VKind } from '../vehicles/classes';
import { toast } from '../ui/hud';
import { beep } from '../audio/sound';

export const LOT_KEY = 'dockside-lot', SLOTS = 3, HOLD = 1.5;
export interface Slot { x: number; y: number; a: number }
export const slots: Slot[] = [];
export const kept: ({ kind: VKind; color: string } | null)[] = [null, null, null];
const state = { at: -1, t: 0 };
let built = false;

/** Off-road free spots next to the garage, the closest ones first, far enough apart for a car each. */
function plan() {
  const [gx, gy, gw, gh] = zone('garage').rect, cx = gx + gw / 2, cy = gy + gh / 2;
  const offRoad = (x: number, y: number) => edges.every(e => {
    if (!e.drive) return true; const A = nodes[e.a], rx = x - A.x, ry = y - A.y, s = rx * e.dx + ry * e.dy;
    return s < -20 || s > e.len + 20 || Math.abs(-rx * e.dy + ry * e.dx) > e.half + 12;
  });
  const c: { x: number; y: number; d: number }[] = [];
  for (let y = gy - 160; y <= gy + gh + 160; y += 8) for (let x = gx - 160; x <= gx + gw + 160; x += 8) {
    if (x > gx - 4 && x < gx + gw + 4 && y > gy - 4 && y < gy + gh + 4) continue;
    if (!solid(x, y, 22) && offRoad(x, y)) c.push({ x, y, d: Math.hypot(x - cx, y - cy) });
  }
  c.sort((a, b) => a.d - b.d);
  for (const p of c) { if (slots.length >= SLOTS) break; if (slots.every(s => Math.hypot(s.x - p.x, s.y - p.y) > 42)) slots.push({ x: p.x, y: p.y, a: Math.atan2(cy - p.y, cx - p.x) + Math.PI / 2 }); }
}

function load() { try { const v = JSON.parse(localStorage.getItem(LOT_KEY) || '[]'); for (let i = 0; i < SLOTS; i++) kept[i] = v[i] && v[i].kind ? { kind: v[i].kind, color: String(v[i].color) } : null; } catch (e) { /* storage blocked */ } }
function save() { try { localStorage.setItem(LOT_KEY, JSON.stringify(kept)); } catch (e) { /* storage blocked */ } }

/** Painted bays with a number, once. */
export function buildCarLot() {
  plan(); load(); built = true;
  const lineM = new T.MeshBasicMaterial({ color: '#f2f2f2' });
  slots.forEach((s, i) => {
    const g = new T.Group(), h = terrainH(s.x, s.y);
    const pad = new T.Mesh(new T.PlaneGeometry(26, 44), new T.MeshStandardMaterial({ color: '#3a3f46', roughness: .9 })); pad.rotation.x = -Math.PI / 2; pad.position.y = .25; g.add(pad);
    for (const sx of [-13, 13]) { const l = new T.Mesh(new T.PlaneGeometry(1, 44), lineM); l.rotation.x = -Math.PI / 2; l.position.set(sx, .3, 0); g.add(l); }
    const n = canvasTex(64, 64, x => { x.fillStyle = '#ffc247'; x.font = 'bold 52px system-ui'; x.textAlign = 'center'; x.fillText(String(i + 1), 32, 50); });
    const num = new T.Mesh(new T.PlaneGeometry(9, 9), new T.MeshBasicMaterial({ map: n, transparent: true })); num.rotation.x = -Math.PI / 2; num.position.set(0, .32, 15); g.add(num);
    g.position.set(s.x, h, s.y); g.rotation.y = -s.a + Math.PI / 2; scene.add(g);
  });
}

/** The kept cars, parked on their spots (called when a round starts). */
export function lotCars(): Car[] {
  if (!built) return [];
  return slots.map((s, i) => kept[i] ? { ...mkCar(s.x, s.y, s.a, kept[i]!.color, 'parked', kept[i]!.kind), own: true } : null).filter(Boolean) as Car[];
}

const slotAt = (x: number, y: number) => slots.findIndex(s => Math.hypot(s.x - x, s.y - y) < 16);

/** Per update: a car stopped on a spot for a moment is kept there. */
export function tickCarLot(dt: number) {
  const c = S.player.inCar, at = c && (c.layer || 0) === 0 && Math.abs(c.v) < 15 ? slotAt(c.x, c.y) : -1;
  if (at < 0) { state.at = -1; state.t = 0; return; }
  if (at !== state.at) { state.at = at; state.t = 0; }
  if (state.t < 0) return; // already kept this visit
  state.t += dt; if (state.t < HOLD) return;
  state.t = -1;
  const k = { kind: c.kind as VKind, color: c.color }, old = kept[at];
  if (old && old.kind === k.kind && old.color === k.color) return;
  kept[at] = k; save(); beep(880, .08);
  toast(`Spot ${at + 1}: this ${k.kind === 'bike' ? 'bike' : 'car'} will be waiting here next time${old ? ' (it replaces the one that was here)' : ''}.`);
}

export const lotState = state;
