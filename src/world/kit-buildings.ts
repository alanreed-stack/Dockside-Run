// Low and mid-rise buildings from the Kenney City Kits (Commercial, Industrial, Suburban; CC0).
// Each lot outside the downtown towers gets the kit building whose shape fits it best, scaled to the
// lot and turned to face its street. Kenney's white walls and green roofs are recoloured per building
// in the shader, so one kit gives whole streets of brick, cream and painted fronts, and blue windows
// light up one by one after dark. Near the camera the models show; farther out the cheap box
// buildings drawn in buildings.ts stand in (see prop-models.ts for the near/far switch).
import { peachLot } from './peachline';
import * as T from 'three';
import { rnd } from '../config';
import { scene } from '../core/scene';
import { getModels, Model } from '../core/assets';
import { nightU } from '../core/look';
import { Lot } from './lots';
import { chunkVersion, CHUNK } from './prop-models';

export type Kit = 'commercial' | 'industrial' | 'suburban' | 'tower';

/** Wall and roof colours per district (sRGB). Walls multiply Kenney's white, roofs replace its green. */
const WALLS: Record<string, string[]> = {
  l5p: ['#f2c14e', '#5cc2b3', '#ee7b6a', '#c99ae6', '#9fd38a', '#f4ead8'],
  westend: ['#c97a5c', '#e8d6b4', '#d9b48c', '#b9c9b0', '#efe6d6', '#a86450'],
  o4w: ['#b4644e', '#c8735a', '#9e5544', '#d8c3a5', '#e4dccb'],
  industrial: ['#a65a46', '#8f949a', '#c09a76', '#b8b2a6', '#7e4a3c'],
  tower: ['#c9ccd1', '#9aa3ad', '#d8cbb4', '#7d8a98', '#e6e2da', '#b7c4cf'],
  suburban: ['#f4efe4', '#eadcbc', '#dfe7ea', '#e9d2c4', '#d5dfc6', '#f7f3ea', '#c9b59a'],
};
const ROOFS = ['#5b5f66', '#6b4c3e', '#3f4650', '#7a6a5a', '#4d5a4a'];

/** Which kit (if any) builds this lot. About half the Downtown and Midtown towers stay procedural. */
export function kitFor(l: Lot): Kit | null {
  if (l.pitched) return getModels('bld-suburban').length ? 'suburban' : null;
  if (l.h > 140) { const kit = getModels('bld-tower').length && rnd() < .5; return kit && l !== peachLot() ? 'tower' : null; } // the Peachline Tower stays procedural
  if (l.style === 7 || l.style === 8) return getModels('bld-industrial').length ? 'industrial' : null;
  return getModels('bld-commercial').length ? 'commercial' : null;
}

const frag = `
varying vec3 vKTint;varying vec3 vKRoof;varying vec3 vKWP;uniform float kNight;
float kh(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
`;

/** Clones a kit material and teaches it per-building colours and night windows. */
function kitMaterial(src: T.MeshStandardMaterial) {
  const m = src.clone() as T.MeshStandardMaterial;
  m.onBeforeCompile = s => {
    s.uniforms.kNight = nightU;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aTint;attribute vec3 aRoof;varying vec3 vKTint;varying vec3 vKRoof;varying vec3 vKWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKTint=aTint;vKRoof=aRoof;vKWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + frag)
      .replace('#include <map_fragment>', `#include <map_fragment>
vec3 kc=diffuseColor.rgb;float kmn=min(kc.r,min(kc.g,kc.b)),kmx=max(kc.r,max(kc.g,kc.b));
float kWhite=smoothstep(.45,.65,kmn)*(1.-smoothstep(.06,.16,kmx-kmn));
float kGreen=step(kc.r+.08,kc.g)*step(kc.b+.04,kc.g);
float kWin=step(kc.r+.3,kc.b)*step(kc.r,kc.g)*step(.45,kc.b)*(1.-kGreen);
diffuseColor.rgb=mix(kc,kc*vKTint,kWhite);
diffuseColor.rgb=mix(diffuseColor.rgb,vKRoof*(.6+.6*dot(kc,vec3(.3,.6,.1))),kGreen);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.12,kWin);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
vec3 kCell=floor(vKWP/vec3(9.,11.,9.));float kLit=step(.62,kh(kCell));
totalEmissiveRadiance+=kWin*kNight*mix(vec3(.01,.015,.025),vec3(1.,.7,.36)*.9,kLit);`);
  };
  m.customProgramCacheKey = () => 'kit';
  m.envMapIntensity = 1.1;
  return m;
}

const mats = new Map<T.Material, T.MeshStandardMaterial>();
const kitMat = (m: T.Material) => { let k = mats.get(m); if (!k) mats.set(m, k = kitMaterial(m as T.MeshStandardMaterial)); return k; };

interface Placed { model: Model; m: T.Matrix4; tint: T.Color; roof: T.Color; x: number; z: number }
const placed: Placed[] = [];
const lin = (hex: string) => new T.Color(hex);

/** How well a model's shape suits a lot: footprint aspect and height-to-width, lower is better. */
function fit(model: Model, w: number, d: number, h: number) {
  const s = (model.scene.userData.size ||= new T.Box3().setFromObject(model.scene).getSize(new T.Vector3())) as T.Vector3;
  return Math.abs(Math.log((w / d) / (s.x / s.z))) + .6 * Math.abs(Math.log((h / ((w + d) / 2)) / (s.y / ((s.x + s.z) / 2))));
}

/**
 * Puts a kit building on the lot. Returns the front sign spot (centre of the shop front, outward normal,
 * width and height of the ground floor) for commercial kits, so signs can be hung there.
 */
export function placeKit(l: Lot, kit: Kit) {
  const list = getModels('bld-' + kit);
  const ranked = list.map(m => [fit(m, l.w, l.d, Math.max(l.h, 40)), m] as [number, Model]).sort((a, b) => a[0] - b[0]);
  const model = ranked[Math.min(ranked.length - 1, (rnd() * 3) | 0)][1], size = model.scene.userData.size as T.Vector3;
  const kx = l.w * .92 / size.x, kz = l.d * .9 / size.z, avg = (kx + kz) / 2;
  // towers keep the lot's planned height (within reason); smaller buildings keep their own proportions
  const ky = kit === 'tower' ? Math.min(avg * 1.5, Math.max(avg * .85, l.h / size.y)) : avg;
  const side = l.side, yaw = Math.atan2(-side * l.box.s, side * l.box.c) // kit fronts face -z;
  const m = new T.Matrix4().compose(new T.Vector3(l.cx, l.base, l.cy), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw), new T.Vector3(kx, ky, kz));
  const pal = WALLS[kit === 'commercial' ? l.dist : kit] || WALLS.westend;
  placed.push({ model, m, tint: lin(pal[(rnd() * pal.length) | 0]), roof: lin(ROOFS[(rnd() * ROOFS.length) | 0]), x: l.cx, z: l.cy });
  const nx = side * l.box.s, nz = -side * l.box.c, f = size.z * kz / 2;
  return { x: l.cx + nx * f, z: l.cy + nz * f, nx, nz, w: size.x * kx, height: size.y * ky, floor: kit === 'tower' ? .3 * ky : size.y * ky * (size.y > 1.1 ? .24 : .32), base: l.base };
}

/** Builds the instanced meshes, one per model part per map chunk, as the near version of each chunk. */
export function finishKits() {
  const groups = new Map<string, Placed[]>();
  for (const p of placed) { const k = p.model.entry.file + '|' + Math.floor(p.x / CHUNK) + ',' + Math.floor(p.z / CHUNK); (groups.get(k) || groups.set(k, []).get(k)!).push(p); }
  const t = new T.Matrix4();
  for (const items of groups.values()) {
    const { model } = items[0]; model.scene.updateMatrixWorld(true);
    model.scene.traverse(o => {
      const mesh = o as T.Mesh; if (!mesh.isMesh) return;
      const g = mesh.geometry.clone(), tint = new Float32Array(items.length * 3), roof = new Float32Array(items.length * 3);
      const im = new T.InstancedMesh(g, kitMat(mesh.material as T.Material), items.length);
      items.forEach((p, n) => { im.setMatrixAt(n, t.multiplyMatrices(p.m, mesh.matrixWorld)); p.tint.toArray(tint, n * 3); p.roof.toArray(roof, n * 3); });
      g.setAttribute('aTint', new T.InstancedBufferAttribute(tint, 3)); g.setAttribute('aRoof', new T.InstancedBufferAttribute(roof, 3));
      im.computeBoundingSphere(); im.castShadow = im.receiveShadow = true;
      scene.add(im); chunkVersion(im, items[0].x, items[0].z, true);
    });
  }
  placed.length = 0;
}
