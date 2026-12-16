// Clothes and hair for the Quaternius base bodies. The free pack's people come in underwear only, so their
// clothes are painted on in the shader: a shirt or jacket, trousers or shorts and shoes, picked out by where
// each point sits on the body in its rest pose (heights of the waist, knees and ankles, how far down the arm).
// Clothed parts lose the skin's muscle normal map so they read as fabric. Hair is a separate skinned mesh
// bound to the body's own skeleton, tinted to a natural colour.
import * as T from 'three';
import { getModels, Model } from '../core/assets';
import { pick } from '../config';

export interface Outfit { shirt: string; pants: string; shoes: string; sleeve: number; shorts: boolean; hair: string; light: boolean; style?: string }

// rest-pose landmarks in the model's own metres (from the skeleton's bind pose)
const BODY = {
  female: { neck: 1.43, waist: .97, knee: .58, ankle: .115, shoulder: .17, elbow: .39, wrist: .6 },
  male: { neck: 1.46, waist: .99, knee: .59, ankle: .125, shoulder: .22, elbow: .46, wrist: .67 },
};
export const HAIR_COLORS = ['#2a1c14', '#1a1512', '#4a2f1d', '#6b4527', '#a5774a', '#c9a46a', '#7a2f1a', '#3b3b3b'];
const PANTS = ['#2a3140', '#1f2329', '#3c4a5e', '#5b4a38', '#4a4f43', '#7c7366', '#263a5c', '#151517'];
const SHOES = ['#1b1b1e', '#ece9e2', '#5a3a26', '#2d2f36', '#8a2f2a'];
const HAIRS = { female: ['buns', 'long', 'buzzedfemale', 'long'], male: ['buzzed', 'simpleparted', 'simpleparted', 'buzzed'] };

const skins = new Map<string, T.Texture>();
function lightSkin(sex: string) {
  let t = skins.get(sex);
  if (!t) { t = new T.TextureLoader().load(import.meta.env.BASE_URL + `models/people/ubc/skin-${sex}-light.jpg`); t.flipY = false; t.colorSpace = T.SRGBColorSpace; skins.set(sex, t); }
  return t;
}

export const sexOf = (m: Model) => /female/i.test(m.entry.file) ? 'female' : 'male';

/** A random everyday outfit; shirt colour from the crowd palette. */
export function randomOutfit(sex: string, shirt: string): Outfit {
  const r = Math.random();
  return { shirt, pants: pick(PANTS), shoes: pick(SHOES), sleeve: r < .45 ? 0 : r < .85 ? 1 : .5, shorts: Math.random() < .18, hair: pick(HAIR_COLORS), light: Math.random() < .5,
    style: pick(HAIRS[sex as 'female' | 'male']) + (sex === 'male' && Math.random() < .35 ? '+beard' : '') };
}

/** Paints the outfit onto one person's body (a clone of its material) and gives them hair. */
export function dress(body: T.Object3D, sex: string, o: Outfit) {
  const B = BODY[sex as 'female' | 'male'] || BODY.female;
  let skinMesh: T.SkinnedMesh | null = null;
  body.traverse(x => {
    const m = x as T.SkinnedMesh; if (!m.isSkinnedMesh) return;
    const mat = m.material as T.MeshStandardMaterial;
    if (/Superhero/i.test(mat.name)) { skinMesh = m; m.material = clothe(mat, B, o, sex); }
    else if (/Hair/i.test(mat.name)) { const c = mat.clone(); c.color.set(o.hair); m.material = c; } // eyebrows
  });
  if (skinMesh) addHair(body, skinMesh, o);
}

function addHair(body: T.Object3D, skinMesh: T.SkinnedMesh, o: Outfit) {
  for (const style of (o.style || '').split('+')) {
    const h = getModels('hair').find(x => x.entry.file.endsWith(`hair-${style}.glb`)); if (!h) continue;
    h.scene.traverse(x => {
      const src = x as T.SkinnedMesh; if (!src.isSkinnedMesh) return;
      const hm = new T.SkinnedMesh(src.geometry, (src.material as T.MeshStandardMaterial).clone());
      (hm.material as T.MeshStandardMaterial).color.set(o.hair);
      hm.castShadow = true; hm.frustumCulled = false; hm.userData.hair = true;
      // the body's own bones (matched by name) with the hair's bind-pose inverses, which carry its mesh compression
      const bones = src.skeleton.bones.map(b => (body.getObjectByName(b.name) as T.Bone) || b);
      skinMesh.parent!.add(hm); hm.bind(new T.Skeleton(bones, src.skeleton.boneInverses), skinMesh.bindMatrix);
    });
  }
}

const sleeveEnd = (B: typeof BODY.female, o: Outfit) => o.sleeve >= 1 ? B.wrist - .03 : o.sleeve > 0 ? B.elbow + .05 : B.shoulder + .1;

/** Changes an already dressed person's clothes and hair in place (the locker room's wardrobe). */
export function restyle(body: T.Object3D, sex: string, o: Outfit) {
  const B = BODY[sex as 'female' | 'male'] || BODY.female, old: T.Object3D[] = [];
  let skinMesh: T.SkinnedMesh | null = null;
  body.traverse(x => {
    const m = x as T.SkinnedMesh; if (!m.isSkinnedMesh) return;
    if (m.userData.hair) { old.push(m); return; }
    const mat = m.material as T.MeshStandardMaterial, u = mat.userData.outfit;
    if (u) {
      skinMesh = m; u.uShirt.value.set(o.shirt); u.uPants.value.set(o.pants); u.uShoes.value.set(o.shoes);
      u.uBody.value.z = o.shorts ? B.knee + .04 : B.ankle; u.uArm.value.y = sleeveEnd(B, o);
    } else if (/Hair/i.test(mat.name)) mat.color.set(o.hair);
  });
  for (const h of old) { h.parent?.remove(h); ((h as T.Mesh).material as T.Material).dispose(); }
  if (skinMesh) addHair(body, skinMesh, o);
}

function clothe(src: T.MeshStandardMaterial, B: typeof BODY.female, o: Outfit, sex: string) {
  const m = src.clone();
  if (o.light) m.map = lightSkin(sex);
  const u = {
    uShirt: { value: new T.Color(o.shirt) }, uPants: { value: new T.Color(o.pants) }, uShoes: { value: new T.Color(o.shoes) },
    uBody: { value: new T.Vector4(B.neck, B.waist, o.shorts ? B.knee + .04 : B.ankle, B.ankle) }, uArm: { value: new T.Vector2(B.shoulder, sleeveEnd(B, o)) },
  };
  m.userData.outfit = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest; uniform vec3 uShirt, uPants, uShoes; uniform vec4 uBody; uniform vec2 uArm;
float clothK; vec3 clothC;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  float ax = abs(vRest.x), y = vRest.y;
  float onArm = step(uArm.x, ax) * step(uBody.x - .2, y);
  float neckLine = uBody.x - .015 - max(vRest.z, 0.) * .25 + smoothstep(.06, .1, ax) * .14; // round neck, shoulders covered
  float waist = uBody.y + .06;
  float shirt = (1. - onArm) * step(waist, y) * step(y, neckLine) + onArm * step(ax, uArm.y);
  float pants = (1. - onArm) * step(uBody.z, y) * step(y, waist);
  float belt = pants * step(waist - .025, y);
  float shoes = step(y, uBody.w);
  clothK = clamp(shirt + pants + shoes, 0., 1.);
  clothC = shoes > .5 ? uShoes : shirt > .5 ? uShirt : belt > .5 ? uPants * .35 : uPants;
  // a soft fold shading so the fabric isn't flat paint
  float fold = .9 + .1 * sin(vRest.y * 60. + vRest.x * 20.) * sin(vRest.x * 45.);
  diffuseColor.rgb = mix(diffuseColor.rgb, clothC * fold, clothK);
}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, clothK));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .85, clothK);');
  };
  m.customProgramCacheKey = () => 'outfit';
  return m;
}
