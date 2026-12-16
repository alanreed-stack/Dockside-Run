// Animated people from downloaded rigged models (manifest "people", and "jo" for the player).
// Each person is a clone of a model with its own AnimationMixer, playing idle, walk, run or knocked-down
// clips picked by name, cross-fading between them by speed. Clothes are recoloured per person so a few
// models make a varied crowd. If no model is listed, the code-built people in person-mesh.ts are used.
import * as T from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getModels, Model } from '../core/assets';
import { pick } from '../config';
import { dress, randomOutfit, restyle, sexOf } from './outfit';
import { jo } from './wardrobe';


export type Move = 'idle' | 'walk' | 'run' | 'sprint' | 'down' | 'getup' | 'aim' | 'armed' | 'shoot' | 'shove' | 'crouch' | 'sneak' | 'ride'
  | 'aim2' | 'shoot2' | 'kick' | 'jump' | 'use' | 'pickup' | 'gawk' | 'chat' | 'sit' | 'dance' | 'hit' | 'push' | 'roll' | 'reload';
// Clip names from the Quaternius Universal Animation Library first, then the Kenney Mini Characters names.
const CLIP: Record<Move, RegExp> = { idle: /^Idle_Loop$|^idle$/i, walk: /^Walk_Loop$|^walk$/i, run: /^Jog_Fwd_Loop$|^sprint$/i, sprint: /^Sprint_Loop$/i,
  down: /^Death01$|^die$/i, getup: /^Death01$/i, aim: /^Pistol_Aim_Neutral$|^holding-right$/i, armed: /^Pistol_Idle_Loop$/i,
  shoot: /^Pistol_Shoot$|^holding-right-shoot$/i, shove: /^Punch_Cross$|^attack-melee-right$/i, crouch: /^Crouch_Idle_Loop$|^crouch$/i,
  sneak: /^Crouch_Fwd_Loop$/i, ride: /^Driving_Loop$|^drive$|^sit$/i,
  // two-handed guns, a kick for some shoves, a hop, reaching for a door handle, picking something up,
  // and the crowd's moods: shaking their head at someone who is down, talking, sitting on a bench, dancing
  aim2: /^holding-both$/i, shoot2: /^holding-both-shoot$/i, kick: /^Punch_Jab$|^attack-kick-right$/i, jump: /^Jump_Loop$|^jump$/i,
  use: /^Interact$|^interact-right$/i, pickup: /^PickUp_Table$|^pick-up$/i, gawk: /^emote-no$/i, chat: /^Idle_Talking_Loop$|^emote-yes$/i,
  sit: /^Sitting_Idle_Loop$|^sit$/i, dance: /^Dance_Loop$/i, hit: /^Hit_Chest$/i, push: /^Push_Loop$/i, roll: /^Roll$/i, reload: /^Pistol_Reload$/i };
const ONCE: Move[] = ['down', 'getup', 'shove', 'kick', 'use', 'pickup', 'hit', 'roll', 'reload'];
const SHIRTS = ['#e8e6e1', '#2b2d33', '#3f5f8a', '#8a2f35', '#4d6b52', '#c67a5a', '#e2b23f', '#5cc2b3', '#7b4fc9'];

/** The shared animation library's clips, for a body with the same skeleton (bone names) as the library. */
function libraryFor(body: T.Object3D) {
  const lib = getModels('anims')[0]; if (!lib || !body.getObjectByName('pelvis')) return [];
  return (lib.scene.userData.clips || []) as T.AnimationClip[];
}

export const riggedReady = () => getModels('people').length > 0;

/** A new animated person; the player gets the "jo" model when there is one. Faces +x like the code-built people. */
export function riggedPerson(player = false, shirt?: string): T.Group {
  const list = player && getModels('jo').length ? getModels('jo') : getModels('people');
  const model: Model = player ? list[0] : pick(list);
  const body = clone(model.scene) as T.Object3D, m = new T.Group();
  m.add(body); // the loader already turned it by the manifest's yaw
  // per-person tint on the clothing (materials whose name says so), shared texture
  const tint = new T.Color(player ? '#c8901f' : shirt || pick(SHIRTS)), base = !!body.getObjectByName('pelvis') && /body-/.test(model.entry.file);
  body.traverse(o => {
    const mesh = o as T.Mesh; if (!mesh.isMesh) return;
    mesh.castShadow = true; mesh.receiveShadow = false; mesh.frustumCulled = false;
    const mat = mesh.material as T.MeshStandardMaterial;
    if (!base && mat && /shirt|top|cloth|torso|body/i.test(mat.name)) { mesh.material = mat.clone(); (mesh.material as T.MeshStandardMaterial).color.copy(tint); }
  });
  // the Quaternius base bodies get painted-on clothes and hair (outfit.ts); Jo keeps her amber jacket
  if (base) dress(body, sexOf(model), player ? jo : randomOutfit(sexOf(model), '#' + tint.getHexString()));
  if (base && player) m.userData.restyle = () => restyle(body, sexOf(model), jo); // the locker room's wardrobe
  const mixer = new T.AnimationMixer(body), actions: Partial<Record<Move, T.AnimationAction>> = {};
  const clips: T.AnimationClip[] = [...(model.scene.userData.clips || []), ...libraryFor(body)];
  for (const k of Object.keys(CLIP) as Move[]) {
    let c = clips.find(c => CLIP[k].test(c.name)); if (!c) continue;
    if (k === 'getup') c = c.clone(); // the fall played backwards, as its own action
    const a = mixer.clipAction(c); if (ONCE.includes(k)) { a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; }
    actions[k] = a;
  }
  (actions.idle || actions.walk)?.play();
  Object.assign(m.userData, { rigged: true, lib: !!body.getObjectByName('pelvis'), mixer, actions, move: actions.idle ? 'idle' : 'walk', lx: 0, lz: 0, phase: Math.random() * 3 });
  if (m.userData.phase) mixer.update(m.userData.phase);
  m.scale.setScalar(player ? 1 : .94 + Math.random() * .12);
  return m;
}

const clock = (u: any) => { const now = performance.now(), dt = u.t ? (now - u.t) / 1000 : 0; u.t = now; return dt; };

/** Plays the right clip for how fast the person moved since last frame (or knocked down), and advances it.
 * u.act (set by the combat view for Jo, or by what a pedestrian is doing) wins over idle and walk while it lasts:
 * one-shot moves (shove, kick, jump, use, pickup) win over running too. u.twoHand swaps in the two-handed holds. */
export function animateRigged(m: T.Object3D, x: number, z: number, down = false) {
  const u = m.userData, dt = clock(u), d = Math.hypot(x - u.lx, z - u.lz); u.lx = x; u.lz = z;
  // Jo passes her own intended speed (u.speed, from jo-move.ts): measuring it from frame to frame flickers
  // when the frame rate wobbles, and every flicker restarted a clip, so her legs popped and slid
  const speed = u.speed !== undefined ? u.speed : dt > 0 ? Math.min(400, d / dt) : 0;
  const act = u.act as Move | null, two = !!u.twoHand;
  const want: Move = act === 'getup' ? 'getup' : down ? 'down' : u.riding ? 'ride' : act === 'reload' && speed > 45 ? (speed > 95 ? 'sprint' : 'run') : act && ONCE.includes(act) ? act : act === 'sit' ? 'sit'
    : act === 'crouch' ? (speed > 4 ? 'sneak' : 'crouch') : act === 'push' ? 'push' : speed > 95 ? 'sprint' : speed > 45 ? 'run'
    : act === 'shoot' ? (two ? 'shoot2' : 'shoot') : speed > 4 ? 'walk'
    : act === 'gawk' || act === 'chat' || act === 'dance' ? act : u.armed ? (two ? 'aim2' : 'armed') : 'idle';
  const acts = u.actions as Partial<Record<Move, T.AnimationAction>>;
  const alt: Partial<Record<Move, Move>> = { aim2: 'aim', shoot2: 'shoot', kick: 'shove', gawk: 'idle', chat: 'idle', use: 'idle', pickup: 'crouch', jump: 'idle',
    sprint: 'run', armed: 'aim', sneak: 'crouch', sit: 'idle', dance: 'chat', hit: 'idle', push: 'idle', roll: 'crouch', getup: 'idle', reload: 'armed' };
  const next = acts[want] ? want : alt[want] && acts[alt[want]] ? alt[want] : acts.walk ? 'walk' : u.move;
  if (next !== u.move) {
    const a = acts[next as Move], b = acts[u.move as Move];
    if (a) {
      a.reset();
      // between walk, run and sprint the new clip starts at the same point in the stride, so the feet don't skip
      const loco = (k: any) => k === 'walk' || k === 'run' || k === 'sprint' || k === 'sneak';
      if (b && loco(next) && loco(u.move)) a.time = (b.time / b.getClip().duration) * a.getClip().duration;
      // getting up is the fall run backwards over its last second or so
      if (next === 'getup') { const d = a.getClip().duration; a.time = d; a.timeScale = -Math.max(1, d / 1.1); }
      a.play(); if (b) a.crossFadeFrom(b, ONCE.includes(next as Move) || next === 'shoot' || next === 'shoot2' ? .08 : .2, false);
    }
    u.move = next;
  }
  // walk and run clips play at the pace of the feet
  const a = acts[u.move as Move];
  const pace: Partial<Record<Move, number>> = { walk: u.lib ? 22 : 26, run: u.lib ? 70 : 90, sprint: 120, sneak: 30 };
  if (a && pace[u.move as Move]) a.timeScale = Math.max(.5, Math.min(2, speed / pace[u.move as Move])) * (u.back ? -1 : 1); // backing up plays the steps in reverse
  u.mixer.update(Math.min(dt, .1));
}
