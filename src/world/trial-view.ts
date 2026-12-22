// What the time trials look like: a checkered flag on a pole at each course start, a cyan ring standing
// over the next checkpoint, the see-through ghost car replaying the best run, and the clock at the top.
import * as T from 'three';
import { S } from '../state';
import { scene } from '../core/scene';
import { heightAt } from './roadgraph';
import { terrainH } from './terrain';
import { carMesh } from '../vehicles/car-mesh';
import { mkCar } from '../vehicles/traffic';
import { courses, records, trial, trialOn, GHOST_DT, fmt, MEDALS, medalFor } from '../missions/trials';

let flags: T.Group[] = [], ring: T.Mesh, ghost: T.Object3D | null = null, hud: HTMLDivElement, shown = '';

function checker() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 40; const g = c.getContext('2d')!;
  for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) & 1 ? '#111' : '#f4f4f4'; g.fillRect(x * 8, y * 8, 8, 8); }
  const t = new T.CanvasTexture(c); t.magFilter = T.NearestFilter; t.colorSpace = T.SRGBColorSpace; return t;
}

export function initTrialView() {
  const poleM = new T.MeshStandardMaterial({ color: '#c9ced3', metalness: .6, roughness: .4 });
  const flagM = new T.MeshBasicMaterial({ map: checker(), side: T.DoubleSide });
  for (const co of courses) {
    const g = new T.Group(), pole = new T.Mesh(new T.CylinderGeometry(1.4, 1.6, 56, 8), poleM); pole.position.y = 28; g.add(pole);
    const flag = new T.Mesh(new T.PlaneGeometry(30, 18), flagM); flag.geometry.translate(15, 0, 0); flag.position.set(0, 46, 0); g.add(flag); g.userData.flag = flag;
    // the pole stands at the roadside, to the right of the way the course starts
    const sx = co.start.x + Math.cos(co.a + Math.PI / 2) * 30, sy = co.start.y + Math.sin(co.a + Math.PI / 2) * 30;
    g.position.set(sx, Math.max(terrainH(sx, sy), heightAt(co.start.x, co.start.y, 0)), sy); g.rotation.y = -co.a; scene.add(g); flags.push(g);
  }
  ring = new T.Mesh(new T.TorusGeometry(36, 2.6, 8, 48), new T.MeshBasicMaterial({ color: '#36e3ff', transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
  ring.visible = false; scene.add(ring);
  hud = document.createElement('div'); hud.id = 'trial'; hud.hidden = true; document.body.appendChild(hud);
}

function makeGhost() {
  const m = carMesh(mkCar(0, 0, 0, '#36e3ff', 'ghost', 'sports'));
  m.remove(m.children[1]); m.remove(m.children[0]); // no shadow blob or headlight beam
  const gm = new T.MeshBasicMaterial({ color: '#7df4ff', transparent: true, opacity: .32, depthWrite: false });
  m.traverse(o => { if ((o as T.Mesh).isMesh) (o as T.Mesh).material = gm; });
  m.visible = false; scene.add(m); return m;
}

/** The ghost's place at time t of the saved run, between samples. */
function ghostAt(g: number[], t: number) {
  const n = g.length / 3; if (n < 2) return null;
  const f = Math.min(n - 1.001, t / GHOST_DT), i = Math.floor(f), k = f - i, j = i * 3;
  let da = g[j + 5] - g[j + 2]; da = Math.atan2(Math.sin(da), Math.cos(da));
  return { x: g[j] + (g[j + 3] - g[j]) * k, y: g[j + 1] + (g[j + 4] - g[j + 1]) * k, a: g[j + 2] + da * k, done: t / GHOST_DT >= n - 1 };
}

/** Per frame. */
export function drawTrials(now: number) {
  for (const f of flags) { f.visible = !trialOn(); const fl = f.userData.flag as T.Mesh; fl.rotation.y = Math.sin(now / 300) * .25; }
  const on = trialOn(), co = on ? courses[trial.on] : null, g = co && trial.count <= 0 ? co.checks[trial.i] : null;
  ring.visible = !!g;
  if (g) {
    const nx = co!.checks[trial.i + 1] || g, prev = trial.i ? co!.checks[trial.i - 1] : co!.start;
    ring.position.set(g.x, heightAt(g.x, g.y, g.layer) + 32, g.y);
    ring.rotation.set(0, Math.atan2((nx === g ? g.x - prev.x : nx.x - g.x), (nx === g ? g.y - prev.y : nx.y - g.y)), 0);
    ring.scale.setScalar(1 + Math.sin(now / 200) * .08);
    (ring.material as T.MeshBasicMaterial).color.set(trial.i === co!.checks.length - 1 ? '#ffd84a' : '#36e3ff');
  }
  // the ghost of the best run, from the moment the clock starts
  const r = on ? records[trial.on] : null, gp = r && trial.count <= 0 ? ghostAt(r.ghost, trial.t) : null;
  if (gp && !ghost) ghost = makeGhost();
  if (ghost) { ghost.visible = !!gp && !gp.done; if (gp) { ghost.position.set(gp.x, heightAt(gp.x, gp.y, 0) + .3, gp.y); ghost.rotation.y = -gp.a; } }
  // the clock
  let txt = '';
  if (on) {
    const m = medalFor(co!, trial.t), next = [co!.medals[2], co!.medals[1], co!.medals[0]].find(x => trial.t <= x);
    txt = trial.count > 0 ? `<b>${co!.name}</b> get ready` : `<b>${fmt(trial.t)}</b> <span>${trial.i}/${co!.checks.length}</span>${next ? ` <i>${MEDALS[m]} ${fmt(next)}</i>` : ' <i>no medal</i>'}${r ? ` <small>best ${fmt(r.best)}</small>` : ''}`;
  }
  if (txt !== shown) { shown = txt; hud.hidden = !txt; hud.innerHTML = txt; }
}

/** For ?test: whether the ghost car is showing, and where. */
export const ghostInfo = () => ({ visible: !!ghost?.visible, x: ghost?.position.x || 0, y: ghost?.position.z || 0, flags: flags.map(f => [Math.round(f.position.x), Math.round(f.position.y), Math.round(f.position.z), f.visible, !!f.parent]) });
