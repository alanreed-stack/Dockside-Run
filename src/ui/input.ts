// Keyboard, mouse and on-screen touch pad.
import { S, keys } from '../state';
import { useVehicle } from '../vehicles/traffic';
import { swap, shove, crouch } from '../combat/weapons';

const map: Record<string, string> = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'brake', KeyE: 'use', KeyF: 'fire', KeyQ: 'swap', KeyR: 'aim', ShiftLeft: 'aim', KeyG: 'shove', KeyC: 'crouch' };

export function initInput(cv: HTMLCanvasElement) {
  addEventListener('keydown', e => {
    const k = map[e.code]; if (!k || !S.running) return; e.preventDefault();
    if (k === 'brake' && !e.repeat && !S.player.inCar && S.clock - S.fx.jumpAt > .7) S.fx.jumpAt = S.clock; if (k === 'use' && !e.repeat) useVehicle(); if (k === 'swap' && !e.repeat) swap(); if (k === 'shove' && !e.repeat) shove(); if (k === 'crouch' && !e.repeat) crouch(); keys[k] = 1;
  });
  addEventListener('keyup', e => { const k = map[e.code]; if (k) keys[k] = 0; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
  document.querySelectorAll<HTMLButtonElement>('#pad button').forEach(b => {
    const k = b.dataset.k!;
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); keys[k] = 1; if (k === 'use') useVehicle(); if (k === 'swap') swap(); if (k === 'shove') shove(); if (k === 'crouch') crouch(); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => keys[k] = 0);
  });
  // left button fires, right button aims
  cv.addEventListener('pointerdown', e => { if (S.running && e.pointerType === 'mouse') { if (e.button === 0) keys.fire = 1; if (e.button === 2) keys.aim = 1; } });
  addEventListener('pointerup', e => { if (e.pointerType === 'mouse') { if (e.button === 0) keys.fire = 0; if (e.button === 2) keys.aim = 0; } });
  cv.addEventListener('contextmenu', e => e.preventDefault());
}
