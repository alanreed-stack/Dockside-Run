import * as T from 'three';
import { renderer } from './renderer';

// three.js colour management converts sRGB colours to linear for us
export const lin = (c: string | number | T.Color) => new T.Color(c);

export function canvasTex(w: number, h: number, paint: (x: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
}
export const speckle = (x: CanvasRenderingContext2D, w: number, h: number, n: number, spread: number) => {
  for (let i = 0; i < n; i++) {
    const v = Math.random() < .5 ? 0 : 255; x.fillStyle = `rgba(${v},${v},${v},${Math.random() * spread})`;
    x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
};
export const std = (o: any) => { if (o.color) o.color = lin(o.color); return new T.MeshStandardMaterial(Object.assign({ roughness: .85, metalness: 0 }, o)); };
const cache: Record<string, T.MeshStandardMaterial> = {};
export const mat = (c: string, r = .85, m = 0) => cache[c + r + m] || (cache[c + r + m] = std({ color: c, roughness: r, metalness: m }));
export const unit = new T.BoxGeometry(1, 1, 1), cyl = new T.CylinderGeometry(1, 1, 1, 14), ball = new T.SphereGeometry(1, 14, 10);

export function part(parent: T.Object3D, geo: T.BufferGeometry, m: T.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number) {
  const o = new T.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o;
}
export const box = (p: T.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, m: string | T.Material) =>
  part(p, unit, typeof m === 'string' ? mat(m) : m, w, h, d, x, y, z);
export const glowM = (c: string) => new T.MeshBasicMaterial({ color: c });

let puff: T.CanvasTexture | null = null;
/** Soft round sprite used for tyre smoke and muzzle flash. */
export const puffTex = () => puff || (puff = canvasTex(64, 64, x => {
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(220,215,210,.8)'); g.addColorStop(1, 'rgba(220,215,210,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
}));
