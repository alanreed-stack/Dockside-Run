// Blood on the pavement where someone was shot or run down. Flat dark-red splats that soak in and fade
// after about half a minute, so the street never fills up. Mature rating: hits leave a mark, but no gore.
import * as T from 'three';
import { S } from '../state';
import { scene } from '../core/scene';
import { heightAt } from '../world/roadgraph';

const MAX = 24, LIFE = 30;
let pool: T.Mesh[] = [];

function splatTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  // one main blot and a few droplets, soft at the edges
  const blot = (x: number, y: number, r: number) => {
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(.7, 'rgba(255,255,255,.9)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  };
  blot(32, 32, 20);
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + .3, d = 18 + (i % 3) * 5; blot(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 3 + (i % 2) * 2); }
  const t = new T.CanvasTexture(c); return t;
}

/** Adds a splat at (x, y). */
export function addSplat(x: number, y: number, size = 1) {
  S.splats.push({ x, y, a: Math.random() * 6.28, r: (9 + Math.random() * 5) * size, t: LIFE });
  if (S.splats.length > MAX) S.splats.shift();
}

export function initBlood() {
  const tex = splatTex(), geo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  pool = Array.from({ length: MAX }, () => {
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: tex, color: '#5a0a0a', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.visible = false; m.renderOrder = 1; scene.add(m); return m;
  });
}

export function updateBlood(dt: number) {
  for (const s of S.splats) s.t -= dt; S.splats = S.splats.filter(s => s.t > 0);
  pool.forEach((m, i) => {
    const s = S.splats[i]; m.visible = !!s; if (!s) return;
    const grow = Math.min(1, (LIFE - s.t) / .6); // spreads out over the first moment
    m.position.set(s.x, heightAt(s.x, s.y, 0) + .25, s.y); m.rotation.y = s.a; m.scale.setScalar(s.r * (.5 + .5 * grow));
    (m.material as T.MeshBasicMaterial).opacity = Math.min(.85, s.t / 6);
  });
}
