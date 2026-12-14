// What combat looks like: guns in the player's hand, tracers, muzzle flash, target ring and pickup crates.
import * as T from 'three';
import { S } from '../state';
import { scene } from '../core/scene';
import { camera } from '../core/renderer';
import { mat, box, unit, puffTex } from '../core/materials';
import { heightAt } from '../world/roadgraph';
import { terrainH } from '../world/terrain';
import { rightHand } from '../characters/rigged';

let held: (T.Group | null)[] = [], tracers: T.Mesh[] = [], flash: T.Sprite, mark: T.Mesh, crateMeshes: T.Group[] = [];
let me: T.Object3D;

/** player is the player's person mesh; the gun is attached to its right forearm. */
export function initCombatView(player: T.Object3D) {
  me = player;
  const gunDark = mat('#1a1c20', .35, .8), gunWood = mat('#5a3a22', .6);
  held = [null, [[2.2, .7, .6, .9, 0, gunDark], [.7, 1.3, .55, .1, -.8, gunDark]],
    [[3.6, .95, .8, 1.3, 0, gunDark], [.7, 2, .6, 1.2, -1.2, gunDark], [.8, 1.3, .6, -.2, -.9, gunDark]],
    [[6, .55, .55, 2.4, .15, gunDark], [2.6, .8, .8, 2, -.4, gunWood], [2.8, 1.1, .7, -1.2, -.2, gunWood]]].map(parts => {
    if (!parts) return null; const g = new T.Group(); for (const [w, h, d, x, y, m] of parts as [number, number, number, number, number, T.Material][]) box(g, w, h, d, x, y, 0, m); return g;
  });
  const grip = new T.Group(); grip.position.set(.2, -3.3, 0); grip.rotation.z = -Math.PI / 2;
  for (const g of held) if (g) { g.visible = false; grip.add(g); }
  if (me.userData.rigged) { // rigged player: the gun goes in the right hand bone, or at hip height if there is none
    const hand = rightHand(me); if (hand) { grip.position.set(0, 0, 0); grip.scale.setScalar(1 / hand.getWorldScale(new T.Vector3()).x); hand.add(grip); }
    else { grip.position.set(2, 10, 2); grip.rotation.set(0, 0, 0); me.add(grip); }
  } else me.userData.elbows[1].add(grip);
  tracers = Array.from({ length: 40 }, () => { const o = new T.Mesh(unit, new T.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: .9 })); o.visible = false; scene.add(o); return o; });
  flash = new T.Sprite(new T.SpriteMaterial({ map: puffTex(), color: '#ffc050', blending: T.AdditiveBlending, depthWrite: false })); scene.add(flash);
  mark = new T.Mesh(new T.TorusGeometry(4, .45, 6, 24), new T.MeshBasicMaterial({ color: '#ff3b2a', depthTest: false, transparent: true })); mark.renderOrder = 9; scene.add(mark);
  crateMeshes = Array.from({ length: 14 }, () => { const g = new T.Group(); scene.add(g); return g; });
}

/** Arms pose for the current weapon. */
export function pose() {
  const u = me.userData, wi = S.wi; for (let i = 1; i < held.length; i++) held[i].visible = i === wi;
  if (u.rigged) return;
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
  mark.visible = !!target; if (target) { mark.position.set(target.x, heightAt(target.x, target.y, (target as any).layer || 0) + (target.type ? 17 : 13), target.y); mark.lookAt(camera.position); }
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
