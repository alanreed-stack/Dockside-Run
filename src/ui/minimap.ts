// Top-right map: drawn from the road graph, centred on the player, north up.
import { S } from '../state';
import { nodes, edges } from '../world/roadgraph';
import { zone } from '../world/districts';
import { KIND_COLOR } from '../missions/missions';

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
  const md = (o: { x: number; y: number }, c: string, r: number, clamp = false) => {
    let x = X(o.x), y = Y(o.y);
    if (clamp) { x = Math.max(r, Math.min(150 - r, x)); y = Math.max(r, Math.min(150 - r, y)); }
    mm.fillStyle = c; mm.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const [gx, gy, gw, gh] = zone('garage').rect;
  md({ x: gx + gw / 2, y: gy + gh / 2 }, '#3ddc91', 3, true); crates.forEach(c => c.wait <= 0 && md(c, c.kind === 'health' ? '#ff8fb0' : '#9fd4ff', 2));
  cops.forEach(c => md(c, '#ff4d42', 3)); S.offers.forEach(o => md(o, KIND_COLOR[o.kind as keyof typeof KIND_COLOR], 4, true)); if (job) md(job, S.mission ? KIND_COLOR[S.mission.kind as keyof typeof KIND_COLOR] : '#ffc247', 5, true); md(player, '#fff', 3);
  mm.strokeStyle = '#fff'; mm.lineWidth = 2; mm.beginPath(); mm.moveTo(75, 75); mm.lineTo(75 + Math.cos(a) * 10, 75 + Math.sin(a) * 10); mm.stroke();
}
