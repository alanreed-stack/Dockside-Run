// District lookup and the look of each district.
import D from '../../data/districts.json';

export type DistrictId = 'buckhead' | 'midtown' | 'downtown' | 'o4w' | 'l5p' | 'westend' | 'airport';

export interface DistrictStyle {
  name: string;
  h: [number, number]; w: [number, number]; d: [number, number];
  gap: number; setback: number;
  styles: number[];       // facade indexes, see buildings.ts
  shops: number;          // chance a building has shop fronts
  tree: number;           // street tree density, 0 to 1
  yard: number;           // extra trees around each building
  plaza?: number; clay?: number;
  roof?: 'pitched';
  ground: string;         // terrain tint
}

export const DIST: Record<DistrictId, DistrictStyle> = {
  downtown: { name: 'Downtown', h: [150, 420], w: [90, 140], d: [90, 130], gap: 16, setback: 10, styles: [2, 5, 6], shops: .9, tree: .1, yard: 0, plaza: .08, ground: '#7d7c76' },
  midtown: { name: 'Midtown', h: [100, 300], w: [80, 130], d: [80, 120], gap: 20, setback: 12, styles: [1, 2, 3, 5, 6], shops: .7, tree: .35, yard: 0, plaza: .05, ground: '#66744f' },
  o4w: { name: 'Old Fourth Ward', h: [40, 75], w: [100, 160], d: [90, 130], gap: 18, setback: 10, styles: [0, 7, 8], shops: .5, tree: .35, yard: .3, clay: .05, ground: '#626849' },
  l5p: { name: 'Little Five Points', h: [26, 46], w: [45, 70], d: [55, 80], gap: 2, setback: 8, styles: [9, 10, 11], shops: 1, tree: .2, yard: 0, ground: '#686b4e' },
  westend: { name: 'West End', h: [28, 60], w: [55, 95], d: [55, 85], gap: 16, setback: 12, styles: [0, 3, 4, 7], shops: .35, tree: .45, yard: .6, clay: .14, ground: '#5b6a40' },
  buckhead: { name: 'Buckhead', h: [30, 46], w: [70, 110], d: [60, 90], gap: 80, setback: 55, styles: [12, 13], shops: 0, tree: .95, yard: 4, roof: 'pitched', ground: '#4b6836' },
  airport: { name: 'Airport', h: [0, 0], w: [0, 0], d: [0, 0], gap: 0, setback: 0, styles: [], shops: 0, tree: 0, yard: 0, ground: '#6d7262' },
};

export function districtAt(x: number, y: number): DistrictId {
  if (y > D.airportY) return 'airport';
  let best = 'westend', bd = 1e18;
  for (const s of D.seeds) { const d = (s.x - x) ** 2 + (s.y - y) ** 2; if (d < bd) { bd = d; best = s.id; } }
  return best as DistrictId;
}

/** Distance from (x,y) to the nearest seed of its district, for taller towers near the centre. */
export function districtCore(x: number, y: number) {
  const id = districtAt(x, y); let bd = 1e18;
  for (const s of D.seeds) if (s.id === id) bd = Math.min(bd, Math.hypot(s.x - x, s.y - y));
  return bd;
}

export interface Zone { id: string; rect: number[]; lake?: number[]; dome?: number[] }
export const zones = D.zones as Zone[];
export const zone = (id: string) => zones.find(z => z.id === id)!;
