// Wet-road reflections at night: each light near the camera (street lamps, shop signs, car head and
// tail lights) gets a soft streak on the ground where its mirror image would fall, stretched toward the
// camera the way lights smear on a rain-soaked street. One instanced, additive mesh, so it costs a single
// draw call; it is hidden whenever the street is dry or it is daytime.
import * as T from 'three';
import { scene } from './scene';
import { camera } from './renderer';
import { canvasTex } from './materials';
import { wetU, nightU } from './look';
import { settings } from './settings';
import { S } from '../state';
import { lampSpots } from '../world/props';
import { signSpots } from '../world/signs';
import { terrainH } from '../world/terrain';
import { heightAt, edgesNear, edges, project, SIDEWALK } from '../world/roadgraph';

/** Streets and sidewalks reflect; lawns and lots do not. */
const paved = (x: number, z: number) => edgesNear(x, z).some(id => { const e = edges[id]; if (!e.ground) return false; const p = project(e, x, z); return p.s > -e.half && p.s < e.len + e.half && Math.abs(p.lat) < e.half + SIDEWALK; });

const MAX = 320, RANGE = 750;
let mesh: T.InstancedMesh, mat: T.MeshBasicMaterial;
const d = new T.Object3D(), col = new T.Color();
const WARM = new T.Color('#ffc874'), HEAD = new T.Color('#fff3da'), TAIL = new T.Color('#ff2a14');

export function initReflections() {
  // a soft vertical smear with faint horizontal ripples
  const map = canvasTex(64, 256, x => {
    const g = x.createRadialGradient(32, 128, 2, 32, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.save(); x.translate(32, 128); x.scale(.25, 1); x.translate(-32, -128); x.fillStyle = g; x.fillRect(-100, 0, 264, 256); x.restore();
    x.globalCompositeOperation = 'destination-out';
    for (let y = 0; y < 256; y += 3) { x.fillStyle = `rgba(0,0,0,${Math.random() * .3})`; x.fillRect(0, y, 64, 1 + Math.random() * 2); }
  });
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping;
  // lifted a little and pulled toward the camera in depth, so curbs and gentle slopes do not cut the streaks
  mat = new T.MeshBasicMaterial({ map, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -60 });
  const g = new T.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
  mesh = new T.InstancedMesh(g, mat, MAX); mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = 2;
  mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  scene.add(mesh);
}

interface Src { x: number; z: number; y: number; h: number; c: T.Color; k: number; w: number }
const list: Src[] = [];

/** Every frame, after the camera has moved. */
export function updateReflections() {
  if (!mesh) return;
  const k = wetU.value * nightU.value;
  mesh.visible = k > .03; if (!mesh.visible) return;
  mat.opacity = Math.min(1, k);
  const cx = camera.position.x, cz = camera.position.z, ch = camera.position.y, r2 = RANGE * RANGE;
  list.length = 0;
  for (const [x, z] of lampSpots) { const dx = x - cx, dz = z - cz; if (dx * dx + dz * dz < r2) list.push({ x, z, y: terrainH(x, z), h: 52, c: WARM, k: .5, w: 6 }); }
  for (const s of signSpots) { const dx = s.x - cx, dz = s.z - cz; if (dx * dx + dz * dz < r2) list.push({ x: s.x, z: s.z, y: s.base, h: s.y - s.base, c: s.c, k: .4, w: s.w * .35 }); }
  for (const c of S.cars) {
    const dx = c.x - cx, dz = c.y - cz; if (dx * dx + dz * dz > r2) continue;
    // the player's own car is skipped: its lights sit right under the camera and would smear into a blob
    if (c === S.player.inCar) continue;
    const fx = Math.cos(c.a), fz = Math.sin(c.a), y = heightAt(c.x, c.y, c.layer || 0);
    list.push({ x: c.x + fx * 23, z: c.y + fz * 23, y, h: 6, c: HEAD, k: .7, w: 5 }, { x: c.x - fx * 23, z: c.y - fz * 23, y, h: 7, c: TAIL, k: .5, w: 5 });
  }
  // nearest first, so the cap drops the far ones
  const cap = settings.gfx.preset === 'low' ? 120 : MAX;
  if (list.length > cap) list.sort((a, b) => ((a.x - cx) ** 2 + (a.z - cz) ** 2) - ((b.x - cx) ** 2 + (b.z - cz) ** 2));
  let n = 0;
  for (const s of list) {
    if (n >= cap) break;
    const dx = cx - s.x, dz = cz - s.z, dist = Math.hypot(dx, dz) || 1, ux = dx / dist, uz = dz / dist;
    // the mirror image of a light at height h, seen from a camera at height ch, sits h/(h+ch) of the way from its base to the camera
    const t = dist * s.h / (s.h + Math.max(4, ch - s.y)), len = Math.max(14, Math.min(dist * .9, t * 1.6 + s.h * .6));
    const px = s.x + ux * t, pz = s.z + uz * t;
    if (!paved(px, pz)) continue;
    d.position.set(px, Math.max(s.y, terrainH(px, pz), heightAt(px, pz, 0)) + 2, pz); d.rotation.set(0, Math.atan2(ux, uz), 0); d.scale.set(s.w, 1, len); d.updateMatrix();
    mesh.setMatrixAt(n, d.matrix); col.copy(s.c).multiplyScalar(s.k); mesh.setColorAt(n, col); n++;
  }
  mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true;
}
