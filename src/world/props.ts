// Street furniture and trees: lamps, hydrants, benches, and the many trees Atlanta is known for.
import * as T from 'three';
import { rnd } from '../config';
import { mat, unit, cyl, lin } from '../core/materials';
import { manyChunked, Inst } from '../core/build';
import { nodes, edges, edgePoint, project, edgesNear, SIDEWALK } from './roadgraph';
import { terrainH } from './terrain';
import { trees } from './lots';
import { addGlow } from '../core/look';
import { CHUNK, propModel, placeModel, farVersion } from './prop-models';

/** Ground positions under each street lamp, for the night light pools. */
export const lampSpots: [number, number][] = [];
/** Bench seats people can sit on: x, y, the way a sitter faces (toward the road). */
export const benchSpots: [number, number, number][] = [];

export function buildProps() {
  const poles: Inst[] = [], arms: Inst[] = [], lamps: Inst[] = [], hyd: Inst[] = [], seats: Inst[] = [], trunks: Inst[] = [], leaves: Inst[] = [], bins: Inst[] = [], boxes: Inst[] = [];
  // downloaded models, placed per item as [x, y, z, rotY]; each list stays empty when its model is missing
  const lampM = propModel('lamp'), hydM = propModel('hydrant'), benchM = propModel('bench'), binM = propModel('trashcan'), boxM = propModel('utilitybox');
  const lampAt: number[][] = [], hydAt: number[][] = [], benchAt: number[][] = [], binAt: number[][] = [], boxAt: number[][] = [];
  const clearOfOthers = (self: number, x: number, y: number) => !edgesNear(x, y).some(i => i !== self && edges[i].drive && !edges[i].elevated && (() => { const p = project(edges[i], x, y); return p.s > -30 && p.s < edges[i].len + 30 && Math.abs(p.lat) < edges[i].half + 4; })());
  for (const e of edges) {
    if (!e.ground) continue;
    const A = nodes[e.a], B = nodes[e.b], rot = Math.atan2(e.dy, e.dx);
    let flip = 1;
    for (let s = A.r + 50; s < e.len - B.r - 30; s += 150) {
      flip = -flip; const lat = flip * (e.half + 5), p = edgePoint(e, s, lat); if (!clearOfOthers(e.id, p.x, p.y)) continue;
      const g = terrainH(p.x, p.y), inX = e.dy * flip, inY = -e.dx * flip; // arm reaches over the road
      poles.push([p.x, g + 31, p.y, 1.3, 62, 1.3]);
      arms.push([p.x + inX * 9, g + 61, p.y + inY * 9, 20, 2, 2, -Math.atan2(inY, inX)]);
      lamps.push([p.x + inX * 19, g + 60, p.y + inY * 19, 7, 2.5, 7]);
      if (lampM) lampAt.push([p.x, g, p.y, rnd() * 6]);
    }
    for (let s = A.r + 40 + rnd() * 150; s < e.len - B.r - 20; s += 180 + rnd() * 120) {
      const side = rnd() < .5 ? -1 : 1, p = edgePoint(e, s, side * (e.half + 3)); if (!clearOfOthers(e.id, p.x, p.y)) continue;
      const g = terrainH(p.x, p.y); hyd.push([p.x, g + 4, p.y, 2.4, 8, 2.4]); hydAt.push([p.x, g, p.y, rnd() * 6]);
      if (rnd() < .5) {
        const q = edgePoint(e, s + 30, side * (e.half + SIDEWALK - 4)), gq = terrainH(q.x, q.y), b = edgePoint(e, s + 30, side * (e.half + SIDEWALK - 1));
        seats.push([q.x, gq + 4, q.y, 18, 2, 6, -rot], [b.x, gq + 8, b.y, 18, 6, 1.5, -rot]);
        benchAt.push([(q.x + b.x) / 2, gq, (q.y + b.y) / 2, -rot + (side > 0 ? Math.PI : 0)]); // backrest away from the road
        { const c = edgePoint(e, s + 30, 0); benchSpots.push([(q.x * 2 + b.x) / 3, (q.y * 2 + b.y) / 3, Math.atan2(c.y - q.y, c.x - q.x)]); }
        const t = edgePoint(e, s + 46, side * (e.half + SIDEWALK - 3)), gt = terrainH(t.x, t.y); // a trash can beside the bench
        bins.push([t.x, gt + 4.5, t.y, 4.5, 9, 4.5]); binAt.push([t.x, gt, t.y, rnd() * 6]);
      } else if (rnd() < .3) {
        const u = edgePoint(e, s + 20, side * (e.half + SIDEWALK - 2.5)), gu = terrainH(u.x, u.y); // utility box at the back of the sidewalk
        boxes.push([u.x, gu + 6, u.y, 5, 12, 4, -rot]); boxAt.push([u.x, gu, u.y, -rot + (side > 0 ? -Math.PI / 2 : Math.PI / 2)]);
      }
    }
  }
  for (const [x, y, r] of trees) {
    const g = terrainH(x, y); trunks.push([x, g + 11, y, 2.4, 22, 2.4]);
    leaves.push([x, g + 22 + r * .75, y, r * (.95 + rnd() * .2), r * (.85 + rnd() * .25), r * (.95 + rnd() * .2), rnd() * 6]);
    if (rnd() < .7) leaves.push([x + (rnd() - .5) * r * .8, g + 22 + r * 1.2, y + (rnd() - .5) * r * .8, r * .7, r * .65, r * .7, rnd() * 6]);
  }
  const metal = mat('#4a4f54', .4, .7);
  // code shapes, chunked like the models so far chunks can show them in place of the models
  const far = (geo: T.BufferGeometry, m: T.Material, list: Inst[], hasModel: unknown, cast = true) => { const made = manyChunked(geo, m, list, cast, CHUNK); if (hasModel) farVersion(made); };
  far(cyl, metal, poles, lampM); far(unit, metal, arms, lampM);
  far(unit, addGlow(new T.MeshStandardMaterial({ color: lin('#fff1cc'), emissive: lin('#ffd890'), emissiveIntensity: 1 }), .1, 4), lamps, lampM, false);
  far(cyl, mat('#c23a2c', .4, .3), hyd, hydM); far(unit, mat('#7a5436', .7), seats, benchM);
  far(cyl, mat('#3d4246', .6, .5), bins, binM, false); far(unit, mat('#6f7a72', .6, .3), boxes, boxM, false);
  lampSpots.length = 0;
  if (lampM) {
    // the model lamp sits on a post with the light on top, so its night glow and light pool are at the post
    lampM.scene.traverse(o => { const m = (o as T.Mesh).material as T.MeshStandardMaterial; if (m && /glass|bulb/i.test(m.name)) { m.emissive = lin('#ffd890'); addGlow(m, .1, 4); } });
    placeModel(lampM, lampAt); for (const l of lampAt) lampSpots.push([l[0], l[2]]);
  } else for (const l of lamps) lampSpots.push([l[0], l[2]]);
  if (hydM) placeModel(hydM, hydAt, false);
  if (benchM) placeModel(benchM, benchAt);
  if (binM) placeModel(binM, binAt, false);
  if (boxM) placeModel(boxM, boxAt, false);
  manyChunked(cyl, mat('#5a4030'), trunks);
  manyChunked(canopyGeo(), canopyMat(), leaves);
}

/**
 * A tree crown: a lumpy low-poly ball, flat shaded, to match the faceted look of the city kit buildings.
 * Each vertex is pushed in or out by a hash of its position, so shared corners stay joined.
 */
function canopyGeo() {
  const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position as T.BufferAttribute, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const h = Math.abs(Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719) * 43758.5453) % 1;
    v.multiplyScalar(.82 + h * .3); if (v.y < 0) v.y *= .7; p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}

/** Wind on the tree crowns: x strength, y rain (storms blow harder), z time. Set each frame by tickWind. */
const windU = { value: new T.Vector3(1, 0, 0) };
export function tickWind(t: number, rain: number) { windU.value.set(1, rain, t); }

/** Leaf green that varies from tree to tree (from a hash of where the tree stands). */
function canopyMat() {
  const m = new T.MeshStandardMaterial({ color: lin('#4e7d32'), flatShading: true, roughness: .85 });
  m.onBeforeCompile = s => {
    s.uniforms.uWind = windU;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLeaf;\nuniform vec3 uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vec2 lp=instanceMatrix[3].xz;float lh=fract(sin(dot(lp,vec2(12.9898,78.233)))*43758.5453);
float lw=uWind.x*(1.+uWind.y*2.5),lt=uWind.z+lh*6.3;
transformed.xz+=vec2(sin(lt*1.3)+.4*sin(lt*3.1),cos(lt*1.1)+.3*sin(lt*2.7))*lw*.045*clamp(position.y+.6,0.,1.6);
vLeaf=mix(vec3(.8,.9,.7),vec3(1.12,1.04,.8),lh)*(.92+.16*fract(lh*7.3))*(.85+.3*clamp(position.y*.5+.5,0.,1.));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLeaf;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vLeaf;');
  };
  m.customProgramCacheKey = () => 'leaf';
  return m;
}
