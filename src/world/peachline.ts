// The Peachline Tower: the tallest tower near Downtown, crowned with a giant glowing peach and a vertical
// PEACHLINE sign on its street face. It is where Act 3's heist happens. The tower itself is the ordinary
// procedural tower for its lot (never a kit model), so its roof height is exactly the lot's height.
import * as T from 'three';
import D from '../../data/districts.json';
import { scene } from '../core/scene';
import { canvasTex, mat, box } from '../core/materials';
import { addGlow } from '../core/look';
import { lots, Lot } from './lots';

let picked: Lot | null | undefined;

/** The tower's lot (picked once, after the lots are planned). */
export function peachLot(): Lot | null {
  if (picked !== undefined) return picked;
  const s = D.seeds.find(s => s.id === 'downtown')!;
  let best: Lot | null = null;
  for (const l of lots) if (!l.pitched && Math.hypot(l.cx - s.x, l.cy - s.y) < 650 && (!best || l.h > best.h)) best = l;
  return picked = best;
}

/** A point on the sidewalk in front of the tower's street face, out by `out`. */
export function peachDoor(out = 10) { // (also a ?test hook for screenshots)
  const l = peachLot()!, c = Math.cos(l.rot), s = Math.sin(l.rot), k = -l.side * (l.d / 2 + out);
  return { x: l.cx - s * k, y: l.cy + c * k };
}

export function buildPeachline() {
  const l = peachLot(); if (!l) return;
  const top = l.base + l.h, g = new T.Group(); g.position.set(l.cx, top, l.cy); g.rotation.y = -l.rot;
  // the peach: a faceted sphere, slightly squashed, with a crease, a stem and a leaf
  const peachM = addGlow(new T.MeshStandardMaterial({ color: '#ff9a5c', emissive: '#ff7a3c', roughness: .5, flatShading: true }), .15, 1.4);
  const r = Math.min(l.w, l.d) * .32, peach = new T.Mesh(new T.IcosahedronGeometry(r, 2), peachM);
  peach.scale.set(1, .92, 1); peach.position.y = r * 1.05; g.add(peach);
  const crease = new T.Mesh(new T.TorusGeometry(r * .98, r * .05, 6, 24, Math.PI), mat('#e2683a', .6)); crease.position.y = r * 1.05; crease.rotation.y = Math.PI / 2; g.add(crease);
  box(g, r * .1, r * .4, r * .1, 0, r * 2.1, 0, '#5a3a22');
  const leaf = box(g, r * .7, r * .08, r * .32, r * .35, r * 2.12, 0, mat('#4caf50', .6)); leaf.rotation.z = .35;
  box(g, l.w * .7, 6, l.d * .7, 0, 3, 0, '#2a2d33'); // plinth the peach sits on
  // vertical sign on the street face
  const tex = canvasTex(128, 640, x => {
    x.fillStyle = '#1c1410'; x.fillRect(0, 0, 128, 640); x.strokeStyle = '#ffb36b'; x.lineWidth = 6; x.strokeRect(6, 6, 116, 628);
    x.fillStyle = '#ffb36b'; x.font = 'bold 66px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    [...'PEACHLINE'].forEach((ch, i) => x.fillText(ch, 64, 46 + i * 68));
  });
  const signM = addGlow(new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', roughness: .6 }), .25, 1.8);
  const sh = Math.min(l.h * .45, 160), sign = new T.Mesh(new T.PlaneGeometry(sh / 5, sh), signM);
  sign.position.set(l.w * .38, -l.h * .35, -l.side * (l.d / 2 + 1.5)); if (l.side > 0) sign.rotation.y = Math.PI; g.add(sign);
  scene.add(g);
}
