// What combat looks like: guns in the player's hand with a laser sight, tracers, muzzle flash, impact sparks,
// target ring (flashes white on a hit) and pickup crates.
import * as T from 'three';
import { S } from '../state';
import { scene } from '../core/scene';
import { camera } from '../core/renderer';
import { mat, box, unit, puffTex } from '../core/materials';
import { heightAt } from '../world/roadgraph';
import { terrainH } from '../world/terrain';
import { solid } from '../world/collision';
import { angDiff } from '../config';

let held: (T.Group | null)[] = [], tracers: T.Mesh[] = [], flash: T.Sprite, mark: T.Mesh, crateMeshes: T.Group[] = [];
const tmpV = new T.Vector3();
let me: T.Object3D, grip: T.Group, laser: T.Mesh, dot: T.Sprite, sparks: T.Sprite[] = [];
// the rigged player's gun is drawn bigger than life so it reads from the chase camera; muzzle x per gun
const GUN_SCALE = 2.1, MUZZLE = [0, 1.6, 2.6, 5.4];

/** player is the player's person mesh; the gun is attached to its right forearm. */
export function initCombatView(player: T.Object3D) {
  me = player;
  // gunmetal with a bright amber stripe along the top, so the gun stands out against Jo's dark jacket
  const gunDark = mat('#3b4048', .3, .7), gunWood = mat('#7a4a26', .6), stripe = new T.MeshBasicMaterial({ color: '#ffb52e' });
  held = [null, [[2.2, .7, .6, .9, 0, gunDark], [.7, 1.3, .55, .1, -.8, gunDark], [2.2, .18, .62, .9, .42, stripe]],
    [[3.6, .95, .8, 1.3, 0, gunDark], [.7, 2, .6, 1.2, -1.2, gunDark], [.8, 1.3, .6, -.2, -.9, gunDark], [3.6, .2, .82, 1.3, .55, stripe]],
    [[6, .55, .55, 2.4, .15, gunDark], [2.6, .8, .8, 2, -.4, gunWood], [2.8, 1.1, .7, -1.2, -.2, gunWood], [5, .16, .57, 2.9, .5, stripe]]].map(parts => {
    if (!parts) return null; const g = new T.Group(); for (const [w, h, d, x, y, m] of parts as [number, number, number, number, number, T.Material][]) box(g, w, h, d, x, y, 0, m); return g;
  });
  grip = new T.Group(); grip.position.set(.2, -3.3, 0); grip.rotation.z = -Math.PI / 2;
  for (const g of held) if (g) { g.visible = false; grip.add(g); }
  if (me.userData.rigged) { // rigged player: held out to Jo's right at chest height, clear of the body from behind
    grip.position.set(6.5, 10, 5.2); grip.rotation.set(0, 0, 0); me.add(grip);
    for (const g of held) if (g) g.scale.setScalar(GUN_SCALE);
  } else me.userData.elbows[1].add(grip);
  // laser sight: a thin red line from the muzzle to the target (or a short way ahead)
  laser = new T.Mesh(new T.BoxGeometry(1, .3, .3).translate(.5, 0, 0), new T.MeshBasicMaterial({ color: '#ff2a1f', transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false }));
  laser.visible = false; grip.add(laser);
  dot = new T.Sprite(new T.SpriteMaterial({ map: puffTex(), color: '#ff3020', blending: T.AdditiveBlending, depthWrite: false })); dot.scale.setScalar(3.5); grip.add(dot);
  sparks = Array.from({ length: 12 }, () => { const o = new T.Sprite(new T.SpriteMaterial({ map: puffTex(), color: '#fff2b0', blending: T.AdditiveBlending, depthWrite: false })); o.visible = false; scene.add(o); return o; });
  tracers = Array.from({ length: 40 }, () => { const o = new T.Mesh(unit, new T.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: .9 })); o.visible = false; scene.add(o); return o; });
  flash = new T.Sprite(new T.SpriteMaterial({ map: puffTex(), color: '#ffc050', blending: T.AdditiveBlending, depthWrite: false })); scene.add(flash);
  mark = new T.Mesh(new T.TorusGeometry(4, .45, 6, 24), new T.MeshBasicMaterial({ color: '#ff3b2a', depthTest: false, transparent: true })); mark.renderOrder = 9; scene.add(mark);
  crateMeshes = Array.from({ length: 14 }, () => { const g = new T.Group(); scene.add(g); return g; });
}

/** Arms pose for the current weapon. */
export function pose() {
  const u = me.userData, wi = S.wi, stowed = u.riding && S.clock - S.shotAt > .6; // on the bike the gun comes out only to shoot
  for (let i = 1; i < held.length; i++) held[i].visible = i === wi && !stowed;
  if (u.rigged) {
    const f = S.fx, t = S.clock;
    u.armed = !!wi; u.twoHand = wi > 1;
    u.act = t - f.useAt < .45 ? 'use' : t - S.shoveAt < .45 ? (f.kick ? 'kick' : 'shove') : t - f.pickAt < .5 ? 'pickup' : t - f.rollAt < .7 ? 'roll'
      : t - f.jumpAt < .6 ? 'jump' : S.hurtT > 0 && !S.player.inCar ? 'hit'
      : wi && (t - S.shotAt < .22 || S.aiming) ? 'shoot' : S.crouch ? 'crouch' : f.push > .3 ? 'push' : null;
    // with a full skeleton the gun sits in her right hand (followed each frame, in her own frame so it still points ahead)
    const hand = u.hand === undefined ? (u.hand = me.getObjectByName('hand_r') || null) : u.hand;
    if (hand) { me.updateMatrixWorld(); hand.getWorldPosition(tmpV); me.worldToLocal(tmpV); grip.position.set(tmpV.x + .6, tmpV.y - .4, tmpV.z); }
    // point the gun (and its laser) at the locked target, within the auto-aim cone
    const { player, target } = S;
    grip.rotation.y = target && wi ? -angDiff(Math.atan2(target.y - player.y, target.x - player.x), player.a) : 0;
    return;
  }
  if (wi) {
    u.arms[1].rotation.z = 1.5; u.elbows[1].rotation.z = .07;
    if (wi > 1) { u.arms[0].rotation.z = 1.25; u.elbows[0].rotation.z = .55; u.arms[0].rotation.x = -.45; } else u.arms[0].rotation.x = .09;
  } else u.arms[0].rotation.x = .09;
}

export function drawCombat(now: number) {
  const { shots, target, crates } = S;
  tracers.forEach((o, i) => {
    const s = shots[i]; o.visible = !!s; if (!s) return; const dx = s.tx - s.x, dy = s.ty - s.y;
    o.position.set((s.x + s.tx) / 2, s.h, (s.y + s.ty) / 2); o.scale.set(Math.hypot(dx, dy), .35, .35); o.rotation.y = -Math.atan2(dy, dx);
  });
  const s = shots[shots.length - 1]; flash.visible = !!s; if (s) { flash.position.set(s.x, s.h, s.y); flash.scale.setScalar(9); }
  const hit = S.hitT > 0; (mark.material as T.MeshBasicMaterial).color.set(hit ? '#ffffff' : '#ff3b2a'); mark.scale.setScalar(hit ? 1.4 : 1);
  mark.visible = !!target; if (target) { mark.position.set(target.x, heightAt(target.x, target.y, (target as any).layer || 0) + (target.type ? 17 : 13), target.y); mark.lookAt(camera.position); }
  sparks.forEach((o, i) => { const k = S.sparks[i]; o.visible = !!k; if (k) { o.position.set(k.x, k.h, k.y); o.scale.setScalar(4 + (.16 - k.t) * 60); o.material.opacity = k.t / .16; } });
  drawLaser();
  crates.forEach((c, i) => {
    const g = crateMeshes[i];
    if (g.userData.kind !== c.kind) {
      g.clear(); g.userData.kind = c.kind;
      if (c.kind === 'health') { box(g, 11, 11, 11, 0, 0, 0, '#e8e6e1'); box(g, 11.4, 3, 7, 0, 0, 0, '#c8332a'); box(g, 11.4, 7, 3, 0, 0, 0, '#c8332a'); }
      else { box(g, 13, 8, 9, 0, 0, 0, '#4d5a35'); box(g, 13.4, 2, 9.4, 0, 1, 0, '#d9b24a'); }
    }
    g.visible = c.wait <= 0; g.position.set(c.x, terrainH(c.x, c.y) + 9 + Math.sin(now / 300 + i) * 1.5, c.y); g.rotation.y = now / 900;
  });
}

/** The laser sight, on foot with a gun out: faint normally, bright while aiming; stops at the target or a wall. */
function drawLaser() {
  const { player, target, wi } = S;
  dot.visible = laser.visible = !!wi && !player.inCar && !!me.userData.rigged && S.ko <= 0; if (!laser.visible) return;
  const mx = MUZZLE[wi] * GUN_SCALE; laser.position.x = mx;
  let len = 90;
  if (target) len = Math.max(4, Math.hypot(target.x - player.x, target.y - player.y) - 6 - mx);
  else { const c = Math.cos(player.a), s = Math.sin(player.a); for (let f = 12; f < 90 + 12; f += 8) if (solid(player.x + c * f, player.y + s * f, 1, player.layer)) { len = f - 12; break; } }
  laser.scale.x = Math.max(1, len); dot.position.x = mx + len; (laser.material as T.MeshBasicMaterial).opacity = S.aiming ? .9 : .4;
}
