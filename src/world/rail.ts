// PeachRail: an elevated train line high above the Connector, from Buckhead down to the airport road.
// The track rides on portal frames that straddle the highway; each station has a platform, a canopy with
// its name, and a stair tower down to a pad on the ground where you catch the train.
import * as T from 'three';
import D from '../../data/districts.json';
import { Geo, P3, UP } from '../core/geo';
import { canvasTex, mat, unit } from '../core/materials';
import { addGlow } from '../core/look';
import { many, Inst } from '../core/build';
import { scene } from '../core/scene';
import { edges, project, heightAt } from './roadgraph';
import { terrainH } from './terrain';
import { addSolid, makeBox, solid } from './collision';

export const RX = D.highway.x, RY0 = D.highway.y0 + 60, RY1 = D.highway.y1 - 60, RISE = 62;
export const STATIONS = [
  { name: 'Buckhead South', y: 1250 }, { name: 'Midtown', y: 2450 }, { name: 'Five Points', y: 3650 },
  { name: 'West End', y: 4900 }, { name: 'Airport Road', y: 5950 },
].map(s => ({ ...s, pad: { x: 0, y: 0 } }));

const STEP = 25, hs: number[] = [];
/** Height of the top of the rails at y. */
export function railH(y: number) {
  const f = Math.max(0, Math.min(hs.length - 1.001, (y - RY0) / STEP)), i = Math.floor(f);
  return hs[i] + (hs[i + 1] - hs[i]) * (f - i);
}

/** True if a frame leg at (x, y) would stand in a ground street or a ramp. */
function blocked(x: number, y: number) {
  return edges.some(e => (e.ground || e.kind === 'ramp' || e.kind === 'link') && (() => { const p = project(e, x, y); return p.s > -12 && p.s < e.len + 12 && Math.abs(p.lat) < e.half + 10; })()) || solid(x, y, 4);
}

export function buildRail() {
  for (let y = RY0; y <= RY1 + STEP; y += STEP) hs.push(heightAt(RX, Math.min(y, D.highway.y1), 1) + RISE);
  const deck = new Geo(), rails = new Geo(), W = 9;
  for (let y = RY0; y < RY1; y += STEP) {
    const y2 = Math.min(RY1, y + STEP), h1 = railH(y), h2 = railH(y2);
    const p = (x: number, h: number, yy: number): P3 => [RX + x, h, yy];
    deck.quadF(UP, p(-W, h1 - 1, y), p(W, h1 - 1, y), p(W, h2 - 1, y2), p(-W, h2 - 1, y2));
    for (const s of [-1, 1]) deck.quadF([s, 0, 0], p(s * W, h1 - 1, y), p(s * W, h2 - 1, y2), p(s * W, h2 - 6, y2), p(s * W, h1 - 6, y));
    deck.quadF([0, -1, 0], p(-W, h1 - 6, y), p(W, h1 - 6, y), p(W, h2 - 6, y2), p(-W, h2 - 6, y2));
    for (const s of [-3.2, 3.2]) rails.quadF(UP, p(s - .5, h1 - .2, y), p(s + .5, h1 - .2, y), p(s + .5, h2 - .2, y2), p(s - .5, h2 - .2, y2));
  }
  deck.add(mat('#b9b4aa', .8)); rails.add(mat('#3a3c40', .35, .8), false);
  // portal frames across the highway: two legs outside the deck and a beam under the track
  const legs: Inst[] = [], beams: Inst[] = [], legX = 90;
  for (let y = RY0 + 40; y < RY1; y += 140) {
    if (STATIONS.some(s => Math.abs(s.y - y) < 80)) continue;
    const h = railH(y), ok = [-legX, legX].filter(dx => !blocked(RX + dx, y));
    if (ok.length < 2) continue;
    for (const dx of ok) { const g = terrainH(RX + dx, y); legs.push([RX + dx, (g + h - 6) / 2, y, 6, h - 6 - g, 6, 0]); addSolid(makeBox(RX + dx, y, 6, 6, 0)); }
    beams.push([RX, h - 9, y, legX * 2 + 6, 6, 7, 0]);
  }
  many(unit, mat('#a9a49a', .85), legs); many(unit, mat('#9c978d', .85), beams);
  buildStations();
}

function buildStations() {
  const parts: [Inst[], string][] = [[[], '#d8d3c8'], [[], '#c8901f'], [[], '#55595f']]; // platforms, canopy, steel
  const signs: T.Mesh[] = [];
  for (const st of STATIONS) {
    const h = railH(st.y), y = st.y;
    for (const s of [-1, 1]) {
      parts[0][0].push([RX + s * 15, h - 2, y, 12, 3, 120, 0]); // platforms either side of the track
      for (const k of [-45, 0, 45]) parts[2][0].push([RX + s * 19, h + 7, y + k, 1.2, 16, 1.2, 0]);
    }
    parts[1][0].push([RX, h + 15.5, y, 44, 1.5, 116, 0]); // the peach canopy over both platforms
    // the stair tower down to the street on the east side, with a beam across to the platform
    let tx = RX + 92, g = terrainH(tx, y);
    parts[0][0].push([tx, (g + h) / 2, y, 14, h - g, 16, 0]); addSolid(makeBox(tx, y, 14, 16, 0));
    parts[2][0].push([(RX + 21 + tx - 7) / 2, h - 2, y, tx - 7 - RX - 21, 3, 8, 0]);
    // where you wait for the train: the first clear spot beside the tower
    for (const [dx, dy] of [[0, 22], [0, -22], [14, 22], [14, -22], [-14, 22], [-14, -22], [20, 0]]) if (!solid(tx + dx, y + dy, 6)) { st.pad = { x: tx + dx, y: y + dy }; break; }
    if (!st.pad.x) st.pad = { x: tx, y: y + 24 };
    // name boards hanging under the canopy, facing both ways along the track, and one at the street
    const tex = canvasTex(512, 96, x => {
      x.fillStyle = '#1b2a4a'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#ff9a62'; x.beginPath(); x.arc(48, 48, 30, 0, 7); x.fill();
      x.fillStyle = '#fff'; x.font = 'bold 22px system-ui'; x.fillText('PEACHRAIL', 90, 36); x.font = '900 38px system-ui'; x.fillText(st.name.toUpperCase(), 90, 78, 410);
    });
    const m = addGlow(new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, roughness: .5 }), .3, 1.6);
    for (const s of [-1, 1]) { const b = new T.Mesh(new T.PlaneGeometry(40, 7.5), m); b.position.set(RX, h + 10, y + s * 52); b.rotation.y = s > 0 ? 0 : Math.PI; scene.add(b); signs.push(b); }
    const b = new T.Mesh(new T.BoxGeometry(1, 7.5, 40), m); b.position.set(tx - 7.6, g + 30, y); scene.add(b);
  }
  for (const [list, c] of parts) many(unit, mat(c, .7), list);
  // the glowing ring on the ground where you board
  const ring = new T.Mesh(new T.RingGeometry(7, 9, 32).rotateX(-Math.PI / 2), addGlow(new T.MeshStandardMaterial({ color: '#1b2a4a', emissive: '#ff9a62' }), .8, 2));
  for (const st of STATIONS) { const r = ring.clone(); r.position.set(st.pad.x, terrainH(st.pad.x, st.pad.y) + .6, st.pad.y); scene.add(r); }
}
