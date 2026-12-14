// Asset loader for downloaded CC0 art: glTF models (Draco or meshopt compressed), PBR texture sets and HDR skies.
// Everything is listed in assets/manifest.json. A missing manifest, file or entry is not an error:
// the game falls back to the look it draws in code, so it always runs.
//
// manifest.json:
//   hdri:     { "day": "hdri/name_1k.hdr" }
//   textures: { "asphalt": { "map": "...jpg", "normal": "...jpg", "roughness": "...jpg", "ao": "...jpg", "emission": "...jpg", "size": 120 } }
//             size = world units one tile covers. "facade0".."facade13" replace the building facade styles of that index.
//   models:   { "cars": [ { "file": "models/cars/sedan.glb", "length": 46, "yaw": 0, "paint": "Body" } ] }
//             length = target length along the car (world units, 10 = 1 m), yaw = turn so it faces +x, paint = material name to recolour
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { renderer } from './renderer';

export interface TexSet { map?: T.Texture; normalMap?: T.Texture; roughnessMap?: T.Texture; aoMap?: T.Texture; emissiveMap?: T.Texture; size: number }
export interface ModelEntry { file: string; length?: number; height?: number; yaw?: number; paint?: string; axle?: 'x' | 'z' }
export interface Model { scene: T.Object3D; entry: ModelEntry }

// assets/ is Vite's public folder, so its files are served from the site root
const root = import.meta.env.BASE_URL;
const textures = new Map<string, TexSet>(), models = new Map<string, Model[]>();
export const hdris = new Map<string, T.Texture>();

const gltf = new GLTFLoader();
const texLoader = new T.TextureLoader();

async function loadModel(e: ModelEntry): Promise<Model | null> {
  try {
    const g = await gltf.loadAsync(root + e.file), s = g.scene;
    s.rotation.y = e.yaw || 0; s.updateMatrixWorld(true);
    // scale to the wanted size, centre it, and stand it on y = 0
    const box = new T.Box3().setFromObject(s), size = box.getSize(new T.Vector3());
    const k = e.length ? e.length / Math.max(size.x, size.z) : e.height ? e.height / size.y : 1;
    const wrap = new T.Group(); wrap.add(s); s.scale.multiplyScalar(k);
    s.position.set(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k);
    s.traverse(o => { if ((o as T.Mesh).isMesh) o.castShadow = o.receiveShadow = true; });
    wrap.userData.clips = g.animations; // rigged people play these (characters/rigged.ts)
    return { scene: wrap, entry: e };
  } catch (err) { console.warn('model not loaded:', e.file, err); return null; }
}

async function loadTex(file: string | undefined, srgb: boolean) {
  if (!file) return undefined;
  try {
    const t = await texLoader.loadAsync(root + file);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); if (srgb) t.colorSpace = T.SRGBColorSpace; return t;
  } catch (err) { console.warn('texture not loaded:', file); return undefined; }
}

/** Reads the manifest and loads everything in it. Resolves even if nothing loads. */
export async function loadAssets() {
  let man: any;
  try { const r = await fetch(root + 'manifest.json'); if (!r.ok) return; man = await r.json(); } catch (e) { return; }
  const draco = new DRACOLoader(); draco.setDecoderPath(root + 'libs/draco/'); gltf.setDRACOLoader(draco); gltf.setMeshoptDecoder(MeshoptDecoder);
  const jobs: Promise<unknown>[] = [];
  for (const [k, f] of Object.entries<string>(man.hdri || {})) jobs.push(new HDRLoader().loadAsync(root + f).then(t => { t.mapping = T.EquirectangularReflectionMapping; hdris.set(k, t); }, () => console.warn('hdri not loaded:', f)));
  for (const [k, s] of Object.entries<any>(man.textures || {})) jobs.push(Promise.all([loadTex(s.map, true), loadTex(s.normal, false), loadTex(s.roughness, false), loadTex(s.ao, false), loadTex(s.emission, true)])
    .then(([map, normalMap, roughnessMap, aoMap, emissiveMap]) => { if (map) textures.set(k, { map, normalMap, roughnessMap, aoMap, emissiveMap, size: s.size || 100 }); }));
  for (const [k, list] of Object.entries<ModelEntry[]>(man.models || {})) jobs.push(Promise.all(list.map(loadModel)).then(r => { const ok = r.filter(Boolean) as Model[]; if (ok.length) models.set(k, ok); }));
  await Promise.all(jobs); draco.dispose();
}

export const getModels = (kind: string) => models.get(kind) || [];
export const getTexSet = (name: string) => textures.get(name);

/**
 * Puts a downloaded PBR texture set on a material, if there is one. uvUnit is how many world units
 * one UV unit spans on the mesh (the road meshes use 160). Returns true when applied.
 */
export function applyTexSet(m: T.MeshStandardMaterial, name: string, uvUnit: number) {
  const s = textures.get(name); if (!s) return false;
  const rep = uvUnit / s.size;
  for (const k of ['map', 'normalMap', 'roughnessMap', 'aoMap'] as const) { const t = s[k]; if (t) { const c = t.clone(); c.repeat.set(rep, rep); c.needsUpdate = true; (m as any)[k] = c; } }
  m.bumpMap = null; if (s.roughnessMap) m.roughness = 1; m.color.set(0xffffff); m.needsUpdate = true;
  return true;
}

/**
 * Puts a downloaded facade set (photo walls with windows) on a building material. Building walls have one
 * UV unit per ~110 world units across and 100 up; size is the world units one texture tile covers.
 * The emission map lights the windows at night through the material's glow entry.
 */
export function applyFacade(m: T.MeshStandardMaterial, name: string) {
  const s = textures.get(name); if (!s) return false;
  for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap'] as const) {
    const t = s[k]; if (!t) { (m as any)[k] = null; continue; }
    const c = t.clone(); c.repeat.set(110 / s.size, 100 / s.size); c.needsUpdate = true; (m as any)[k] = c;
  }
  if (!s.emissiveMap) m.emissive.set(0x000000);
  m.roughness = 1; m.metalness = .1; m.color.set(0xffffff); m.needsUpdate = true;
  return true;
}

/** Many copies of a model as instanced meshes, one per part. Each entry is [x, y, z, scale, rotY]. */
export function instanceModel(model: Model, list: number[][], parent: T.Object3D, cast = true) {
  if (!list.length) return;
  model.scene.updateMatrixWorld(true);
  const d = new T.Object3D();
  model.scene.traverse(o => {
    const mesh = o as T.Mesh; if (!mesh.isMesh) return;
    const im = new T.InstancedMesh(mesh.geometry, mesh.material, list.length), local = mesh.matrixWorld;
    list.forEach((p, i) => { d.position.set(p[0], p[1], p[2]); d.scale.setScalar(p[3] || 1); d.rotation.set(0, p[4] || 0, 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix.clone().multiply(local)); });
    im.castShadow = cast; im.receiveShadow = true; im.computeBoundingSphere(); parent.add(im);
  });
}
