// Keyboard, mouse and on-screen touch pad. Controllers are in gamepad.ts and share act() for one-shot actions.
import { togglePhone } from './phone';
import { nextStation, nowPlaying } from '../audio/radio';
import { toast } from './hud';
import { S, keys } from '../state';
import { useVehicle } from '../vehicles/traffic';
import { shove, crouch } from '../combat/weapons';
import { swap, select, reload } from '../combat/arsenal';
import { phoneOpen } from './phone';

import { keyMap, buildKeyMap } from './keymap';
const ONESHOT_ELSEWHERE = ['phone', 'shop']; // handled by the phone and the shop menu

/** True while the game takes input: started and not paused. */
export const live = () => S.running && !S.paused;

/** The one-shot side of a control as it goes down: Space hops on foot, E gets in or out, Q swaps, G shoves, C crouches. */
export function act(k: string) {
  // jump on the spot, or a forward roll when running and not aiming
  if (k === 'brake' && !S.player.inCar && S.clock - S.fx.jumpAt > .7 && S.clock - S.fx.rollAt > .8) {
    if (keys.up && !S.aiming && !S.crouch) S.fx.rollAt = S.clock; else S.fx.jumpAt = S.clock;
  }
  if (k === 'phone') togglePhone(); if (k === 'radio' && S.player.inCar) { nextStation(); toast(nowPlaying()); }
  if (k === 'use') useVehicle(); if (k === 'swap') swap(); if (k === 'shove') shove(); if (k === 'crouch') crouch(); if (k === 'reload') reload();
}

export function initInput(cv: HTMLCanvasElement) {
  buildKeyMap();
  addEventListener('keydown', e => {
    // number keys pick a weapon (when the phone, which uses them for its tabs, is closed)
    const n = /^Digit([1-8])$/.exec(e.code); if (n && live() && !phoneOpen() && !e.repeat) { select(+n[1] - 1); return; }
    const k = keyMap[e.code]; if (!k || ONESHOT_ELSEWHERE.includes(k) || !live()) return; e.preventDefault();
    if (!e.repeat) act(k); keys[k] = 1;
  });
  addEventListener('keyup', e => { const k = keyMap[e.code]; if (k) keys[k] = 0; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
  document.querySelectorAll<HTMLButtonElement>('#pad button').forEach(b => {
    const k = b.dataset.k!;
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); keys[k] = 1; if (k !== 'brake') act(k); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => keys[k] = 0);
  });
  // left button fires, right button aims
  cv.addEventListener('pointerdown', e => { if (live() && e.pointerType === 'mouse') { if (e.button === 0) keys.fire = 1; if (e.button === 2) keys.aim = 1; } });
  addEventListener('pointerup', e => { if (e.pointerType === 'mouse') { if (e.button === 0) keys.fire = 0; if (e.button === 2) keys.aim = 0; } });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  // the mouse wheel flips through weapons
  let wheelAt = 0; cv.addEventListener('wheel', e => { if (!live() || performance.now() - wheelAt < 120) return; wheelAt = performance.now(); swap(e.deltaY > 0 ? 1 : -1); }, { passive: true });
}
