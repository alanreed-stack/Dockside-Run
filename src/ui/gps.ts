// GPS: the driving route to wherever Jo is headed (the current job's marker, or else the pin dropped on the
// phone map), worked out on the road graph and drawn on the minimap with the distance left.
// The route is redone when the target changes, when Jo strays off it, and every couple of seconds.
import { S } from '../state';
import { nodes, nearestNode, route } from '../world/roadgraph';
import { ride } from '../vehicles/train';
import { trialGoal } from '../missions/trials';
import { exportTarget } from '../missions/exports';

const NEAR = 160, REDO = 2, OFF_ROUTE = 140;
/** pts: the route as world points from Jo to the target; miles: how far along the roads. */
export const gps = { pts: [] as { x: number; y: number }[], miles: 0, target: null as { x: number; y: number } | null, redone: 0 };
let at = 0, key = '';

/** Where the route goes: the job's marker first, then the map pin. */
export function gpsTarget() { return trialGoal() || S.job || S.wp || exportTarget() || null; }

const segDist = (p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) => {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
};

function offRoute() {
  const p = S.player, q = gps.pts; if (q.length < 2) return true;
  let d = Infinity; for (let i = 0; i + 1 < q.length && i < 6; i++) d = Math.min(d, segDist(p, q[i], q[i + 1]));
  return d > OFF_ROUTE;
}

function rebuild(t: { x: number; y: number }) {
  const p = S.player, from = nearestNode(p.x, p.y, p.layer || 0), to = nearestNode(t.x, t.y, (t as any).layer || 0);
  const ids = route(from, to), pts = ids.map(i => ({ x: nodes[i].x, y: nodes[i].y }));
  // trim a first node that is behind Jo, and a last one past the target
  if (pts.length > 1 && Math.hypot(pts[1].x - p.x, pts[1].y - p.y) < Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)) pts.shift();
  if (pts.length > 1) { const n = pts.length; if (Math.hypot(pts[n - 2].x - t.x, pts[n - 2].y - t.y) < Math.hypot(pts[n - 2].x - pts[n - 1].x, pts[n - 2].y - pts[n - 1].y)) pts.pop(); }
  gps.pts = [{ x: p.x, y: p.y }, ...pts, { x: t.x, y: t.y }]; gps.redone++;
}

/** Per minimap frame (with the real time in seconds): keeps the route fresh. */
export function tickGps(now: number) {
  const t = gpsTarget(), p = S.player;
  if (!t || ride.on || Math.hypot(t.x - p.x, t.y - p.y) < NEAR) { gps.pts = []; gps.miles = 0; gps.target = null; key = ''; return; }
  const k = `${Math.round(t.x)},${Math.round(t.y)}`;
  if (k !== key || now - at > REDO || offRoute()) { key = k; at = now; gps.target = t; rebuild(t); }
  else gps.pts[0] = { x: p.x, y: p.y };
  let len = 0; for (let i = 0; i + 1 < gps.pts.length; i++) len += Math.hypot(gps.pts[i + 1].x - gps.pts[i].x, gps.pts[i + 1].y - gps.pts[i].y);
  gps.miles = len / 10 / 1609.34;
}

/** Draws the route under the markers: a dark casing with the colour on top, and the miles left in a corner. */
export function drawGps(mm: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, color: string) {
  const q = gps.pts; if (q.length < 2) return;
  mm.lineJoin = 'round'; mm.lineCap = 'round';
  for (const [w, c] of [[5, '#0b1418cc'], [2.6, color]] as [number, string][]) {
    mm.strokeStyle = c; mm.lineWidth = w; mm.beginPath(); mm.moveTo(X(q[0].x), Y(q[0].y));
    for (let i = 1; i < q.length; i++) mm.lineTo(X(q[i].x), Y(q[i].y));
    mm.stroke();
  }
  const label = gps.miles < .1 ? `${Math.round(gps.miles * 5280 / 10) * 10} ft` : `${gps.miles.toFixed(1)} mi`;
  mm.font = 'bold 10px system-ui'; mm.textAlign = 'left'; mm.textBaseline = 'alphabetic';
  const w = mm.measureText(label).width + 8; mm.fillStyle = '#0b1418cc'; mm.fillRect(4, 132, w, 14);
  mm.fillStyle = color; mm.fillText(label, 8, 143);
}
