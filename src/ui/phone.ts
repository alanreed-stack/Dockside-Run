// Jo's phone (T, or up on a controller's D-pad): a city map where a tap drops a pin, the jobs on offer,
// the crew's numbers (each one a paid favour), the Squawk feed and the car radio. The game keeps running.
import { found, PEACH_COUNT } from '../world/peaches';
import { owned as propsOwned, props, income } from '../world/properties';
import { dailyLines } from '../missions/challenges';
import { exportLines, yard } from '../missions/exports';
import { S } from '../state';
import { $ } from '../config';
import { nodes, edges } from '../world/roadgraph';
import { zone } from '../world/districts';
import { KIND_COLOR, objective, failMission } from '../missions/missions';
import { CHAPTERS, crew } from '../missions/story';
import { clock } from '../core/daylight';
import { posts, readAll } from './feed';
import { STATIONS, station, tune, nowPlaying } from '../audio/radio';
import { toast } from './hud';
import { favour, FAVOURS } from './phone-calls';
import { truckSpots, gameState } from '../world/events';
import { snapPhoto, photos } from './camera';
import { isKey } from './keymap';
import { RX, RY0, RY1, STATIONS as RAIL } from '../world/rail';

const TABS = ['Map', 'Jobs', 'Contacts', 'Squawk', 'Radio', 'Camera'] as const;
const NAMES: Record<string, string> = { courier: 'Courier job', fare: 'Fare', race: 'Street race', repo: 'Repo job', story: 'Story', contract: 'Contract' };
let tab = 0, open = false, mapC: HTMLCanvasElement, lastDraw = 0;
let bounds = { x0: 0, y0: 0, s: 1 };
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

export const phoneOpen = () => open;

export function togglePhone(on = !open) {
  open = on; $('phone').hidden = !open;
  if (open) show(tab);
}

function show(i: number) {
  tab = (i + TABS.length) % TABS.length;
  document.querySelectorAll<HTMLButtonElement>('#phone nav button').forEach((b, k) => b.classList.toggle('on', k === tab));
  if (TABS[tab] === 'Squawk') readAll();
  render(true);
}
export const phoneTab = (d: number) => open && show(tab + d);

export function initPhone() {
  const p = $('phone'); p.hidden = true;
  const nav = p.querySelector('nav')!;
  TABS.forEach((t, i) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => show(i); nav.append(b); });
  mapC = document.createElement('canvas'); mapC.width = mapC.height = 280;
  // the map's extent: the whole road graph
  const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y), x0 = Math.min(...xs) - 100, y0 = Math.min(...ys) - 100;
  bounds = { x0, y0, s: 280 / Math.max(Math.max(...xs) + 100 - x0, Math.max(...ys) + 100 - y0) };
  mapC.onclick = e => {
    const r = mapC.getBoundingClientRect(), k = 280 / r.width, x = (e.clientX - r.left) * k / bounds.s + bounds.x0, y = (e.clientY - r.top) * k / bounds.s + bounds.y0;
    S.wp = S.wp && Math.hypot(S.wp.x - x, S.wp.y - y) < 80 ? null : { x, y }; render(true);
  };
  p.addEventListener('pointerdown', e => e.stopPropagation());
  $('ping').onclick = () => { togglePhone(true); show(TABS.indexOf('Squawk')); };
  addEventListener('keydown', e => {
    if (!S.running || S.paused || e.repeat) return;
    if (isKey('phone', e.code)) togglePhone();
    else if (open && e.code.startsWith('Digit')) { const n = +e.code.slice(5); if (n >= 1 && n <= TABS.length) show(n - 1); }
  });
}

/** Redraws the open tab now and then (the map and radio change as you drive). */
export function tickPhone() {
  // reaching the pin clears it
  if (S.wp && dist(S.player, S.wp) < 60) { S.wp = null; toast('You\'re at your pin'); }
  if (!open) return;
  const now = performance.now(); if (now - lastDraw < 400) return; lastDraw = now; render(false);
}

function el(tag: string, text = '', cls = '') { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; }

function render(full: boolean) {
  const body = $('phone').querySelector('.screen')!;
  const h = Math.floor(clock.hours), m = Math.floor((clock.hours % 1) * 60);
  $('phone').querySelector('.time')!.textContent = `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  const t = TABS[tab];
  if (t === 'Map') { if (full) body.replaceChildren(mapC, el('p', `Golden peaches found: ${found.size} of ${PEACH_COUNT}. Ones close by show on the minimap.`, 'hint'), el('p', 'Today: ' + dailyLines().join(' · '), 'hint'), el('p', `Businesses: ${propsOwned.size} of ${props.length} owned${propsOwned.size ? `, making $${income()} every 2 minutes` : ''}. For-sale shops show as a white $ on the minimap.`, 'hint'), el('p', 'Tap the map to drop a pin. Tap the pin again to clear it.', 'hint')); drawMap(); return; }
  if (!full && t !== 'Radio' && t !== 'Jobs') return;
  body.replaceChildren();
  if (t === 'Jobs') {
    if (S.mission) {
      body.append(el('h4', S.mission.title), el('p', objective()));
      const q = el('button', 'Quit this job'); q.onclick = () => { failMission('You quit the job'); togglePhone(false); }; body.append(q);
    } else if (!S.offers.length) body.append(el('p', 'No jobs right now.'));
    for (const o of S.mission ? [] : S.offers) {
      const name = o.kind === 'story' ? CHAPTERS[o.story!]?.title || 'Story' : NAMES[o.kind];
      const b = el('button', `${name} · ${Math.round(dist(S.player, o) / 10)} m`, 'row'); b.style.borderLeft = `5px solid ${KIND_COLOR[o.kind as keyof typeof KIND_COLOR]}`;
      b.onclick = () => { S.wp = { x: o.x, y: o.y }; toast('Pinned on your map'); }; body.append(b);
    }
    // Mari's export list, with a button that pins the yard
    body.append(el('h4', "Mari's export list"), el('p', exportLines().join(' · ') + '. Bring one to the Dockside Exports yard (orange box on the map) and stop in it.', 'hint'));
    { const y = el('button', 'Pin the export yard', 'row'); y.onclick = () => { S.wp = { x: yard.x, y: yard.y }; toast('Pinned on your map'); }; body.append(y); }
  } else if (t === 'Contacts') {
    const have = ['Mari', ...crew(S.story)];
    for (const who of Object.keys(FAVOURS)) {
      const f = FAVOURS[who], row = el('div', '', 'contact'); row.append(el('b', who), el('span', have.includes(who) ? f.what : 'Not in your phone yet'));
      if (have.includes(who)) { const c = el('button', f.price ? `Call · $${f.price}` : 'Call'); c.onclick = () => { favour(who); render(true); }; row.append(c); }
      body.append(row);
    }
  } else if (t === 'Squawk') {
    for (const p of posts) { const r = el('div', '', 'post'); r.append(el('b', p.who), el('span', p.text), el('i', `♥ ${p.likes}`)); body.append(r); }
  } else if (t === 'Camera') {
    const b = el('button', '📸 Take a photo', 'row'); b.onclick = () => { togglePhone(false); setTimeout(snapPhoto, 60); }; body.append(b);
    body.append(el('p', 'The phone puts itself away for the shot. Photos save to your downloads, and you can post them to Squawk.', 'hint'));
    const grid = el('div', '', 'photos'); for (const src of photos) { const i = document.createElement('img'); i.src = src; grid.append(i); } body.append(grid);
    if (!photos.length) body.append(el('p', 'No photos yet.'));
  } else {
    body.append(el('p', S.player.inCar ? nowPlaying() : 'Get in a car to listen.', 'np'));
    const off = el('button', 'Off', 'row' + (station() < 0 ? ' on' : '')); off.onclick = () => { tune(-1); render(true); }; body.append(off);
    STATIONS.forEach((s, i) => { const b = el('button', `${s.freq} ${s.name} · ${s.genre}`, 'row' + (station() === i ? ' on' : '')); b.onclick = () => { tune(i); render(true); }; body.append(b); });
    body.append(el('p', 'In a car: N (or right on the D-pad) changes station.', 'hint'));
  }
}

function drawMap() {
  const g = mapC.getContext('2d')!, { x0, y0, s } = bounds, X = (x: number) => (x - x0) * s, Y = (y: number) => (y - y0) * s;
  g.fillStyle = '#16242a'; g.fillRect(0, 0, 280, 280); g.lineCap = 'round';
  for (const pass of [0, 1]) for (const e of edges) {
    if ((e.elevated ? 1 : 0) !== pass) continue; const A = nodes[e.a], B = nodes[e.b];
    g.strokeStyle = e.kind === 'trail' ? '#3f7a52' : e.elevated ? '#d08a3a' : e.kind === 'avenue' ? '#6d8590' : '#3b4d55';
    g.lineWidth = Math.max(1, e.half * 2 * s); g.beginPath(); g.moveTo(X(A.x), Y(A.y)); g.lineTo(X(B.x), Y(B.y)); g.stroke();
  }
  const dot = (o: { x: number; y: number }, c: string, r: number) => { g.fillStyle = c; g.beginPath(); g.arc(X(o.x), Y(o.y), r, 0, 7); g.fill(); };
  const [gx, gy, gw, gh] = zone('garage').rect; dot({ x: gx + gw / 2, y: gy + gh / 2 }, '#3ddc91', 4);
  g.strokeStyle = '#ff9a62'; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(X(RX), Y(RY0)); g.lineTo(X(RX), Y(RY1)); g.stroke(); g.setLineDash([]);
  RAIL.forEach(st => dot(st.pad, '#ff9a62', 3));
  truckSpots.forEach(t => dot(t, '#ffb03a', 2.5));
  if (gameState.on) { const [sx, sy] = zone('stadium').dome!; g.strokeStyle = '#ffd84a'; g.lineWidth = 2; g.beginPath(); g.arc(X(sx), Y(sy), 9, 0, 7); g.stroke(); }
  if (S.mission && S.job) dot(S.job, KIND_COLOR[S.mission.kind as keyof typeof KIND_COLOR], 5);
  else S.offers.forEach(o => dot(o, KIND_COLOR[o.kind as keyof typeof KIND_COLOR], 4));
  S.cops.forEach(c => dot(c, '#ff4d42', 2.5));
  if (S.wp) { g.fillStyle = '#ff5ad1'; g.save(); g.translate(X(S.wp.x), Y(S.wp.y)); g.rotate(Math.PI / 4); g.fillRect(-5, -5, 10, 10); g.restore(); }
  const a = S.player.inCar ? S.player.inCar.a : S.player.a, px = X(S.player.x), py = Y(S.player.y);
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(px + Math.cos(a) * 8, py + Math.sin(a) * 8); g.lineTo(px + Math.cos(a + 2.5) * 6, py + Math.sin(a + 2.5) * 6); g.lineTo(px + Math.cos(a - 2.5) * 6, py + Math.sin(a - 2.5) * 6); g.fill();
}
