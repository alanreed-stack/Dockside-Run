// Generates data/roads.json: a hand-shaped road graph for the stylized Atlanta map.
// Not the real street map. Run with: npm run roads
import fs from 'fs';
const D = JSON.parse(fs.readFileSync(new URL('../data/districts.json', import.meta.url)));
const { w: W, grid: SP } = D.world;
const HW = D.highway;

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const jit = a => (rnd() * 2 - 1) * a;
const district = (x, y) => {
  if (y > D.airportY) return 'airport';
  let best = null, bd = 1e18;
  for (const s of D.seeds) { const d = (s.x - x) ** 2 + (s.y - y) ** 2; if (d < bd) { bd = d; best = s.id; } }
  return best;
};
const nearZone = (x, y, m) => D.zones.some(z => z.id !== 'airport' && x > z.rect[0] - m && x < z.rect[0] + z.rect[2] + m && y > z.rect[1] - m && y < z.rect[1] + z.rect[3] + m);

const nodes = [], edges = [];
const node = (x, y, deck = 0) => { nodes.push({ x, y, deck }); return nodes.length - 1; };
const edge = (a, b, lanes, kind) => { edges.push({ a, b, lanes, kind }); return edges.length - 1; };

// 1. base grid, jittered by district
const COLS = Math.round((W - SP / 2) / SP) + 1, ROWS = Math.round((D.airportY - SP / 2) / SP) + 1; // 11 x 17
const g = [];
for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
  let x = SP / 2 + i * SP, y = SP / 2 + j * SP;
  const dist = district(x, y), edgeX = i === 0 || i === COLS - 1, edgeY = j === 0 || j === ROWS - 1;
  let a = dist === 'buckhead' ? 70 : 14;
  if (nearZone(x, y, 30)) a = Math.min(a, 8);
  if (i === 5) x = 2200 + 150 * Math.sin(y / 1300); // the main north-south avenue
  else if (i === 6 || i === 7) { x += jit(6); y += edgeY ? 0 : jit(8); }
  else { if (!edgeX) x += jit(a); if (!edgeY) y += jit(a); }
  g[j * COLS + i] = node(Math.round(x), Math.round(y));
}
const id = (i, j) => g[j * COLS + i];
const removed = new Set([id(8, 5)]); // park centre
const skip = new Set([`v2,14`]); // rail yard interior
for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
  if (i < COLS - 1 && !removed.has(id(i, j)) && !removed.has(id(i + 1, j))) { const k = edge(id(i, j), id(i + 1, j), j === 8 ? 4 : 2, j === 8 ? 'avenue' : 'street'); if (i === 6) edges[k].keep = true; }
  if (j < ROWS - 1 && !removed.has(id(i, j)) && !removed.has(id(i, j + 1)) && !skip.has(`v${i},${j}`)) edge(id(i, j), id(i, j + 1), i === 5 ? 4 : 2, i === 5 ? 'avenue' : 'street');
}

// 2. thin out Buckhead (keep everything connected and no dead ends)
const deg = n => edges.filter(e => e && (e.a === n || e.b === n)).length;
const connected = () => {
  const adj = new Map(); for (const e of edges) if (e && e.kind !== 'trail') { (adj.get(e.a) || adj.set(e.a, []).get(e.a)).push(e.b); (adj.get(e.b) || adj.set(e.b, []).get(e.b)).push(e.a); }
  const start = edges.find(e => e).a, seen = new Set([start]), q = [start];
  while (q.length) for (const m of adj.get(q.pop()) || []) if (!seen.has(m)) { seen.add(m); q.push(m); }
  return seen.size === adj.size;
};
edges.forEach((e, k) => {
  const A = nodes[e.a], B = nodes[e.b];
  if (e.kind !== 'street' || e.keep || district(A.x, A.y) !== 'buckhead' || district(B.x, B.y) !== 'buckhead' || rnd() > .28) return;
  edges[k] = null;
  if (deg(e.a) < 2 || deg(e.b) < 2 || !connected()) edges[k] = e;
});
for (let k = edges.length - 1; k >= 0; k--) if (!edges[k]) edges.splice(k, 1);

// 3. winding Buckhead roads: split each edge in three with sideways bends
for (const e of [...edges]) {
  const A = nodes[e.a], B = nodes[e.b];
  if (e.kind !== 'street' || e.keep || district((A.x + B.x) / 2, (A.y + B.y) / 2) !== 'buckhead') continue;
  const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  const o1 = jit(45), o2 = jit(45);
  const m1 = node(Math.round(A.x + dx / 3 + nx * o1), Math.round(A.y + dy / 3 + ny * o1));
  const m2 = node(Math.round(A.x + dx * 2 / 3 + nx * o2), Math.round(A.y + dy * 2 / 3 + ny * o2));
  const b = e.b; e.b = m1; edge(m1, m2, 2, 'street'); edge(m2, b, 2, 'street');
}

// 4. split a row edge under the highway to land a ramp
function splitRow(j, x) {
  const k = edges.findIndex(e => e.a === id(6, j) && e.b === id(7, j));
  const e = edges[k], A = nodes[e.a], B = nodes[e.b], t = (x - A.x) / (B.x - A.x);
  const n = node(x, Math.round(A.y + (B.y - A.y) * t)); const b = e.b; e.b = n; edge(n, b, e.lanes, e.kind); return n;
}

// 5. the Connector: elevated highway with ramps
const hw = new Map();
let prev = -1;
for (let y = HW.y0; y <= HW.y1; y += HW.step) { const n = node(HW.x, y, 1); hw.set(y, n); if (prev >= 0) edge(prev, n, 6, 'highway'); prev = n; }
edge(splitRow(1, HW.x), hw.get(HW.y0), 2, 'ramp');
edge(splitRow(ROWS - 1, HW.x), hw.get(HW.y1), 2, 'ramp');
// on-ramps all on the west side, so they fit between the highway and the next street
for (const [side, j, dir] of [[-1, 8, -1], [-1, 5, 1], [-1, 10, -1], [-1, 12, 1]]) {
  const x = HW.x + side * 122, foot = splitRow(j, x), fy = nodes[foot].y;
  const topY = Math.round((fy + dir * 500) / HW.step) * HW.step;
  const top = node(x, topY, 1);
  edge(foot, top, 2, "ramp"); edge(top, hw.get(topY + dir * 200), 2, "link");
}

// 6. the BeltLine-style rail trail (walk only)
prev = -1;
for (let y = 2700; y <= 4600; y += 100) { const n = node(Math.round(3200 + 50 * Math.sin(y / 450)), y); if (prev >= 0) edge(prev, n, 0, 'trail'); prev = n; }

if (!connected()) throw new Error('road graph is not connected');
const out = { note: 'Generated by scripts/make-roads.mjs. Stylized, not the real street map.', nodes: nodes.map(n => n.deck ? [n.x, n.y, 1] : [n.x, n.y]), edges: edges.map(e => [e.a, e.b, e.lanes, e.kind]) };
fs.writeFileSync(new URL('../data/roads.json', import.meta.url), JSON.stringify(out));
console.log(`roads.json: ${nodes.length} nodes, ${edges.length} edges`);
