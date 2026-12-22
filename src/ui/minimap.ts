// Top-right map: drawn from the road graph, centred on the player, north up.
import { nearbyPeaches } from '../world/peaches';
import { drops } from '../world/dropped-cash';
import { nearbyKickers, cleared as rampDone } from '../world/stunts';
import { shops } from '../world/body-shops';
import { encounterTarget } from '../missions/encounters';
import { slots as lotSlots } from '../world/car-lot';
import { nearbyProps, owned as propsOwned } from '../world/properties';
import { S } from '../state';
import { nodes, edges } from '../world/roadgraph';
import { zone } from '../world/districts';
import { KIND_COLOR } from '../missions/missions';
import { searchRadius } from '../police/police';
import { colorblind, KIND_LETTER } from './access';
import { RX, RY0, RY1, STATIONS } from '../world/rail';
import { tickGps, drawGps } from './gps';
import { courses, trialOn, trialGoal } from '../missions/trials';
import { yard, exportTarget } from '../missions/exports';

let mm: CanvasRenderingContext2D;
const VIEW = 1800; // world units across the map
export function initMinimap() { mm = (document.getElementById('map') as HTMLCanvasElement).getContext('2d')!; }

/** a is the player's heading. */
export function drawMinimap(a: number) {
  const { player, job, crates, cops } = S, s = 150 / VIEW, ox = player.x - VIEW / 2, oy = player.y - VIEW / 2;
  const X = (x: number) => (x - ox) * s, Y = (y: number) => (y - oy) * s;
  mm.fillStyle = '#16242a'; mm.fillRect(0, 0, 150, 150);
  mm.lineCap = 'round';
  for (const pass of [0, 1]) for (const e of edges) { // ground first, highway on top
    if ((e.elevated ? 1 : 0) !== pass) continue;
    const A = nodes[e.a], B = nodes[e.b];
    if (Math.max(A.x, B.x) < ox - 100 || Math.min(A.x, B.x) > ox + VIEW + 100 || Math.max(A.y, B.y) < oy - 100 || Math.min(A.y, B.y) > oy + VIEW + 100) continue;
    mm.strokeStyle = e.kind === 'trail' ? '#3f7a52' : e.elevated ? '#d08a3a' : e.kind === 'avenue' ? '#6d8590' : '#3b4d55';
    mm.lineWidth = Math.max(1.5, e.half * 2 * s);
    mm.beginPath(); mm.moveTo(X(A.x), Y(A.y)); mm.lineTo(X(B.x), Y(B.y)); mm.stroke();
  }
  mm.strokeStyle = '#ff9a62'; mm.lineWidth = 2; mm.setLineDash([5, 4]); mm.beginPath(); mm.moveTo(X(RX), Y(RY0)); mm.lineTo(X(RX), Y(RY1)); mm.stroke(); mm.setLineDash([]);
  for (const st of STATIONS) { mm.fillStyle = '#ff9a62'; mm.beginPath(); mm.arc(X(st.pad.x), Y(st.pad.y), 3.5, 0, 7); mm.fill(); }
  const md = (o: { x: number; y: number }, c: string, r: number, clamp = false) => {
    let x = X(o.x), y = Y(o.y);
    if (clamp) { x = Math.max(r, Math.min(150 - r, x)); y = Math.max(r, Math.min(150 - r, y)); }
    mm.fillStyle = c; mm.fillRect(x - r, y - r, r * 2, r * 2);
  };
  // the police search ring, around where they last saw the player
  if (S.heat > 0 && S.seen) { mm.strokeStyle = S.searching ? '#ff4d42' : '#ff4d4255'; mm.fillStyle = '#ff4d4222'; mm.lineWidth = 1.5; mm.beginPath(); mm.arc(X(S.seen.x), Y(S.seen.y), searchRadius() * s, 0, 7); mm.fill(); mm.stroke(); }
  if (S.heli) md(S.heli, '#ffd36b', 3);
  // the GPS route to the job or the map pin, in that marker's colour
  tickGps(performance.now() / 1000);
  drawGps(mm, X, Y, trialGoal() ? '#36e3ff' : !job && !S.wp && exportTarget() ? '#ff8a2a' : job ? (S.mission ? KIND_COLOR[S.mission.kind as keyof typeof KIND_COLOR] : '#ffc247') : '#ff5ad1');
  const [gx, gy, gw, gh] = zone('garage').rect;
  md({ x: gx + gw / 2, y: gy + gh / 2 }, '#3ddc91', 3, true); crates.forEach(c => c.wait <= 0 && md(c, c.kind === 'health' ? '#ff8fb0' : '#9fd4ff', 2));
  // golden peaches close by show as small gold dots (only nearby ones, so it's still a hunt)
  for (const d of drops) { mm.fillStyle = '#8be08b'; mm.beginPath(); mm.arc(X(d.x), Y(d.y), 2.2, 0, 7); mm.fill(); }
  // Fresh Coat body shops: a purple square with a light edge, always shown
  for (const b of shops) { mm.fillStyle = '#9b59d0'; mm.strokeStyle = '#f3e8ff'; mm.lineWidth = 1; mm.fillRect(X(b.x) - 3, Y(b.y) - 3, 6, 6); mm.strokeRect(X(b.x) - 3, Y(b.y) - 3, 6, 6); }
  // businesses: a white $ for sale, a green one once Jo owns it
  mm.font = 'bold 9px system-ui'; mm.textAlign = 'center';
  for (const { p, i } of nearbyProps(player.x, player.y)) { mm.fillStyle = propsOwned.has(i) ? '#3ddc91' : '#ffffff'; mm.fillText('$', X(p.x), Y(p.y) + 3); }
  for (const s of lotSlots) { mm.fillStyle = '#ffc24788'; mm.fillRect(X(s.x) - 1.5, Y(s.y) - 1.5, 3, 3); } // Jo's parking spots
  // time-trial flags: a little checkered square; the next checkpoint during a run
  if (!trialOn()) for (const co of courses) { const x = X(co.start.x), y = Y(co.start.y); if (x < -4 || y < -4 || x > 154 || y > 154) continue; for (let i = 0; i < 4; i++) { mm.fillStyle = (i === 0 || i === 3) ? '#fff' : '#111'; mm.fillRect(x - 4 + (i & 1) * 4, y - 4 + (i >> 1) * 4, 4, 4); } }
  // the export yard: an orange box with a dark middle, kept on the edge of the map
  { const x = Math.max(5, Math.min(145, X(yard.x))), y = Math.max(5, Math.min(145, Y(yard.y))); mm.fillStyle = '#ff8a2a'; mm.fillRect(x - 4, y - 4, 8, 8); mm.fillStyle = '#16242a'; mm.fillRect(x - 2, y - 2, 4, 4); }
  { const tg = trialGoal(); if (tg) md(tg, '#36e3ff', 4.5, true); }
  { const g = encounterTarget(); if (g) md(g, '#2f8cff', 3.5, true); } // a street encounter
  // stunt ramps: a small arrow pointing the way to hit them, dimmed once cleared
  for (const { k, i } of nearbyKickers(player.x, player.y)) {
    const x = X(k.x), y = Y(k.y), ang = Math.atan2(Y(k.y + k.dy) - y, X(k.x + k.dx) - x);
    mm.fillStyle = rampDone.has(i) ? '#f2c21b77' : '#f2c21b'; mm.beginPath(); mm.moveTo(x + Math.cos(ang) * 4, y + Math.sin(ang) * 4); mm.lineTo(x + Math.cos(ang + 2.4) * 3.5, y + Math.sin(ang + 2.4) * 3.5); mm.lineTo(x + Math.cos(ang - 2.4) * 3.5, y + Math.sin(ang - 2.4) * 3.5); mm.fill();
  }
  for (const p of nearbyPeaches(player.x, player.y)) { mm.fillStyle = '#ffb347'; mm.beginPath(); mm.arc(X(p.x), Y(p.y), 2.6, 0, 7); mm.fill(); }
  cops.forEach(c => md(c, '#ff4d42', 3)); S.offers.forEach(o => md(o, KIND_COLOR[o.kind as keyof typeof KIND_COLOR], 4, true)); if (job) md(job, S.mission ? KIND_COLOR[S.mission.kind as keyof typeof KIND_COLOR] : '#ffc247', 5, true); if (S.wp) md(S.wp, '#ff5ad1', 4, true); md(player, '#fff', 3);
  // colour-blind mode: a letter on each job marker too
  if (colorblind()) {
    mm.font = 'bold 8px system-ui'; mm.textAlign = 'center'; mm.textBaseline = 'middle'; mm.fillStyle = '#000';
    const letter = (o: { x: number; y: number }, k: string) => { const x = Math.max(4, Math.min(146, X(o.x))), y = Math.max(4, Math.min(146, Y(o.y))); mm.fillText(KIND_LETTER[k] || '', x, y + .5); };
    if (job && S.mission) letter(job, S.mission.kind); else S.offers.forEach(o => letter(o, o.kind));
  }
  mm.strokeStyle = '#fff'; mm.lineWidth = 2; mm.beginPath(); mm.moveTo(75, 75); mm.lineTo(75 + Math.cos(a) * 10, 75 + Math.sin(a) * 10); mm.stroke();
}
