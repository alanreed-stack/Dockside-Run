// The crew locker room behind Big Clutch Garage: a small block building you walk into through a door on
// its north side, with rows of lockers, two benches, a mirror and a team pennant. Jo's own locker is the
// gold one; E there opens her wardrobe (ui/wardrobe.ts). While she's inside, the roof lifts off and the
// walls drop to knee height so the camera can see in.
import * as T from 'three';
import { scene } from '../core/scene';
import { canvasTex, mat, box, lin } from '../core/materials';
import { terrainH } from './terrain';
import { zone } from './districts';
import { addSolid, makeBox } from './collision';
import { S } from '../state';
import { keyName, keyOf } from '../ui/keymap';

const WALL_H = 34, T_ = 2, DOOR = 20;
export const room = { x0: 0, y0: 0, w: 0, d: 0, g: 0, spot: { x: 0, y: 0 }, door: { x: 0, y: 0 } };
let shell: T.Group, roof: T.Object3D, lamps: T.Group, cut = 0;

/** Inside the room's walls. */
export const inLocker = (x: number, y: number) => x > room.x0 + T_ && x < room.x0 + room.w - T_ && y > room.y0 + T_ && y < room.y0 + room.d - T_;
/** Close enough to Jo's gold locker to open it. */
export const atLocker = () => !S.player.inCar && Math.hypot(S.player.x - room.spot.x, S.player.y - room.spot.y) < 16;

export function buildLockerRoom() {
  const [x0, y0, w, d] = zone('lockers').rect, g = terrainH(x0 + w / 2, y0 + d / 2);
  Object.assign(room, { x0, y0, w, d, g });
  const cx = x0 + w / 2, solid = (x: number, y: number, sw: number, sd: number) => addSolid(makeBox(x, y, sw, sd, 0));
  shell = new T.Group(); scene.add(shell);
  const wallM = new T.MeshStandardMaterial({ color: lin('#cfc8b8'), roughness: .9 }), trimM = mat('#1f6e48', .7);
  // floor: grey rubber tiles
  const tiles = canvasTex(128, 128, x => {
    x.fillStyle = '#5e646a'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#545a60'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64);
    x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2; x.strokeRect(0, 0, 64, 64); x.strokeRect(64, 64, 64, 64);
  });
  tiles.repeat.set(w / 16, d / 16);
  box(scene, w, .6, d, cx, g + .3, y0 + d / 2, new T.MeshStandardMaterial({ map: tiles, roughness: .7 }));
  // walls (the north one has the doorway), with a green band round the outside
  const seg = (sx: number, sy: number, sw: number, sd: number) => {
    const b = box(shell, sw, WALL_H, sd, sx, WALL_H / 2, sy, wallM); b.receiveShadow = true;
    box(shell, sw + .4, 3, sd + .4, sx, WALL_H - 5, sy, trimM); solid(sx, sy, sw, sd);
  };
  const side = (w - DOOR) / 2;
  seg(x0 + side / 2, y0, side, T_); seg(x0 + w - side / 2, y0, side, T_); // north, either side of the door
  seg(cx, y0 + d, w, T_); seg(x0, y0 + d / 2, T_, d); seg(x0 + w, y0 + d / 2, T_, d);
  box(shell, DOOR, 8, T_, cx, WALL_H - 4, y0, wallM); // over the door
  shell.position.y = g;
  roof = box(scene, w + 4, 2, d + 4, cx, g + WALL_H + 1, y0 + d / 2, mat('#7d7a74', .9));
  room.door = { x: cx, y: y0 - 10 };
  // the sign over the door
  const signT = canvasTex(256, 48, x => { x.fillStyle = '#1f6e48'; x.fillRect(0, 0, 256, 48); x.fillStyle = '#fff'; x.font = 'bold 26px system-ui'; x.textAlign = 'center'; x.fillText('CREW LOCKERS', 128, 33); });
  box(scene, 40, 7.5, .6, cx, g + WALL_H + 6, y0 - 1.4, new T.MeshBasicMaterial({ map: signT }));

  // lockers: a row along the south wall and one along the east wall
  const steel = ['#3f6f8f', '#4c7a6a', '#6b6f78'], bodyM = mat('#2e3338', .5, .4), handleM = mat('#c9ced4', .25, .9), LW = 8.4, LD = 7, LH = 25;
  const goldM = new T.MeshStandardMaterial({ color: lin('#e0a526'), roughness: .3, metalness: .6, emissive: lin('#6a4a08'), emissiveIntensity: .4 });
  const n1 = Math.floor((w - 12) / LW), sx0 = cx - n1 * LW / 2 + LW / 2, sy = y0 + d - T_ / 2 - LD / 2;
  box(scene, n1 * LW, LH, LD, cx, g + LH / 2, sy, bodyM); solid(cx, sy, n1 * LW, LD);
  for (let i = 0; i < n1; i++) {
    const x = sx0 + i * LW, mine = i === n1 >> 1, dm = mine ? goldM : mat(steel[i % 3], .45, .5);
    box(scene, LW - .8, LH - 1.4, .5, x, g + LH / 2, sy - LD / 2 - .25, dm);
    box(scene, .6, 3, .6, x + LW / 2 - 2, g + LH / 2, sy - LD / 2 - .7, handleM);
    for (const k of [0, 1, 2]) box(scene, LW - 3, .5, .3, x, g + LH - 3 - k * 1.3, sy - LD / 2 - .55, mat('#1b1e22', .8)); // vents
    if (mine) { room.spot = { x, y: sy - LD / 2 - 9 }; lockerTag(x, g + LH - 9, sy - LD / 2 - .6); }
  }
  const n2 = Math.floor((d - 34) / LW), ex = x0 + w - T_ / 2 - LD / 2, ey0 = y0 + 16;
  box(scene, LD, LH, n2 * LW, ex, g + LH / 2, ey0 + n2 * LW / 2, bodyM); solid(ex, ey0 + n2 * LW / 2, LD, n2 * LW);
  for (let i = 0; i < n2; i++) {
    const y = ey0 + LW / 2 + i * LW;
    box(scene, .5, LH - 1.4, LW - .8, ex - LD / 2 - .25, g + LH / 2, y, mat(steel[(i + 1) % 3], .45, .5));
    box(scene, .6, 3, .6, ex - LD / 2 - .7, g + LH / 2, y - LW / 2 + 2, handleM);
  }
  // two benches down the middle
  const wood = mat('#9a6b3f', .7), legM = mat('#3a3d42', .5, .6);
  for (const bx of [cx - 18, cx + 18]) {
    const by = y0 + d - 26;
    box(scene, 24, 1.2, 5, bx, g + 4.6, by, wood);
    for (const lx of [-9, 9]) box(scene, 1, 4, 4, bx + lx, g + 2, by, legM);
    solid(bx, by, 24, 5);
  }
  // a long mirror on the west wall, and a Kudzu pennant beside it
  box(scene, .4, 14, 22, x0 + T_ / 2 + .3, g + 16, y0 + d / 2 - 4, new T.MeshStandardMaterial({ color: lin('#d6dde2'), roughness: .03, metalness: 1, envMapIntensity: 1.6 }));
  box(scene, .5, 16, 24, x0 + T_ / 2 + .1, g + 16, y0 + d / 2 - 4, mat('#2b2f34', .6));
  const flag = canvasTex(128, 64, x => {
    x.fillStyle = '#2f7d3a'; x.beginPath(); x.moveTo(0, 0); x.lineTo(128, 32); x.lineTo(0, 64); x.fill();
    x.fillStyle = '#e6c341'; x.font = 'bold 15px system-ui'; x.fillText('KUDZU', 8, 37);
  });
  const pennant = new T.Mesh(new T.PlaneGeometry(22, 11), new T.MeshStandardMaterial({ map: flag, transparent: true, alphaTest: .5, side: T.DoubleSide }));
  pennant.position.set(x0 + T_ / 2 + .6, g + 21, y0 + 12); pennant.rotation.y = Math.PI / 2; scene.add(pennant);
  // ceiling light strips; they go with the roof when it lifts
  lamps = new T.Group(); scene.add(lamps);
  const lampM = new T.MeshStandardMaterial({ color: 0xffffff, emissive: lin('#fff4dc'), emissiveIntensity: 1.2 });
  for (const ly of [y0 + d * .35, y0 + d * .7]) box(lamps, w * .6, .6, 2, cx, g + WALL_H - 2, ly, lampM);
}

/** A little "JO" name card with a peach on her locker door. */
function lockerTag(x: number, y: number, z: number) {
  const t = canvasTex(64, 32, c => {
    c.fillStyle = '#fbf3e2'; c.fillRect(0, 0, 64, 32); c.fillStyle = '#f08a4b'; c.beginPath(); c.arc(14, 16, 9, 0, 7); c.fill();
    c.fillStyle = '#3b7a3a'; c.fillRect(13, 4, 3, 5); c.fillStyle = '#222'; c.font = 'bold 15px system-ui'; c.fillText('JO', 30, 22);
  });
  const m = new T.Mesh(new T.PlaneGeometry(5, 2.5), new T.MeshBasicMaterial({ map: t })); m.position.set(x, y, z); m.rotation.y = Math.PI; scene.add(m);
}

let wasIn = false;
/** Per frame: cut the walls down and lift the roof while Jo is inside, and a hint as she walks in. */
export function tickLocker(dt: number, hint: (t: string) => void) {
  if (!shell) return;
  const p = S.player, inside = !p.inCar && (p.layer || 0) === 0 && inLocker(p.x, p.y);
  cut += ((inside ? 1 : 0) - cut) * Math.min(1, dt * 6);
  shell.scale.y = 1 - cut * .78; roof.visible = lamps.visible = cut < .5;
  if (inside && !wasIn) hint(`Crew lockers: walk up to the gold locker and press ${keyName(keyOf('use'))} to change clothes`);
  wasIn = inside;
}
