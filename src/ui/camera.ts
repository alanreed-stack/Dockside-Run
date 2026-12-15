// The phone camera: a photo of what's on screen (the game view, without the HUD), saved to the
// player's downloads and kept in a small gallery on the phone. Posting it gets Jo some likes on Squawk.
import { renderer } from '../core/renderer';
import { S } from '../state';
import { post, where } from './feed';

export const photos: string[] = []; // small copies for the gallery, newest first
let wanted = false;
/** Where and when the last photo was taken (a story step can ask for a photo of a place). */
export const lastPhoto = { x: 0, y: 0, at: -1e9 };
const CAPTIONS = ['out here in {d} 📸', 'golden hour in {d} hits different', '{d} looking like a movie set today', 'no filter. {d}.', 'just me and {d}'];

/** Asks for a photo on the next frame. */
export function snapPhoto() { wanted = true; }

/** Called right after the frame is drawn, while the canvas still holds it. */
export function takePhoto() {
  if (!wanted) return; wanted = false;
  const cv = renderer.domElement, url = cv.toDataURL('image/jpeg', .92);
  const small = document.createElement('canvas'), w = 320, h = Math.round(320 * cv.height / cv.width);
  small.width = w; small.height = h; small.getContext('2d')!.drawImage(cv, 0, 0, w, h);
  Object.assign(lastPhoto, { x: S.player.x, y: S.player.y, at: S.clock });
  photos.unshift(small.toDataURL('image/jpeg', .8)); if (photos.length > 6) photos.pop();
  const a = document.createElement('a'); a.href = url; a.download = `dockside-photo-${Date.now()}.jpg`; a.click();
  const f = document.createElement('div'); f.className = 'flash'; document.body.append(f); setTimeout(() => f.remove(), 450);
  post(CAPTIONS[(Math.random() * CAPTIONS.length) | 0].replace('{d}', where()), 'you', true);
}
