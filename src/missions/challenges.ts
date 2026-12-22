// Daily challenges: three goals picked for each calendar day (the same three all day), each paying cash when
// it's done. Progress is saved per day, so a new day brings new ones. Other modules report what happened with
// progress(kind, amount).
import { S } from '../state';
import { earn } from './jobs';
import { toast } from '../ui/hud';
import { beep } from '../audio/sound';

export type Kind = 'jump' | 'thief' | 'help' | 'race' | 'win' | 'job' | 'peach' | 'speed' | 'respray' | 'drive' | 'drift';
/** [kind, goal, text, pay]: the text has {n} for the goal. */
const POOL: [Kind, number, string, number][] = [
  ['jump', 1, 'Land a stunt jump', 300], ['jump', 3, 'Land {n} stunt jumps', 700],
  ['thief', 1, 'Stop a bag thief', 400], ['help', 1, 'Fix a stranded driver\'s car', 300],
  ['race', 2, 'Finish {n} street races', 500], ['win', 1, 'Win a street race', 600],
  ['job', 3, 'Finish {n} side jobs', 600], ['peach', 1, 'Find a golden peach', 400],
  ['speed', 100, 'Hit {n} mph', 300], ['respray', 1, 'Get a Fresh Coat paint job', 250],
  ['drive', 3, 'Drive {n} miles', 450], ['drift', 500, 'Bank a {n}-point drift', 400],
];
const KEY = 'dockside-daily';
export interface Challenge { kind: Kind; goal: number; text: string; pay: number; have: number; done: boolean }
/** off: the ?test page starts with challenges off, so their prizes don't upset other tests' cash checks. */
export const daily = { day: '', list: [] as Challenge[], off: new URLSearchParams(location.search).has('test') };
let driveRest = 0;

const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

/** The day's three, picked by a hash of the date (no two of the same kind). */
function pick(day: string) {
  let h = 2166136261; for (const ch of day) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rnd = () => { h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const out: Challenge[] = [], kinds = new Set<Kind>();
  for (let guard = 0; out.length < 3 && guard < 100; guard++) {
    const [kind, goal, text, pay] = POOL[(rnd() * POOL.length) | 0]; if (kinds.has(kind)) continue;
    kinds.add(kind); out.push({ kind, goal, text: text.replace('{n}', String(goal)), pay, have: 0, done: false });
  }
  return out;
}

function save() { try { localStorage.setItem(KEY, JSON.stringify(daily)); } catch (e) { /* storage blocked */ } }

/** Today's list, from storage if it's still today. */
export function loadDaily(day = today()) {
  let v: any = null; try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* storage blocked */ }
  if (v && v.day === day && Array.isArray(v.list)) { daily.day = day; daily.list = v.list; return; }
  daily.day = day; daily.list = pick(day); save();
}

/** Something happened: count it toward any matching challenge ('speed' takes the best value, not a sum). */
export function progress(kind: Kind, n = 1) {
  if (daily.off) return;
  if (daily.day !== today()) loadDaily();
  let changed = false;
  for (const c of daily.list) {
    if (c.done || c.kind !== kind) continue;
    const before = c.have; c.have = kind === 'speed' || kind === 'drift' ? Math.max(c.have, n) : Math.round((c.have + n) * 100) / 100; if (c.have === before) continue;
    changed = true;
    if (c.have >= c.goal) { c.done = true; c.have = c.goal; earn(c.pay); toast(`Daily challenge done: ${c.text}! +$${c.pay}`); beep(990, .08); setTimeout(() => beep(1320, .1), 140); }
  }
  if (changed) save();
}

/** Per update: top speed and distance driven. */
export function tickChallenges(dt: number) {
  const c = S.player.inCar; if (!c || daily.off) return;
  const mph = Math.abs(c.v) * .1 * 2.23694;
  if (mph >= 60 && daily.list.some(x => x.kind === 'speed' && !x.done)) progress('speed', Math.floor(mph));
  driveRest += Math.abs(c.v) * dt * .1 / 1609.34; // units are 10 per metre
  if (driveRest >= .05) { const mi = driveRest; driveRest = 0; if (daily.list.some(x => x.kind === 'drive' && !x.done)) progress('drive', mi); }
}

/** One line per challenge, for the pause menu and phone. */
export const dailyLines = () => daily.list.map(c => `${c.done ? '✔' : '○'} ${c.text} (${c.kind === 'drive' ? c.have.toFixed(1) : c.have}/${c.goal}) · $${c.pay}`);
