// Businesses for sale: six little shops around town with a FOR SALE board out front. Walk up, press E and
// pay, and the shop is Jo's: it pays her a cut every couple of minutes of play from then on. Which shops she
// owns is saved. The spots come from the road graph with a fixed seed, so a shop never moves.
import * as T from 'three';
import { S } from '../state';
import { scene } from '../core/scene';
import { canvasTex } from '../core/materials';
import { edges, edgePoint } from './roadgraph';
import { solid } from './collision';
import { terrainH } from './terrain';
import { zone } from './districts';
import { BRANDS } from './signs';
import { earn } from '../missions/jobs';
import { toast } from '../ui/hud';
import { post } from '../ui/feed';
import { beep } from '../audio/sound';

/** [brand index in signs.ts, price, cut per payout] */
const LIST: [number, number, number][] = [[0, 2000, 60], [6, 3500, 110], [1, 5000, 160], [15, 8000, 260], [10, 12000, 400], [12, 15000, 500]];
export const PAYOUT_EVERY = 120, KEY = 'dockside-props';
export interface Property { name: string; price: number; cut: number; x: number; y: number; a: number }
export const props: Property[] = [];
export const owned = new Set<number>();
const state = { t: 0 };
let boards: { sale: T.Mesh; mine: T.Mesh }[] = [];

function seeded(a: number) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** A sidewalk spot with a building right behind it, so the board stands in front of a shop. */
function shopfront(e: (typeof edges)[number], s: number, side: number) {
  const q = edgePoint(e, s, side * (e.half + 9)), back = edgePoint(e, s, side * (e.half + 30));
  if (solid(q.x, q.y, 6) || !solid(back.x, back.y, 2)) return null;
  return { x: q.x, y: q.y, a: Math.atan2(-e.dx * side, e.dy * side) }; // facing the street
}

function plan() {
  const rnd = seeded(8128), [gx, gy] = zone('garage').rect, cands: { x: number; y: number; a: number }[] = [];
  for (const e of edges) {
    if (!e.ground || e.len < 160) continue;
    for (const side of [-1, 1]) for (const f of [.35, .5, .65]) { const q = shopfront(e, e.len * f, side); if (q && Math.hypot(q.x - gx, q.y - gy) > 350) { cands.push(q); break; } }
  }
  if (!cands.length) return;
  const near = cands.map(() => 1e18); let last = cands[(rnd() * cands.length) | 0];
  for (const [b, price, cut] of LIST) {
    props.push({ name: BRANDS[b][0], price, cut, ...last });
    let bi = -1, bd = -1;
    cands.forEach((c, i) => { near[i] = Math.min(near[i], Math.hypot(c.x - last.x, c.y - last.y)); const d = near[i] * (.8 + rnd() * .4); if (d > bd) { bd = d; bi = i; } });
    if (bi < 0) break; last = cands[bi];
  }
}

function load() { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const i of v.owned || []) if (i >= 0 && i < LIST.length) owned.add(i); } catch (e) { /* storage blocked */ } }
function save() { try { localStorage.setItem(KEY, JSON.stringify({ owned: [...owned] })); } catch (e) { /* storage blocked */ } }

const boardTex = (p: Property, mine: boolean) => canvasTex(256, 128, x => {
  x.fillStyle = mine ? '#1f6e48' : '#f4efe4'; x.fillRect(0, 0, 256, 128); x.lineWidth = 6; x.strokeStyle = mine ? '#ffd34d' : '#c0392b'; x.strokeRect(4, 4, 248, 120);
  x.textAlign = 'center'; x.fillStyle = mine ? '#ffd34d' : '#c0392b'; x.font = 'bold 30px system-ui'; x.fillText(mine ? 'OWNED BY JO' : 'FOR SALE', 128, 44);
  x.fillStyle = mine ? '#fff' : '#222'; x.font = 'bold 22px system-ui'; x.fillText(p.name, 128, 78);
  x.font = 'bold 19px system-ui'; x.fillText(mine ? `pays $${p.cut} every 2 min` : `$${p.price.toLocaleString()} · press E`, 128, 106);
});

export function buildProperties() {
  plan(); load();
  const postM = new T.MeshStandardMaterial({ color: '#4a4f57', roughness: .6 });
  boards = props.map((p, i) => {
    const g = new T.Group(), h = terrainH(p.x, p.y);
    for (const s of [-1, 1]) { const st = new T.Mesh(new T.BoxGeometry(.8, 14, .8), postM); st.position.set(0, 7, s * 6.5); g.add(st); }
    const geo = new T.BoxGeometry(.5, 7, 14);
    const sale = new T.Mesh(geo, new T.MeshStandardMaterial({ map: boardTex(p, false) })), mine = new T.Mesh(geo, new T.MeshStandardMaterial({ map: boardTex(p, true), emissive: '#ffffff', emissiveMap: boardTex(p, true), emissiveIntensity: .2 }));
    for (const m of [sale, mine]) { m.position.y = 12; m.castShadow = true; g.add(m); }
    g.position.set(p.x, h, p.y); g.rotation.y = -p.a; scene.add(g);
    sale.visible = !owned.has(i); mine.visible = owned.has(i);
    return { sale, mine };
  });
}

/** The shop board Jo is standing at, or -1. */
export const propertyAt = (x: number, y: number) => props.findIndex(p => Math.hypot(p.x - x, p.y - y) < 20);

/** E on foot at a FOR SALE board: buy the shop if she can afford it and nobody is chasing her. */
export function useProperty() {
  const pl = S.player; if (pl.inCar) return false;
  const i = propertyAt(pl.x, pl.y); if (i < 0) return false;
  const p = props[i];
  if (owned.has(i)) { toast(`${p.name} is yours. It pays $${p.cut} every 2 minutes.`); return true; }
  if (S.heat > 0) { toast('The owner won\'t talk business with the cops after you.'); beep(200, .15); return true; }
  if (S.cash < p.price) { toast(`${p.name} costs $${p.price.toLocaleString()}. You have $${S.cash.toLocaleString()}.`); beep(200, .15); return true; }
  earn(-p.price); owned.add(i); save(); boards[i].sale.visible = false; boards[i].mine.visible = true;
  toast(`You bought ${p.name}! It pays $${p.cut} every 2 minutes.`); beep(880, .08); setTimeout(() => beep(1180, .1), 150);
  post(`${p.name} has new owners. under new management, same great vibes`);
  return true;
}

/** Total cut per payout from everything Jo owns. */
export const income = () => [...owned].reduce((n, i) => n + props[i].cut, 0);

/** Per update: every two minutes of play the shops pay out. */
export function tickProperties(dt: number) {
  if (!owned.size) { state.t = 0; return; }
  state.t += dt; if (state.t < PAYOUT_EVERY) return;
  state.t = 0; const n = income(); earn(n); toast(`Your businesses made $${n.toLocaleString()}`); beep(1320, .05);
}

/** Shop boards near a point, for the minimap. */
export const nearbyProps = (x: number, y: number, r = 1600) => props.map((p, i) => ({ p, i })).filter(({ p }) => Math.hypot(p.x - x, p.y - y) < r);
export const propState = state;
