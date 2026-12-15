// PeachRail trains: two three-car trains shuttle up and down the line, stopping at every station.
// On foot at a station's ring, E boards the train when it's in (a $5 fare); E again at any stop gets off
// at that station's street. Riding is a quick way across town, and the police can't follow you up there.
import * as T from 'three';
import { S } from '../state';
import { scene } from '../core/scene';
import { canvasTex, mat } from '../core/materials';
import { addGlow } from '../core/look';
import { RX, RY0, RY1, STATIONS, railH } from '../world/rail';
import { toast } from '../ui/hud';
import { earn } from '../missions/jobs';
import { beep } from '../audio/sound';

const VMAX = 240, ACC = 70, DWELL = 9, CAR = 52, GAP = 3;
interface Train { y: number; v: number; dir: number; next: number; dwell: number; m?: T.Group }
export const trains: Train[] = [
  { y: STATIONS[0].y, v: 0, dir: 1, next: 0, dwell: 4 },
  { y: STATIONS[STATIONS.length - 1].y, v: 0, dir: -1, next: STATIONS.length - 1, dwell: 4 },
];
export const ride = { on: null as Train | null };
const FARE = 5;
let lastPad: typeof STATIONS[0] | null = null;

function trainMesh() {
  const g = new T.Group(), side = canvasTex(256, 64, x => {
    x.fillStyle = '#eef0f2'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#ff8a4a'; x.fillRect(0, 44, 256, 8); x.fillStyle = '#c8901f'; x.fillRect(0, 52, 256, 3);
    x.fillStyle = '#1d2a36'; for (let i = 0; i < 5; i++) x.fillRect(10 + i * 50, 12, 38, 24);
    x.fillStyle = '#7b8794'; x.fillRect(118, 10, 20, 34);
  });
  const glow = new T.MeshStandardMaterial({ map: side, emissiveMap: canvasTex(256, 64, x => { x.fillStyle = '#000'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#ffe2b0'; for (let i = 0; i < 5; i++) x.fillRect(10 + i * 50, 12, 38, 24); }), emissive: 0xffffff, roughness: .4, metalness: .3 });
  addGlow(glow, 0, 1.2);
  const body = mat('#eef0f2', .4, .3), roof = mat('#9aa3ab', .5, .5);
  for (let k = 0; k < 3; k++) {
    const c = new T.Mesh(new T.BoxGeometry(12, 12, CAR), [glow, glow, roof, body, body, body]); c.position.set(0, 7.5, (k - 1) * (CAR + GAP)); g.add(c);
  }
  for (const s of [-1, 1]) { const f = new T.Mesh(new T.BoxGeometry(8, 3, .5), addGlow(new T.MeshStandardMaterial({ color: '#fff', emissive: '#fff8e0' }), .6, 3)); f.position.set(0, 8, s * (1.5 * CAR + GAP + .3)); g.add(f); }
  scene.add(g); return g;
}

const stopAt = (t: Train) => STATIONS[t.next];
/** The station a stopped train is at, or null while it's moving. */
const stoppedAt = (t: Train) => t.dwell > 0 ? stopAt(t) : null;

export function updateTrains(dt: number) {
  for (const t of trains) {
    if (t.dwell > 0) {
      if ((t.dwell -= dt) > 0) continue;
      // leave the station for the next one, turning back at the ends of the line
      if (t.next + t.dir < 0 || t.next + t.dir >= STATIONS.length) t.dir = -t.dir;
      t.next += t.dir; if (ride.on === t) toast(`Next stop: ${stopAt(t).name}`);
      continue;
    }
    const left = (stopAt(t).y - t.y) * t.dir, want = Math.min(VMAX, Math.sqrt(Math.max(0, 2 * ACC * left)));
    t.v = Math.min(want, t.v + ACC * dt);
    t.y += t.dir * Math.max(4, t.v) * dt;
    if ((stopAt(t).y - t.y) * t.dir <= 0) {
      t.y = stopAt(t).y; t.v = 0; t.dwell = DWELL; beep(880, .06);
      if (ride.on === t) toast(`${stopAt(t).name}. Press E to get off`);
    }
    t.y = Math.max(RY0, Math.min(RY1, t.y));
  }
    // a hint when Jo walks onto a station's ring
  const p = S.player, here = !ride.on && !p.inCar ? STATIONS.find(s => Math.hypot(s.pad.x - p.x, s.pad.y - p.y) < 16) : null;
  if (here && here !== lastPad) toast(`PeachRail ${here.name}: press E to ride ($5)`); lastPad = here;
  const t = ride.on; if (t) { S.player.x = RX; S.player.y = t.y; S.player.layer = 0; S.heat = Math.max(0, S.heat - dt * .25); S.bust = 0; }
}

/** E on foot: board a train that's in at this station, or get off one at its stop. Returns true if it handled the key. */
export function useTrain() {
  const p = S.player;
  if (ride.on) {
    const st = stoppedAt(ride.on); if (!st) { toast('Wait for the next stop'); return true; }
    ride.on = null; p.x = st.pad.x; p.y = st.pad.y; p.a = Math.PI; toast(`${st.name}`); return true;
  }
  if (p.inCar) return false;
  const st = STATIONS.find(s => Math.hypot(s.pad.x - p.x, s.pad.y - p.y) < 16); if (!st) return false;
  const t = trains.find(t => stoppedAt(t) === st && t.dwell > 1);
  if (!t) {
    const wait = Math.min(...trains.map(t => eta(t, st)));
    toast(`PeachRail: next train in about ${Math.max(5, Math.round(wait / 5) * 5)} s`); return true;
  }
  if (S.cash < FARE) { toast('You need $5 for the train'); return true; }
  earn(-FARE); ride.on = t; toast(`On the PeachRail. Next stop: ${STATIONS[t.next + (t.next + t.dir < 0 || t.next + t.dir >= STATIONS.length ? -t.dir : t.dir)].name}`); return true;
}

/** Rough seconds until a train reaches station st. */
function eta(t: Train, st: typeof STATIONS[0]) {
  let y = t.y, dir = t.dir, i = t.next, s = Math.max(0, t.dwell);
  for (let k = 0; k < STATIONS.length * 2; k++) {
    s += Math.abs(STATIONS[i].y - y) / (VMAX * .7); y = STATIONS[i].y;
    if (STATIONS[i] === st && k > 0 || (STATIONS[i] === st && t.dwell <= 0)) return s;
    s += DWELL; if (i + dir < 0 || i + dir >= STATIONS.length) dir = -dir; i += dir;
  }
  return s;
}

/** Moves the train meshes (and returns the camera pose while riding). */
export function drawTrains() {
  for (const t of trains) { t.m ||= trainMesh(); t.m.position.set(RX, railH(t.y), t.y); }
}

export function resetTrains() { ride.on = null; }
