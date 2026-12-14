// Shop signs for invented parody brands, drawn once into a texture atlas. They glow like neon after dark.
// Every name here is made up for the game; none is a real business or brand.
import * as T from 'three';
import { canvasTex } from '../core/materials';
import { addGlow } from '../core/look';
import { ChunkedGeo, P3 } from '../core/geo';
import { rnd } from '../config';

/** [name, background, text colour, accent] */
export const BRANDS: [string, string, string, string][] = [
  ['PEACH PIT BODEGA', '#2a1410', '#ffb27a', '#ff6b3d'],
  ['KUDZU KOFFEE', '#10261a', '#b6f2a0', '#4fd16b'],
  ["GRITSY'S DINER", '#f3e9d2', '#c0392b', '#c0392b'],
  ['VINYL VORTEX', '#160f2e', '#ff7ae0', '#8a7bff'],
  ["CLUCKY'S CHICKEN", '#b8231b', '#fff2c4', '#ffd23f'],
  ['BUN VOYAGE', '#18324a', '#ffe08a', '#ffc23d'],
  ['SUDS & TEA LAUNDRY', '#e6f4f7', '#1d6f86', '#36b3cf'],
  ['SIZZLANTA WINGS', '#1b1b1b', '#ff8a2a', '#ff4a1a'],
  ['BURNT TOAST BAKERY', '#5a3420', '#ffe3b8', '#f2a65a'],
  ['FIZZ-O MART', '#0f4c8a', '#ffffff', '#ff4f4f'],
  ['NEON NOODLE', '#0b0b14', '#62f7ff', '#ff4fd8'],
  ['THREADBARE THRIFT', '#efe2c8', '#4a3a6a', '#7b5fb0'],
  ['SPOKE & SPROCKET', '#20343a', '#d7f0e6', '#7fd1b9'],
  ['TOP SHELF BOOKS', '#3b2414', '#f1d9a6', '#c8963e'],
  ['DOUGH-NUTZ', '#ffd0e4', '#b0205c', '#ff5fa0'],
  ['PIXEL PALACE ARCADE', '#0a0a1e', '#ffe14d', '#3dd6ff'],
];

const COLS = 2, ROWS = 8, CW = 512, CH = 64;
let atlas: T.CanvasTexture | null = null;

function drawAtlas() {
  return atlas ||= canvasTex(CW * COLS, CH * ROWS, x => {
    BRANDS.forEach(([name, bg, fg, ac], i) => {
      const ox = (i % COLS) * CW, oy = ((i / COLS) | 0) * CH;
      x.fillStyle = bg; x.fillRect(ox, oy, CW, CH);
      x.strokeStyle = ac; x.lineWidth = 4; x.strokeRect(ox + 5, oy + 5, CW - 10, CH - 10);
      x.font = `bold ${name.length > 15 ? 30 : 36}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.shadowColor = ac; x.shadowBlur = 10; x.fillStyle = fg; x.fillText(name, ox + CW / 2, oy + CH / 2 + 2); x.shadowBlur = 0;
    });
  });
}

/** UVs of one brand's cell: [u0, v0, u1, v1]. */
export function brandUV(i: number) {
  const c = i % COLS, r = (i / COLS) | 0;
  return [c / COLS, 1 - (r + 1) / ROWS, (c + 1) / COLS, 1 - r / ROWS];
}

export const pickBrand = () => (rnd() * BRANDS.length) | 0;

const signs = new ChunkedGeo();
/** Where each sign is, for the wet-street reflections. */
export const signSpots: { x: number; y: number; z: number; base: number; w: number; c: T.Color }[] = [];

/**
 * A sign board facing (nx, nz), centred at (x, y, z). Signs are 8:1 like the atlas cells.
 * Also adds a dark back plate so the board reads as a solid box from the side.
 */
export function addSign(x: number, y: number, z: number, nx: number, nz: number, width: number, base: number, brand = pickBrand()) {
  const w = Math.min(width, 110), h = w / 8, rx = nz, rz = -nx, g = signs.at(x, z);
  const p = (u: number, v: number, o: number): P3 => [x + rx * u * w / 2 + nx * o, y + v * h / 2, z + rz * u * w / 2 + nz * o];
  const [u0, v0, u1, v1] = brandUV(brand);
  signSpots.push({ x: x + nx * 2, y, z: z + nz * 2, base, w, c: new T.Color(BRANDS[brand][3]) });
  g.wallF([nx, 0, nz], p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), [u0, v0], [u1, v0], [u1, v1], [u0, v1]);
}

/** Adds the merged sign meshes to the scene. */
export function finishSigns() {
  const map = drawAtlas();
  signs.add(addGlow(new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, roughness: .35, metalness: .1 }), .25, 2.2), false);
}

/** The shared atlas, for other sign-like surfaces (shop fronts on the procedural buildings). */
export const signAtlas = drawAtlas;
