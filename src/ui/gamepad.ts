// Xbox / PlayStation controllers through the Gamepad API (standard mapping). Polled once a frame. A controller
// only holds the keys it pressed itself, so it never fights the keyboard.
//   left stick: steer / walk · RT: gas (in a car) or fire (on foot) · LT: brake-reverse (car) or aim (foot)
//   A: in/out · B: handbrake / jump · X: shove · Y: switch weapon · RB: fire from a car · L3: crouch
//   D-pad left: reload · D-pad down: previous weapon · Start/Menu: pause · View/Share: shop
import { reload, swap } from '../combat/arsenal';
import { S, keys } from '../state';
import { act, live } from './input';
import { togglePause } from './pause';
import { toggle as toggleShop } from './shop-menu';
import { toast } from './hud';
import { togglePhone, phoneOpen, phoneTab } from './phone';
import { nextStation, nowPlaying } from '../audio/radio';

const held = new Set<string>(); let was: boolean[] = [], seen = false;
const B = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, menu: 9, l3: 10 };

export function pollGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [], p = Array.from(pads).find(g => g && g.connected);
  if (!p) { if (held.size) { for (const k of held) keys[k] = 0; held.clear(); } return; }
  if (!seen) { seen = true; toast('Controller connected. Menu/Options pauses and shows the controls.'); }
  const btn = (i: number) => p.buttons[i] ? p.buttons[i].value > .3 || p.buttons[i].pressed : false;
  const now = p.buttons.map((_, i) => btn(i)), prev = was, down = (i: number) => now[i] && !prev[i]; was = now;
  if (down(B.menu)) togglePause();
  if (!live()) return;
  if (down(B.view)) toggleShop();
  // D-pad: up opens the phone (left/right flip its tabs); right changes the radio station in a car
  if (down(12)) togglePhone();
  if (phoneOpen()) { if (down(14)) phoneTab(-1); if (down(15)) phoneTab(1); }
  else if (down(15) && S.player.inCar) { nextStation(); toast(nowPlaying()); }
  else if (down(14)) reload();
  if (down(13) && !phoneOpen()) swap(-1);
  const car = !!S.player.inCar, x = p.axes[0] || 0, y = p.axes[1] || 0, dz = .35;
  const want: Record<string, boolean> = {
    left: x < -dz, right: x > dz,
    up: car ? now[B.rt] : y < -dz, down: car ? now[B.lt] : y > dz,
    fire: car ? now[B.rb] : now[B.rt], aim: !car && now[B.lt], brake: now[B.b],
    use: now[B.a], shove: now[B.x], swap: now[B.y], crouch: now[B.l3],
  };
  for (const [k, on] of Object.entries(want)) {
    if (on && !held.has(k)) { held.add(k); keys[k] = 1; if (k !== 'up' && k !== 'down' && k !== 'left' && k !== 'right' && k !== 'fire' && k !== 'aim') act(k); }
    else if (!on && held.has(k)) { held.delete(k); keys[k] = 0; }
  }
}
