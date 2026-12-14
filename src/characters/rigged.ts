// Animated people from downloaded rigged models (manifest "people", and "jo" for the player).
// Each person is a clone of a model with its own AnimationMixer, playing idle, walk, run or knocked-down
// clips picked by name, cross-fading between them by speed. Clothes are recoloured per person so a few
// models make a varied crowd. If no model is listed, the code-built people in person-mesh.ts are used.
import * as T from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getModels, Model } from '../core/assets';
import { pick } from '../config';

export type Move = 'idle' | 'walk' | 'run' | 'down' | 'aim' | 'shoot' | 'shove' | 'crouch' | 'ride';
const CLIP: Record<Move, RegExp> = { idle: /idle|stand/i, walk: /walk/i, run: /sprint|run/i, down: /^die$|death|^fall$|knock/i, aim: /^holding-right$|aim|hold.*gun/i,
  shoot: /^holding-right-shoot$|shoot/i, shove: /^attack-melee-right$|melee|punch/i, crouch: /^crouch$/i, ride: /^drive$|^sit$/i };
const SHIRTS = ['#e8e6e1', '#2b2d33', '#3f5f8a', '#8a2f35', '#4d6b52', '#c67a5a', '#e2b23f', '#5cc2b3', '#7b4fc9'];

export const riggedReady = () => getModels('people').length > 0;

/** A new animated person; the player gets the "jo" model when there is one. Faces +x like the code-built people. */
export function riggedPerson(player = false): T.Group {
  const list = player && getModels('jo').length ? getModels('jo') : getModels('people');
  const model: Model = player ? list[0] : pick(list);
  const body = clone(model.scene) as T.Object3D, m = new T.Group();
  m.add(body); // the loader already turned it by the manifest's yaw
  // per-person tint on the clothing (materials whose name says so), shared texture
  const tint = new T.Color(player ? '#c8901f' : pick(SHIRTS));
  body.traverse(o => {
    const mesh = o as T.Mesh; if (!mesh.isMesh) return;
    mesh.castShadow = true; mesh.receiveShadow = false; mesh.frustumCulled = false;
    const mat = mesh.material as T.MeshStandardMaterial;
    if (mat && /shirt|top|cloth|torso|body/i.test(mat.name)) { mesh.material = mat.clone(); (mesh.material as T.MeshStandardMaterial).color.copy(tint); }
  });
  const mixer = new T.AnimationMixer(body), actions: Partial<Record<Move, T.AnimationAction>> = {};
  const clips: T.AnimationClip[] = model.scene.userData.clips || [];
  for (const k of Object.keys(CLIP) as Move[]) {
    const c = clips.find(c => CLIP[k].test(c.name)); if (!c) continue;
    const a = mixer.clipAction(c); if (k === 'down' || k === 'shove') { a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; }
    actions[k] = a;
  }
  (actions.idle || actions.walk)?.play();
  Object.assign(m.userData, { rigged: true, mixer, actions, move: actions.idle ? 'idle' : 'walk', lx: 0, lz: 0, phase: Math.random() * 3 });
  if (m.userData.phase) mixer.update(m.userData.phase);
  m.scale.setScalar(player ? 1 : .94 + Math.random() * .12);
  return m;
}

const clock = (u: any) => { const now = performance.now(), dt = u.t ? (now - u.t) / 1000 : 0; u.t = now; return dt; };

/** Plays the right clip for how fast the person moved since last frame (or knocked down), and advances it.
 * u.act ('shoot' or 'shove', set by the combat view) wins over idle and walk while it lasts. */
export function animateRigged(m: T.Object3D, x: number, z: number, down = false) {
  const u = m.userData, dt = clock(u), d = Math.hypot(x - u.lx, z - u.lz); u.lx = x; u.lz = z;
  const speed = dt > 0 ? Math.min(400, d / dt) : 0;
  const want: Move = down ? 'down' : u.riding ? 'ride' : u.act === 'shove' ? 'shove' : speed > 45 ? 'run' : u.act === 'shoot' ? 'shoot' : u.act === 'crouch' ? 'crouch' : speed > 4 ? 'walk' : u.armed ? 'aim' : 'idle';
  const acts = u.actions as Partial<Record<Move, T.AnimationAction>>;
  const next = acts[want] ? want : acts.walk ? 'walk' : u.move;
  if (next !== u.move) {
    const a = acts[next as Move], b = acts[u.move as Move];
    if (a) { a.reset().play(); if (b) a.crossFadeFrom(b, next === 'shove' || next === 'shoot' ? .08 : .2, false); }
    u.move = next;
  }
  // walk and run clips play at the pace of the feet
  const a = acts[u.move as Move];
  if (a && (u.move === 'walk' || u.move === 'run')) a.timeScale = Math.max(.5, Math.min(2, speed / (u.move === 'run' ? 90 : 26)));
  u.mixer.update(Math.min(dt, .1));
}
