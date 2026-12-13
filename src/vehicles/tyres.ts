// Skid marks and tyre smoke for the player's car.
import * as T from 'three';
import { S, keys } from '../state';
import { scene } from '../core/scene';
import { puffTex } from '../core/materials';
import { heightAt } from '../world/roadgraph';

let skids: T.InstancedMesh, puffs: T.Sprite[] = [];
let skidN = 0, puffN = 0;
const dummy = new T.Object3D();

export function initTyres() {
  const skidM = new T.MeshBasicMaterial({ color: '#0b0b0c', transparent: true, opacity: .45, depthWrite: false });
  skids = new T.InstancedMesh(new T.BoxGeometry(7, .1, 3.4), skidM, 700); skids.frustumCulled = false; scene.add(skids);
  dummy.scale.setScalar(0); dummy.updateMatrix(); for (let i = 0; i < 700; i++) skids.setMatrixAt(i, dummy.matrix);
  puffs = Array.from({ length: 40 }, () => { const p = new T.Sprite(new T.SpriteMaterial({ map: puffTex(), transparent: true, depthWrite: false, opacity: 0 })); p.userData.age = 9; scene.add(p); return p; });
}

/** Returns tyre slip from 0 to 1, which also drives the squeal sound. */
export function tyres(dt: number) {
  const c = S.player.inCar; let slip = 0;
  if (c) {
    const lat = Math.abs(-Math.sin(c.a) * c.vx + Math.cos(c.a) * c.vy), sp = Math.hypot(c.vx, c.vy);
    slip = Math.max(0, Math.min(1, (lat - 28) / 70), keys.brake && sp > 80 ? .8 : 0);
    if (slip > .15) {
      for (const z of [-10.6, 10.6]) {
        { const x = c.x - 13.5 * Math.cos(c.a) - z * Math.sin(c.a), y = c.y - 13.5 * Math.sin(c.a) + z * Math.cos(c.a); dummy.position.set(x, heightAt(x, y, c.layer || 0) + .9, y); }
        dummy.rotation.y = -Math.atan2(c.vy, c.vx); dummy.scale.setScalar(1); dummy.updateMatrix(); skids.setMatrixAt(skidN++ % 700, dummy.matrix);
        if (Math.random() < .25) { const p = puffs[puffN++ % 40]; p.position.copy(dummy.position); p.position.y += 2.5; p.userData.age = 0; }
      }
      skids.instanceMatrix.needsUpdate = true;
    }
  }
  for (const p of puffs) { const a = p.userData.age += dt; p.material.opacity = Math.max(0, .55 * (1 - a / .9)); p.scale.setScalar(8 + a * 30); p.position.y += 10 * dt; }
  return slip;
}
