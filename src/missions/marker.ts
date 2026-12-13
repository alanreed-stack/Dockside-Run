// The yellow light beam over the job location, and the arrow above the player pointing at it.
import * as T from 'three';
import { S } from '../state';
import { scene } from '../core/scene';
import { heightAt } from '../world/roadgraph';
import { terrainH } from '../world/terrain';

let beam: T.Mesh, arrow: T.Group;

export function initMarker() {
  beam = new T.Mesh(new T.CylinderGeometry(18, 18, 600, 24, 1, true), new T.MeshBasicMaterial({ color: '#ffc247', transparent: true, opacity: .28, side: T.DoubleSide, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
  scene.add(beam);
  arrow = new T.Group(); { const tip = new T.Mesh(new T.ConeGeometry(3, 8, 4), new T.MeshBasicMaterial({ color: '#ffc247' })); tip.rotation.x = Math.PI / 2; arrow.add(tip); } scene.add(arrow);
}

export function drawMarker(now: number) {
  const { job, player } = S, inCar = player.inCar;
  beam.position.set(job.x, terrainH(job.x, job.y) + 300, job.y); beam.scale.x = beam.scale.z = 1 + Math.sin(now / 200) * .12;
  arrow.position.set(player.x, heightAt(player.x, player.y, player.layer) + (inCar ? 36 : 23), player.y); arrow.lookAt(job.x, arrow.position.y, job.y); arrow.scale.setScalar(inCar ? 1 : .5);
}
