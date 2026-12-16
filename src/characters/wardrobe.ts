// Jo's clothes: what she wears, the choices in her locker at Big Clutch, and saving them in the browser.
// Clothes only, and the chest always stays covered (PG-13): every choice is a jacket or tee, trousers or
// shorts, shoes and hair.
import { Outfit } from './outfit';

/** Jo's usual look: the amber jacket. */
export const USUAL: Outfit = { shirt: '#c8901f', pants: '#262c38', shoes: '#1b1b1e', sleeve: 1, shorts: false, hair: '#1a1512', light: false, style: 'buns' };

export type Slot = 'shirt' | 'sleeve' | 'pants' | 'shorts' | 'shoes' | 'hair' | 'style';
export const CHOICES: { slot: Slot; name: string; options: [string, string | number | boolean][] }[] = [
  { slot: 'shirt', name: 'Top', options: [['Amber', '#c8901f'], ['Cherry', '#a3262e'], ['Teal', '#1f7a78'], ['Navy', '#22355e'], ['Olive', '#5b6634'], ['Peach', '#f0a27a'], ['White', '#e8e6e1'], ['Black', '#1c1d21'], ['Kudzu green', '#2f7d3a'], ['Violet', '#5d3f8f']] },
  { slot: 'sleeve', name: 'Sleeves', options: [['Long', 1], ['Short', .5]] },
  { slot: 'pants', name: 'Pants colour', options: [['Dark denim', '#262c38'], ['Black', '#151517'], ['Blue denim', '#3c4a5e'], ['Khaki', '#7c7366'], ['Olive', '#4a4f43'], ['Brown', '#5b4a38'], ['Grey', '#5c5f66']] },
  { slot: 'shorts', name: 'Pants', options: [['Trousers', false], ['Shorts', true]] },
  { slot: 'shoes', name: 'Shoes', options: [['Black', '#1b1b1e'], ['White', '#ece9e2'], ['Brown', '#5a3a26'], ['Red', '#8a2f2a'], ['Grey', '#2d2f36']] },
  { slot: 'hair', name: 'Hair colour', options: [['Black', '#1a1512'], ['Dark brown', '#2a1c14'], ['Brown', '#4a2f1d'], ['Chestnut', '#6b4527'], ['Honey', '#a5774a'], ['Blonde', '#c9a46a'], ['Auburn', '#7a2f1a'], ['Grey', '#7a7a7a']] },
  { slot: 'style', name: 'Hairstyle', options: [['Buns', 'buns'], ['Long', 'long'], ['Buzzed', 'buzzedfemale']] },
];

const KEY = 'dockside-wardrobe';
/** What Jo is wearing now (read when her model is built, changed in the locker room). */
export const jo: Outfit = { ...USUAL };
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (saved) for (const c of CHOICES) if (c.options.some(o => o[1] === saved[c.slot])) (jo as any)[c.slot] = saved[c.slot];
} catch (e) { /* storage blocked */ }

export function saveOutfit() {
  try { localStorage.setItem(KEY, JSON.stringify(jo)); } catch (e) { /* storage blocked */ }
}

/** Steps one slot to its next (or previous) option and returns the new option's name. */
export function cycle(slot: Slot, dir = 1) {
  const c = CHOICES.find(c => c.slot === slot)!, i = c.options.findIndex(o => o[1] === jo[slot]);
  const n = c.options[(i + dir + c.options.length) % c.options.length];
  (jo as any)[slot] = n[1]; return n[0];
}
export const optionName = (slot: Slot) => CHOICES.find(c => c.slot === slot)!.options.find(o => o[1] === jo[slot])?.[0] || '';
