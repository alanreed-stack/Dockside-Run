// Underglow neon from the Big Clutch shop: a soft coloured pool on the road under the car Jo is driving.
// It's one additive plane (no real light, so no shader rebuilds), sized to the car and pulsing gently.
import * as T from 'three';
import { look } from '../missions/shop';
import { reduced } from '../ui/access';

let tex: T.CanvasTexture | null = null;
function glowTex() {
  if (tex) return tex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 6, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.4, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return tex = new T.CanvasTexture(c);
}

let plane: T.Mesh | null = null, owner: T.Object3D | null = null;

/** Puts the glow under mesh m (the player's car), or hides it when there's no car or no underglow. */
export function drawGlow(m: T.Object3D | null | undefined, bike: boolean, t: number) {
  const on = !!(m && look.glowOwned && look.glow);
  if (!on) { if (plane) plane.visible = false; return; }
  if (!plane) {
    plane = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: glowTex(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
    plane.rotation.x = -Math.PI / 2; plane.renderOrder = 2; plane.name = 'underglow';
  }
  if (owner !== m) {
    // measure the car unrotated (cars point along local +X), then size the pool a bit past the body
    plane.removeFromParent(); const r = m!.rotation.clone(); m!.rotation.set(0, 0, 0); m!.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(m!.userData.detail || m!), s = new T.Vector3(); b.getSize(s);
    m!.rotation.copy(r); m!.add(plane); owner = m!;
    const len = Math.max(s.x, s.z), wid = Math.min(s.x, s.z), k = 1 / (m!.scale.x || 1);
    plane.scale.set(len * (bike ? 1.3 : 1.3) * k, wid * (bike ? 2.6 : 1.9) * k, 1);
  }
  plane.position.set(0, .8 / (m!.scale.y || 1), 0);
  (plane.material as T.MeshBasicMaterial).color.set(look.glow);
  (plane.material as T.MeshBasicMaterial).opacity = reduced() ? .65 : .6 + Math.sin(t * 2.4) * .12;
  plane.visible = true;
}

/** For ?test: whether the glow is showing, its colour, and the car mesh it sits under. */
export const glowInfo = () => ({ visible: !!plane?.visible, color: plane ? '#' + (plane.material as T.MeshBasicMaterial).color.getHexString() : '', w: plane?.scale.y || 0, l: plane?.scale.x || 0 });
