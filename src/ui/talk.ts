// Dialogue box at the bottom of the screen: one line at a time, with the speaker's name.
// Lines advance on their own; Enter, a click or a tap on the box skips ahead. The game keeps running.
import { $ } from '../config';

const queue: [string, string][] = [];
let t = 0;

/** Queues lines of [speaker, text]. */
export function say(...lines: [string, string][]) { queue.push(...lines); if (t <= 0) next(); }

function next() {
  const box = $('talk'), line = queue.shift();
  if (!line) { box.hidden = true; t = 0; return; }
  box.hidden = false; box.replaceChildren();
  const who = document.createElement('b'), what = document.createElement('span');
  who.textContent = line[0]; what.textContent = line[1]; box.append(who, what);
  t = 2.2 + line[1].length * .055;
}

export function initTalk() {
  const box = $('talk'); box.hidden = true;
  box.addEventListener('pointerdown', e => { e.stopPropagation(); next(); });
  addEventListener('keydown', e => { if (e.key === 'Enter' && !box.hidden) next(); });
}

export function tickTalk(dt: number) { if (t > 0 && (t -= dt) <= 0) next(); }
export const talking = () => t > 0;
