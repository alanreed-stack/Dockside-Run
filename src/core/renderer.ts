import * as T from 'three';
import { settings } from './settings';

export const view = { W: 0, H: 0, DPR: 1 };
export let renderer: T.WebGLRenderer;
export let camera: T.PerspectiveCamera;
let onResize: (() => void) | null = null;
export const setOnResize = (f: () => void) => { onResize = f; };

export function resize() {
  view.DPR = Math.min(devicePixelRatio || 1, settings.gfx.pixelRatio); view.W = innerWidth; view.H = innerHeight;
  if (renderer) {
    onResize && onResize();
    renderer.setPixelRatio(view.DPR); renderer.setSize(view.W, view.H);
    camera.aspect = view.W / view.H; camera.updateProjectionMatrix();
  }
}

/** Creates the WebGL renderer and camera. Throws if WebGL is unavailable. */
export function initRenderer(cv: HTMLCanvasElement) {
  renderer = new T.WebGLRenderer({ canvas: cv, antialias: true });
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .9;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  camera = new T.PerspectiveCamera(62, 1, 3, 3400); resize();
}
