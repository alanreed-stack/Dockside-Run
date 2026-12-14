// The police helicopter (4 stars and up): a code-built chopper with spinning rotors and a searchlight
// that sweeps toward the player, much brighter at night.
import * as T from 'three';
import { S } from '../state';
import { scene } from '../core/scene';
import { box, mat } from '../core/materials';
import { nightU } from '../core/look';
import { heightAt } from '../world/roadgraph';

let heli: T.Group, rotor: T.Group, tailRotor: T.Group, beacon: T.Mesh, cone: T.Mesh, disc: T.Mesh;
let lx = 0, lz = 0;

export function initHeliView() {
  heli = new T.Group(); const navy = mat('#1d2a44', .4, .5), white = mat('#e9edf2', .4, .3), glass = mat('#14202b', .05, .9);
  box(heli, 26, 11, 13, 0, 0, 0, navy); box(heli, 10, 8, 12.4, 10, 1, 0, glass); box(heli, 14, 3, 13.2, -2, -2.5, 0, white);
  box(heli, 30, 3, 3, -26, 2, 0, navy); box(heli, 5, 9, 1, -40, 6, 0, navy);
  for (const z of [-6, 6]) { box(heli, 30, 1, 1.2, 0, -9, z, '#2a2d31'); for (const x of [-7, 7]) box(heli, 1, 4, 1, x, -7, z, '#2a2d31'); }
  rotor = new T.Group(); rotor.position.set(0, 7.5, 0); heli.add(rotor); box(rotor, 70, .5, 3, 0, 0, 0, '#202326'); box(rotor, 3, .5, 70, 0, 0, 0, '#202326');
  tailRotor = new T.Group(); tailRotor.position.set(-40, 6, 1.2); heli.add(tailRotor); box(tailRotor, 12, 1.2, .3, 0, 0, 0, '#202326');
  beacon = box(heli, 2, 1.4, 2, -8, 6.5, 0, new T.MeshBasicMaterial({ color: '#ff2a1f' }));
  heli.visible = false; scene.add(heli);
  const light = { color: '#fff4d6', transparent: true, blending: T.AdditiveBlending, depthWrite: false };
  cone = new T.Mesh(new T.CylinderGeometry(.06, 1, 1, 20, 1, true).translate(0, -.5, 0), new T.MeshBasicMaterial({ ...light, side: T.DoubleSide, opacity: .1 }));
  disc = new T.Mesh(new T.CircleGeometry(1, 28), new T.MeshBasicMaterial({ ...light, opacity: .3 })); disc.rotation.x = -Math.PI / 2;
  cone.visible = disc.visible = false; scene.add(cone, disc);
}

const down = new T.Vector3(0, -1, 0), dir = new T.Vector3();

export function drawHeli(now: number, dt: number) {
  const h = S.heli; heli.visible = cone.visible = disc.visible = !!h; if (!h) return;
  const { player } = S, gy = heightAt(h.x, h.y, 0);
  heli.position.set(h.x, gy + h.h + Math.sin(now / 700) * 2, h.y); heli.rotation.set(0, -h.a, Math.sin(now / 900) * .04);
  rotor.rotation.y += dt * 28; tailRotor.rotation.z += dt * 40; beacon.visible = (now / 500 & 1) === 0;
  // the spot drifts toward the player (or where they were last seen), lagging a little
  const tx = S.searching && S.seen ? S.seen.x : player.x, tz = S.searching && S.seen ? S.seen.y : player.y, k = Math.min(1, dt * 2.5);
  lx += (tx + (S.searching ? Math.sin(now / 1300) * 80 : 0) - lx) * k; lz += (tz + (S.searching ? Math.cos(now / 1100) * 80 : 0) - lz) * k;
  if (Math.hypot(lx - h.x, lz - h.y) > 400) { lx = h.x; lz = h.y; }
  const ly = heightAt(lx, lz, player.layer) + .8, top = heli.position.clone().add(new T.Vector3(0, -6, 0));
  dir.set(lx - top.x, ly - top.y, lz - top.z); const len = dir.length(); dir.normalize();
  cone.position.copy(top); cone.quaternion.setFromUnitVectors(down, dir); cone.scale.set(20, len, 20);
  disc.position.set(lx, ly, lz); disc.scale.setScalar(22);
  const n = nightU.value; (cone.material as T.MeshBasicMaterial).opacity = .02 + n * .07; (disc.material as T.MeshBasicMaterial).opacity = .1 + n * .5;
}
