// Rooftop billboards for made-up brands. Each board is a tri-vision sign: its slats turn every few
// seconds to the next ad, one slat after another. All boards are one merged mesh; a shader picks the ad.
// Every brand here is invented for the game.
import * as T from 'three';
import { canvasTex, mat, unit } from '../core/materials';
import { addGlow } from '../core/look';
import { many, Inst } from '../core/build';
import { ChunkedGeo, P3 } from '../core/geo';
import { Lot } from './lots';

type Ad = { brand: string; line: string; small: string; bg: [string, string]; fg: string; ac: string; logo: (x: CanvasRenderingContext2D, ac: string) => void };
const circle = (x: CanvasRenderingContext2D, cx: number, cy: number, r: number) => { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); };
export const ADS: Ad[] = [
  { brand: "CLUCKY'S", line: 'Now 40% more cluck.', small: 'Cluck responsibly.', bg: ['#c4261c', '#7e130d'], fg: '#fff4cf', ac: '#ffd23f',
    logo: (x, a) => { x.fillStyle = a; circle(x, 0, 0, 46); x.fillStyle = '#c4261c'; x.fillRect(-8, -60, 16, 30); circle(x, 14, -8, 7); } },
  { brand: 'PEACH FIZZ', line: 'Taste the humidity.', small: 'Contains 0% actual peach.', bg: ['#ff9a62', '#e2553f'], fg: '#fff', ac: '#ffe2b0',
    logo: (x, a) => { x.fillStyle = a; circle(x, -12, 6, 34); circle(x, 14, 6, 34); x.fillStyle = '#3c9a4a'; x.beginPath(); x.ellipse(10, -40, 22, 9, -.5, 0, 7); x.fill(); } },
  { brand: 'PEACHTEL 5G', line: 'Bars everywhere. Even the bad parts.', small: 'Coverage may vary by vibe.', bg: ['#1c2552', '#0b1030'], fg: '#ffffff', ac: '#ff8a5c',
    logo: (x, a) => { x.fillStyle = a; for (let i = 0; i < 4; i++) x.fillRect(-36 + i * 20, 30 - i * 20, 14, 20 + i * 20); } },
  { brand: 'MAGNOLIA MUTUAL', line: "The bank that's legally required to smile.", small: 'Member of nobody. Not insured.', bg: ['#f4efe3', '#d9cfb8'], fg: '#21443a', ac: '#2f7d63',
    logo: (x, a) => { x.fillStyle = a; for (let i = 0; i < 6; i++) { x.save(); x.rotate(i * Math.PI / 3); x.beginPath(); x.ellipse(0, -24, 14, 26, 0, 0, 7); x.fill(); x.restore(); } x.fillStyle = '#f4efe3'; circle(x, 0, 0, 12); } },
  { brand: 'TORRENT BRAT GT', line: '0 to broke in 4.2 seconds.', small: 'Torrent Motors. Financing that follows you.', bg: ['#151515', '#3a3a3a'], fg: '#f2f2f2', ac: '#ff3b2f',
    logo: (x, a) => { x.fillStyle = a; x.beginPath(); x.moveTo(-60, 20); x.lineTo(-30, -14); x.lineTo(34, -14); x.lineTo(60, 8); x.lineTo(60, 20); x.fill(); x.fillStyle = '#111'; circle(x, -32, 22, 12); circle(x, 34, 22, 12); } },
  { brand: 'GRIND$ET', line: 'Sleep is a scam. — @LilFlexx', small: 'Not a food. Probably.', bg: ['#14ff8a', '#00a35b'], fg: '#0b1f14', ac: '#0b1f14',
    logo: (x, a) => { x.fillStyle = a; x.beginPath(); x.moveTo(10, -56); x.lineTo(-26, 8); x.lineTo(0, 8); x.lineTo(-12, 56); x.lineTo(28, -12); x.lineTo(2, -12); x.fill(); } },
  { brand: 'BIG CLUTCH GARAGE', line: 'Paint jobs. No questions.', small: 'West End. Ask for Mari.', bg: ['#1f6e48', '#123f2a'], fg: '#ffffff', ac: '#3ddc91',
    logo: (x, a) => { x.strokeStyle = a; x.lineWidth = 12; x.beginPath(); x.arc(0, 0, 36, 0, 7); x.stroke(); for (let i = 0; i < 8; i++) { x.save(); x.rotate(i * Math.PI / 4); x.fillStyle = a; x.fillRect(-7, -54, 14, 16); x.restore(); } } },
  { brand: 'ATLANTA KUDZU', line: 'Home game tonight at the Dome.', small: 'They grow on you.', bg: ['#1d5c2e', '#0d3018'], fg: '#ffd84a', ac: '#ffd84a',
    logo: (x, a) => { x.fillStyle = a; for (let i = 0; i < 3; i++) { x.save(); x.rotate(i * 2.1 - .3); x.beginPath(); x.ellipse(0, -26, 16, 28, 0, 0, 7); x.fill(); x.restore(); } } },
  { brand: 'SQUAWK', line: 'Say it louder.', small: 'Now with 30% more opinions.', bg: ['#ffe14d', '#ffb81c'], fg: '#1b1b1b', ac: '#1b1b1b',
    logo: (x, a) => { x.fillStyle = a; circle(x, 0, -6, 34); x.fillStyle = '#ff7a1a'; x.beginPath(); x.moveTo(26, -10); x.lineTo(58, 0); x.lineTo(26, 10); x.fill(); x.fillStyle = '#fff'; circle(x, 8, -16, 7); } },
  { brand: 'REX BOLTON', line: 'He yells so you don\'t have to.', small: 'The Heat 640 AM. Weekdays.', bg: ['#b3121b', '#5a0a10'], fg: '#ffffff', ac: '#ffd0d0',
    logo: (x, a) => { x.fillStyle = a; x.fillRect(-14, -46, 28, 56); circle(x, 0, -46, 14); circle(x, 0, 10, 14); x.fillRect(-4, 20, 8, 26); x.fillRect(-20, 44, 40, 6); } },
];

const COLS = 2, ROWS = 5, CW = 512, CH = 192, N = ADS.length, PERIOD = 9;
export const billboardTime = { value: 0 };
const spots: { x: number; y: number; nx?: number; nz?: number; z?: number }[] = [];
const faces = new ChunkedGeo(), frames: Inst[] = [], legs: Inst[] = [];

function atlas() {
  return canvasTex(CW * COLS, CH * ROWS, x => {
    ADS.forEach((a, i) => {
      const ox = (i % COLS) * CW, oy = ((i / COLS) | 0) * CH, g = x.createLinearGradient(ox, oy, ox + CW, oy + CH);
      g.addColorStop(0, a.bg[0]); g.addColorStop(1, a.bg[1]); x.fillStyle = g; x.fillRect(ox, oy, CW, CH);
      x.save(); x.translate(ox + 92, oy + CH / 2); a.logo(x, a.ac); x.restore();
      x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = a.fg;
      x.font = `900 ${a.brand.length > 12 ? 46 : 58}px system-ui, sans-serif`; x.fillText(a.brand, ox + 176, oy + 88, CW - 190);
      x.font = '600 25px system-ui, sans-serif'; x.fillText(a.line, ox + 178, oy + 128, CW - 192);
      x.globalAlpha = .7; x.font = '15px system-ui, sans-serif'; x.fillText(a.small, ox + 178, oy + 168, CW - 192); x.globalAlpha = 1;
    });
  });
}

/** Adds a billboard on top of a building at roof height top, facing the street (nx, nz). Some lots get one. */
export function roofBoard(l: Lot, i: number, top: number, nx: number, nz: number, depth: number) {
  if (l.pitched || l.h < 26 || l.h > 150 || l.dist === 'buckhead' || l.dist === 'airport') return;
  if (((i * 2654435761) >>> 0) % 100 > 26) return;
  const x = l.cx + nx * depth * .3, y = l.cy + nz * depth * .3;
  if (spots.some(s => Math.hypot(s.x - x, s.y - y) < 380)) return;
  const w = Math.min(90, Math.max(50, l.w * .7)), h = w * CH / CW, rx = nz, rz = -nx, b = top + 12, ry = Math.atan2(-rz, rx);
  spots.push({ x, y, nx, nz, z: b + h / 2 });
  const slot = spots.length % N;
  const p = (u: number, v: number): P3 => [x + rx * u * w / 2 + nx * 1.6, b + v * h, y + rz * u * w / 2 + nz * 1.6];
  // u carries the slot number in its whole part; the shader takes the fraction as the real coordinate
  faces.at(x, y).wallF([nx, 0, nz], p(-1, 0), p(1, 0), p(1, 1), p(-1, 1), [slot + .002, 0], [slot + .998, 0], [slot + .998, 1], [slot + .002, 1]);
  frames.push([x, b + h / 2, y, w + 3, h + 3, 2.4, ry]);
  for (const u of [-.3, .3]) legs.push([x + rx * u * w, top + 6, y + rz * u * w, 2, 12, 2, ry]);
  legs.push([x + nx * 3, b - .6, y + nz * 3, w * .9, 1, 4, ry]); // the catwalk under the lights
}

/** Builds the merged billboard meshes. */
export function finishBillboards() {
  if (!spots.length) return;
  const m = addGlow(new T.MeshStandardMaterial({ map: atlas(), emissive: 0xffffff, roughness: .55 }), .12, 1.1);
  m.onBeforeCompile = s => {
    s.uniforms.uT = billboardTime;
    s.fragmentShader = 'uniform float uT;\nvec3 adCol;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `{
        float slot = floor(vMapUv.x), fu = fract(vMapUv.x), slat = floor(fu * 12.);
        float tt = uT / ${PERIOD}. + slat * .025 + slot * .37, idx = mod(slot + floor(tt), ${N}.), ph = fract(tt) * ${PERIOD}.;
        vec2 cell = vec2(mod(idx, ${COLS}.), floor(idx / ${COLS}.));
        vec2 uv = vec2((cell.x + .01 + fu * .98) / ${COLS}., 1. - (cell.y + 1. - (.01 + vMapUv.y * .98)) / ${ROWS}.);
        vec2 k = vec2(1. / ${COLS}., 1. / ${ROWS}.) * .98;
        adCol = textureGrad(map, uv, vec2(dFdx(fu), dFdx(vMapUv.y)) * k, vec2(dFdy(fu), dFdy(vMapUv.y)) * k).rgb;
        adCol *= mix(.35, 1., smoothstep(.0, .35, ph)); // the slat is turning: it goes dark for a moment
        float edge = abs(fract(fu * 12.) - .5); adCol *= 1. - smoothstep(.47, .5, edge) * .35;
        diffuseColor.rgb *= adCol;
      }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= adCol;');
  };
  faces.add(m, false);
  many(unit, mat('#2a2d31', .7, .5), frames); many(unit, mat('#4a4e53', .6, .6), legs, false);
}

/** Advances the slats (seconds of game time). */
export const tickBillboards = (t: number) => { billboardTime.value = t; };
export const billboardSpots = spots;
