// Light beams over the jobs waiting on the map (one colour per kind), the beam over the active goal,
// a glowing ring for race checkpoints, and the arrow above the player pointing at the goal.
import * as T from 'three';
import { S } from '../state';
import { scene } from '../core/scene';
import { heightAt } from '../world/roadgraph';
import { terrainH } from '../world/terrain';
import { KIND_COLOR } from './missions';

const beams: T.Mesh[] = [];
let arrow: T.Group, tipM: T.MeshBasicMaterial, ring: T.Mesh, ringM: T.MeshBasicMaterial;
const geo = new T.CylinderGeometry(18, 18, 600, 24, 1, true);

function beam(i: number) {
  if (!beams[i]) {
    const m = new T.MeshBasicMaterial({ transparent: true, opacity: .28, side: T.DoubleSide, depthWrite: false, fog: false, blending: T.AdditiveBlending });
    beams[i] = new T.Mesh(geo, m); scene.add(beams[i]);
  }
  return beams[i];
}

export function initMarker() {
  tipM = new T.MeshBasicMaterial({ color: '#ffc247' });
  arrow = new T.Group(); { const tip = new T.Mesh(new T.ConeGeometry(3, 8, 4), tipM); tip.rotation.x = Math.PI / 2; arrow.add(tip); } scene.add(arrow);
  ringM = new T.MeshBasicMaterial({ color: '#ff5fa0', transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false, fog: false });
  ring = new T.Mesh(new T.TorusGeometry(34, 2.4, 8, 48), ringM); scene.add(ring);
}

export function drawMarker(now: number) {
  const { player, mission } = S, inCar = player.inCar, pulse = 1 + Math.sin(now / 200) * .12;
  const spots: { x: number; y: number; c: string }[] = mission
    ? (S.job ? [{ x: S.job.x, y: S.job.y, c: KIND_COLOR[mission.kind as keyof typeof KIND_COLOR] }] : [])
    : S.offers.map(o => ({ x: o.x, y: o.y, c: KIND_COLOR[o.kind as keyof typeof KIND_COLOR] }));
  if (S.wp) spots.push({ x: S.wp.x, y: S.wp.y, c: '#ff5ad1' });
  spots.forEach((s, i) => {
    const b = beam(i); b.visible = true; (b.material as T.MeshBasicMaterial).color.set(s.c);
    b.position.set(s.x, terrainH(s.x, s.y) + 300, s.y); b.scale.x = b.scale.z = pulse * (mission ? 1 : .8);
  });
  for (let i = spots.length; i < beams.length; i++) beams[i].visible = false;
  // race checkpoints: a ring standing across the road, facing the next one
  const g = mission?.goals[mission.i], next = mission?.goals[mission.i + 1];
  ring.visible = !!g?.ring;
  if (g?.ring) {
    ring.position.set(g.x, heightAt(g.x, g.y, 0) + 30, g.y);
    ring.rotation.set(0, next ? Math.atan2(next.x - g.x, next.y - g.y) : 0, 0); ring.scale.setScalar(pulse);
  }
  // the arrow points at the active goal, or at the nearest job when nothing is running
  let t = (S.job ? spots[0] : null) as { x: number; y: number; c: string } | null;
  if (!mission && S.wp) t = spots[spots.length - 1];
  else if (!mission) { let bd = 1e18; for (const s of spots) { const d = Math.hypot(s.x - player.x, s.y - player.y); if (d < bd) { bd = d; t = s; } } }
  arrow.visible = !!t;
  if (t) {
    arrow.position.set(player.x, heightAt(player.x, player.y, player.layer) + (inCar ? 36 : 23), player.y); arrow.lookAt(t.x, arrow.position.y, t.y); arrow.scale.setScalar(inCar ? 1 : .5);
    tipM.color.set(t.c);
  }
}
