// Speedometer in the bottom right corner while Jo is in a vehicle: an arc dial
// up to 120 mph with a needle, and the speed in big digits. 10 world units are 1 metre.
import { S } from '../state';

const MPH = .1 * 2.23694, MAX = 120;
let cv: HTMLCanvasElement, g: CanvasRenderingContext2D, shown = -1, needle = 0;

/** Miles per hour for a speed in world units per second. */
export const mph = (v: number) => Math.abs(v) * MPH;

export function initSpeedo() {
  cv = document.createElement('canvas'); cv.id = 'speedo'; cv.width = 300; cv.height = 180; cv.hidden = true;
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Speed');
  document.body.appendChild(cv); g = cv.getContext('2d')!;
}

/** Per frame: speed of the vehicle Jo is in, or hidden on foot. */
export function tickSpeedo(dt: number) {
  const c = S.player.inCar;
  cv.hidden = !c; if (!c) { needle = 0; shown = -1; return; }
  const s = mph(Math.hypot(c.vx, c.vy));
  needle += (s - needle) * Math.min(1, dt * 8);
  const n = Math.round(needle); if (n === shown) return; shown = n;
  cv.setAttribute('aria-label', `Speed ${n} miles per hour`);
  const W = 300, cx = W / 2, cy = 150, r = 120, a0 = Math.PI * .85, a1 = Math.PI * 2.15, at = (m: number) => a0 + (a1 - a0) * Math.min(1, m / MAX);
  g.clearRect(0, 0, W, 180);
  g.lineCap = 'round';
  g.lineWidth = 14; g.strokeStyle = 'rgba(13,23,27,.75)'; g.beginPath(); g.arc(cx, cy, r, a0, a1); g.stroke();
  // the lit part of the arc: green, then amber, then red near the top
  g.lineWidth = 9; g.strokeStyle = needle > 90 ? '#ff6a4d' : needle > 60 ? '#ffc04a' : '#3ddc91';
  g.beginPath(); g.arc(cx, cy, r, a0, at(needle)); g.stroke();
  // ticks every 20 mph with numbers
  g.fillStyle = '#cfe3ea'; g.font = '600 15px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let m = 0; m <= MAX; m += 20) {
    const a = at(m), x = Math.cos(a), y = Math.sin(a);
    g.lineWidth = 3; g.strokeStyle = '#cfe3ea'; g.beginPath(); g.moveTo(cx + x * (r - 16), cy + y * (r - 16)); g.lineTo(cx + x * (r - 6), cy + y * (r - 6)); g.stroke();
    g.fillText(String(m), cx + x * (r - 32), cy + y * (r - 32));
  }
  const a = at(needle);
  g.lineWidth = 4; g.strokeStyle = '#ffffff'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * (r - 14), cy + Math.sin(a) * (r - 14)); g.stroke();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, 7, 0, 7); g.fill();
  g.shadowColor = '#000'; g.shadowBlur = 6;
  g.font = '800 46px system-ui'; g.fillText(String(n), cx, cy - 44);
  g.font = '700 14px system-ui'; g.fillStyle = '#cfe3ea'; g.fillText('MPH', cx, cy - 14);
  g.shadowBlur = 0;
}
